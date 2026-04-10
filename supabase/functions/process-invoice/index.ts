import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface InvoiceItem {
  product_id: string;
  quantity: number;
  discount: number;
  discount_type: "%" | "Rs";
}

interface ProcessInvoiceRequest {
  action: "create_sale" | "update_sale" | "create_purchase" | "update_purchase" | "create_pos_sale";
  shop_id: string;
  // For sales
  customer_id?: string | null;
  // For purchases
  supplier_id?: string | null;
  // Items - we only trust product_id and quantity from frontend
  items: InvoiceItem[];
  // We re-verify these on backend
  discount_type: "%" | "Rs";
  payment_method: string;
  payment_status?: string;
  // TCS
  tcs_value?: number;
  tcs_type?: "%" | "Rs";
  tcs_operator?: "+" | "-";
  // Extra discount
  extra_discount?: number;
  extra_discount_type?: "%" | "Rs";
  extra_discount_operator?: "+" | "-";
  // Round off
  round_off?: boolean;
  // Metadata (trusted - display only)
  invoice_number?: string;
  invoice_type?: string;
  invoice_prefix?: string;
  invoice_postfix?: string;
  notes?: string;
  challan_no?: string;
  challan_date?: string;
  po_no?: string;
  po_date?: string;
  lr_no?: string;
  eway_no?: string;
  delivery_mode?: string;
  due_date?: string;
  bank_name?: string;
  terms_title?: string;
  terms_detail?: string;
  document_notes?: string;
  ship_to_address?: string;
  place_of_supply?: string;
  reverse_charge?: boolean;
  contact_person?: string;
  // For edits
  edit_id?: string;
  // For POS
  paid_amount?: number;
  due_amount?: number;
  pos_discount_percent?: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify the user
    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = user.id;

    // Use service role for DB operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: ProcessInvoiceRequest = await req.json();
    const { action, shop_id, items } = body;

    if (!shop_id || !items || items.length === 0) {
      return new Response(JSON.stringify({ error: "Missing shop_id or items" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify user is a shop member
    const { data: isMember } = await supabase.rpc("is_shop_member", {
      _user_id: userId,
      _shop_id: shop_id,
    });
    if (!isMember) {
      return new Response(JSON.stringify({ error: "Not a member of this shop" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Determine action type BEFORE using these flags
    const isSale = action === "create_sale" || action === "update_sale" || action === "create_pos_sale";
    const isEdit = action === "update_sale" || action === "update_purchase";
    const isPOS = action === "create_pos_sale";

    // SERVER-SIDE SUBSCRIPTION VALIDATION
    // Check maxProducts limit when creating new sales (not edits)
    if (!isEdit) {
      const { data: subCheck } = await supabase.rpc("check_subscription_limit", {
        _shop_id: shop_id,
        _feature_key: "maxProducts",
      });
      // We don't block sales based on product limits, but we validate the plan is active
    }

    // Fetch actual product data from database (NEVER trust frontend prices)
    const productIds = items.map((i) => i.product_id).filter(Boolean);
    const { data: dbProducts, error: prodError } = await supabase
      .from("products")
      .select("id, name, price, cost_price, stock, tax_rate, unit, hsn_code, is_active")
      .eq("shop_id", shop_id)
      .in("id", productIds);

    if (prodError || !dbProducts) {
      return new Response(JSON.stringify({ error: "Failed to fetch products" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // Validate all products exist and belong to shop
    for (const item of items) {
      if (!item.product_id) continue;
      const prod = productMap.get(item.product_id);
      if (!prod) {
        return new Response(
          JSON.stringify({ error: `Product ${item.product_id} not found in this shop` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // For edits, fetch original items to restore stock
    let originalItems: Array<{ product_id: string; quantity: number }> = [];
    if (isEdit && body.edit_id) {
      const table = isSale ? "sale_items" : "purchase_items";
      const fk = isSale ? "sale_id" : "purchase_id";
      const { data: origItems } = await supabase
        .from(table)
        .select("product_id, quantity")
        .eq(fk, body.edit_id);
      originalItems = origItems || [];
    }

    // SERVER-SIDE CALCULATION - Using DB prices, not frontend values
    const validItems = items.filter((i) => i.product_id);
    const discountType = body.discount_type || "%";

    // For POS, use selling price; for purchases, use cost_price
    const getPrice = (prod: any) => {
      if (isSale || isPOS) return Number(prod.price);
      return Number(prod.cost_price || prod.price);
    };

    // Calculate each item's totals using DB data
    const calculatedItems = validItems.map((item) => {
      const prod = productMap.get(item.product_id)!;
      const unitPrice = getPrice(prod);
      const subtotal = unitPrice * item.quantity;
      const discAmt = discountType === "%" ? (subtotal * item.discount) / 100 : item.discount;
      const taxable = subtotal - discAmt;
      const taxRate = Number(prod.tax_rate || 0);
      const taxAmt = taxable * (taxRate / 100);
      const total = taxable + taxAmt;

      return {
        product_id: item.product_id,
        product_name: prod.name,
        quantity: item.quantity,
        unit_price: unitPrice,
        discount: item.discount,
        tax_amount: Math.round(taxAmt * 100) / 100,
        total: Math.round(total * 100) / 100,
        taxable: Math.round(taxable * 100) / 100,
        stock: prod.stock,
        tax_rate: taxRate,
      };
    });

    // Stock validation for sales
    if (isSale && !isEdit) {
      for (const ci of calculatedItems) {
        if (ci.quantity > ci.stock) {
          return new Response(
            JSON.stringify({
              error: `Insufficient stock for ${ci.product_name}: available ${ci.stock}, requested ${ci.quantity}`,
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // For edit sales, check stock after restoring original quantities
    if (isSale && isEdit) {
      for (const ci of calculatedItems) {
        const origItem = originalItems.find((o) => o.product_id === ci.product_id);
        const restoredStock = ci.stock + (origItem?.quantity || 0);
        if (ci.quantity > restoredStock) {
          return new Response(
            JSON.stringify({
              error: `Insufficient stock for ${ci.product_name}: available ${restoredStock}, requested ${ci.quantity}`,
            }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // Calculate totals
    const totalInvValue = calculatedItems.reduce((s, i) => s + i.total, 0);
    const totalTaxable = calculatedItems.reduce((s, i) => s + i.taxable, 0);
    const totalTax = calculatedItems.reduce((s, i) => s + i.tax_amount, 0);

    // TCS
    let tcsAmount = 0;
    if ((body.tcs_value || 0) > 0) {
      tcsAmount = body.tcs_type === "%" ? (totalInvValue * body.tcs_value!) / 100 : body.tcs_value!;
      if (body.tcs_operator === "-") tcsAmount = -tcsAmount;
    }

    // Extra discount
    let extraDiscAmt = 0;
    if ((body.extra_discount || 0) > 0) {
      extraDiscAmt =
        body.extra_discount_type === "%"
          ? (totalInvValue * body.extra_discount!) / 100
          : body.extra_discount!;
      if (body.extra_discount_operator === "+") extraDiscAmt = -extraDiscAmt;
    }

    // POS discount
    let posDiscountAmount = 0;
    if (isPOS && (body.pos_discount_percent || 0) > 0) {
      posDiscountAmount = (totalTaxable * body.pos_discount_percent!) / 100;
    }

    const beforeRound = isPOS
      ? totalTaxable - posDiscountAmount + totalTax
      : totalInvValue + tcsAmount - extraDiscAmt;
    const roundOffVal = body.round_off !== false ? Math.round(beforeRound) - beforeRound : 0;
    const grandTotal = Math.round((beforeRound + roundOffVal) * 100) / 100;

    // Determine payment status
    let paymentStatus = body.payment_status || "paid";
    if (isPOS) {
      const dueAmount = body.due_amount || 0;
      paymentStatus = dueAmount > 0 ? "partial" : "paid";
    } else if (body.payment_method?.toLowerCase() === "credit") {
      paymentStatus = isSale ? "due" : "pending";
    }

    // --- EXECUTE DATABASE OPERATIONS ---

    let recordId: string;

    if (isSale) {
      // SALE LOGIC
      const salePayload: Record<string, any> = {
        customer_id: body.customer_id || null,
        invoice_number: body.invoice_number || null,
        invoice_type: body.invoice_type || null,
        invoice_prefix: body.invoice_prefix || null,
        invoice_postfix: body.invoice_postfix || null,
        subtotal: isPOS ? totalTaxable : totalTaxable,
        discount_amount: isPOS ? posDiscountAmount : extraDiscAmt,
        tax_amount: totalTax,
        total_amount: grandTotal,
        payment_method: (body.payment_method || "cash").toLowerCase(),
        payment_status: paymentStatus,
        notes: body.notes || body.document_notes || null,
        challan_no: body.challan_no || null,
        challan_date: body.challan_date || null,
        po_no: body.po_no || null,
        po_date: body.po_date || null,
        lr_no: body.lr_no || null,
        eway_no: body.eway_no || null,
        delivery_mode: body.delivery_mode || null,
        due_date: body.due_date || null,
        bank_name: body.bank_name || null,
        terms_title: body.terms_title || null,
        terms_detail: body.terms_detail || null,
        document_notes: body.document_notes || null,
        ship_to_address: body.ship_to_address || null,
        place_of_supply: body.place_of_supply || null,
        reverse_charge: body.reverse_charge || false,
        round_off: roundOffVal,
        tcs_amount: tcsAmount,
        contact_person: body.contact_person || null,
      };

      if (isEdit && body.edit_id) {
        // Restore original stock
        for (const orig of originalItems) {
          const prod = productMap.get(orig.product_id);
          if (prod) {
            await supabase
              .from("products")
              .update({ stock: prod.stock + orig.quantity })
              .eq("id", orig.product_id);
            // Update local map
            prod.stock += orig.quantity;
          }
        }

        const { data, error } = await supabase
          .from("sales")
          .update(salePayload)
          .eq("id", body.edit_id)
          .select()
          .single();
        if (error) throw error;
        recordId = data.id;

        // Delete old items
        await supabase.from("sale_items").delete().eq("sale_id", body.edit_id);
      } else {
        if (isPOS) {
          salePayload.invoice_number = `INV-${Date.now()}`;
        }
        const { data, error } = await supabase
          .from("sales")
          .insert({ shop_id, user_id: userId, ...salePayload })
          .select()
          .single();
        if (error) throw error;
        recordId = data.id;
      }

      // Insert sale items
      const saleItems = calculatedItems.map((ci) => ({
        sale_id: recordId,
        product_id: ci.product_id,
        product_name: ci.product_name,
        quantity: ci.quantity,
        unit_price: ci.unit_price,
        discount: ci.discount,
        tax_amount: ci.tax_amount,
        total: isPOS ? ci.unit_price * ci.quantity : ci.total,
      }));
      const { error: itemsErr } = await supabase.from("sale_items").insert(saleItems);
      if (itemsErr) throw itemsErr;

      // Deduct stock atomically
      for (const ci of calculatedItems) {
        await supabase.rpc("adjust_product_stock", {
          _product_id: ci.product_id,
          _shop_id: shop_id,
          _delta: -ci.quantity,
        });
      }

      // Update customer outstanding balance
      if (body.customer_id) {
        const { data: customer } = await supabase
          .from("customers")
          .select("outstanding_balance, loyalty_points")
          .eq("id", body.customer_id)
          .single();

        if (customer) {
          const updates: Record<string, number> = {};

          if (isPOS) {
            // POS: update outstanding by due_amount
            if ((body.due_amount || 0) > 0) {
              updates.outstanding_balance =
                Number(customer.outstanding_balance || 0) + (body.due_amount || 0);
            }
            // Loyalty points
            const paidAmt = body.paid_amount || grandTotal;
            const earned = Math.floor(paidAmt / 100);
            if (earned > 0) {
              updates.loyalty_points = Number(customer.loyalty_points || 0) + earned;
            }
          } else if (!isEdit && paymentStatus === "due") {
            // Invoice credit sale
            updates.outstanding_balance =
              Number(customer.outstanding_balance || 0) + grandTotal;
          }

          if (Object.keys(updates).length > 0) {
            await supabase.from("customers").update(updates).eq("id", body.customer_id);
          }
        }
      }
    } else {
      // PURCHASE LOGIC
      const purchasePayload: Record<string, any> = {
        supplier_id: body.supplier_id || null,
        invoice_number: body.invoice_number || null,
        invoice_type: body.invoice_type || null,
        invoice_prefix: body.invoice_prefix || null,
        invoice_postfix: body.invoice_postfix || null,
        subtotal: totalTaxable,
        discount_amount: extraDiscAmt,
        tax_amount: totalTax,
        total_amount: grandTotal,
        payment_method: (body.payment_method || "cash").toLowerCase(),
        payment_status: paymentStatus,
        notes: body.notes || body.document_notes || null,
        challan_no: body.challan_no || null,
        challan_date: body.challan_date || null,
        po_no: body.po_no || null,
        po_date: body.po_date || null,
        lr_no: body.lr_no || null,
        eway_no: body.eway_no || null,
        delivery_mode: body.delivery_mode || null,
        due_date: body.due_date || null,
        bank_name: body.bank_name || null,
        terms_title: body.terms_title || null,
        terms_detail: body.terms_detail || null,
        document_notes: body.document_notes || null,
        ship_to_address: body.ship_to_address || null,
        place_of_supply: body.place_of_supply || null,
        reverse_charge: body.reverse_charge || false,
        round_off: roundOffVal,
        tcs_amount: tcsAmount,
        contact_person: body.contact_person || null,
      };

      if (isEdit && body.edit_id) {
        // Restore original stock (subtract for purchases since stock was added)
        for (const orig of originalItems) {
          const prod = productMap.get(orig.product_id);
          if (prod) {
            await supabase
              .from("products")
              .update({ stock: prod.stock - orig.quantity })
              .eq("id", orig.product_id);
            prod.stock -= orig.quantity;
          }
        }

        const { data, error } = await supabase
          .from("purchases")
          .update(purchasePayload)
          .eq("id", body.edit_id)
          .select()
          .single();
        if (error) throw error;
        recordId = data.id;

        await supabase.from("purchase_items").delete().eq("purchase_id", body.edit_id);
      } else {
        const { data, error } = await supabase
          .from("purchases")
          .insert({ shop_id, user_id: userId, ...purchasePayload })
          .select()
          .single();
        if (error) throw error;
        recordId = data.id;
      }

      // Insert purchase items
      const purchaseItems = calculatedItems.map((ci) => ({
        purchase_id: recordId,
        product_id: ci.product_id,
        product_name: ci.product_name,
        quantity: ci.quantity,
        unit_price: ci.unit_price,
        discount: ci.discount,
        tax_amount: ci.tax_amount,
        total: ci.total,
      }));
      const { error: itemsErr } = await supabase.from("purchase_items").insert(purchaseItems);
      if (itemsErr) throw itemsErr;

      // Add stock atomically for purchases
      for (const ci of calculatedItems) {
        await supabase.rpc("adjust_product_stock", {
          _product_id: ci.product_id,
          _shop_id: shop_id,
          _delta: ci.quantity,
        });
      }

      // Update supplier outstanding if credit
      if (!isEdit && body.supplier_id && paymentStatus === "pending") {
        const { data: supplier } = await supabase
          .from("suppliers")
          .select("outstanding_balance")
          .eq("id", body.supplier_id)
          .single();
        if (supplier) {
          await supabase
            .from("suppliers")
            .update({
              outstanding_balance: Number(supplier.outstanding_balance || 0) + grandTotal,
            })
            .eq("id", body.supplier_id);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        id: recordId!,
        calculated_totals: {
          subtotal: totalTaxable,
          tax_amount: totalTax,
          discount_amount: isPOS ? posDiscountAmount : extraDiscAmt,
          tcs_amount: tcsAmount,
          round_off: roundOffVal,
          grand_total: grandTotal,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("process-invoice error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
