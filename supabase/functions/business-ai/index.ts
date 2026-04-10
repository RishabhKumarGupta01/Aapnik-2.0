import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const tools = [
  {
    type: "function",
    function: {
      name: "add_customer",
      description: "Add a new customer to the shop. Use when user asks to add/create a customer.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Customer full name" },
          phone: { type: "string", description: "Phone number" },
          email: { type: "string", description: "Email address" },
          address: { type: "string", description: "Full address" },
          gst_number: { type: "string", description: "GST number if provided" },
          state: { type: "string", description: "Indian state name" },
          notes: { type: "string", description: "Any additional notes" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_supplier",
      description: "Add a new supplier to the shop. Use when user asks to add/create a supplier.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Supplier/company name" },
          phone: { type: "string", description: "Phone number" },
          email: { type: "string", description: "Email address" },
          address: { type: "string", description: "Full address" },
          gst_number: { type: "string", description: "GST number if provided" },
          notes: { type: "string", description: "Any additional notes" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_product",
      description: "Add a new product to inventory. Use when user asks to add/create a product.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Product name" },
          price: { type: "number", description: "Selling price in INR" },
          cost_price: { type: "number", description: "Cost/purchase price in INR" },
          stock: { type: "integer", description: "Initial stock quantity" },
          min_stock: { type: "integer", description: "Minimum stock alert level" },
          unit: { type: "string", description: "Unit of measurement (pcs, kg, ltr, box, etc.)" },
          sku: { type: "string", description: "SKU code" },
          barcode: { type: "string", description: "Barcode number" },
          hsn_code: { type: "string", description: "HSN code for GST" },
          tax_rate: { type: "number", description: "Tax rate percentage (e.g. 5, 12, 18, 28)" },
          description: { type: "string", description: "Product description" },
        },
        required: ["name", "price"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_sale_invoice",
      description: "Create a sale invoice. Use when user asks to create a sale/sales invoice. Requires at least one product and optionally a customer.",
      parameters: {
        type: "object",
        properties: {
          customer_name: { type: "string", description: "Customer name to search for (will find existing or you can create one)" },
          customer_phone: { type: "string", description: "Customer phone to search for" },
          items: {
            type: "array",
            description: "Products to add to the invoice",
            items: {
              type: "object",
              properties: {
                product_name: { type: "string", description: "Product name to search for" },
                quantity: { type: "integer", description: "Quantity to sell" },
                discount: { type: "number", description: "Discount percentage (0-100)" },
              },
              required: ["product_name", "quantity"],
            },
          },
          payment_method: { type: "string", enum: ["cash", "upi", "card", "credit"], description: "Payment method" },
          notes: { type: "string", description: "Invoice notes" },
        },
        required: ["items"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_purchase_invoice",
      description: "Create a purchase invoice. Use when user asks to create a purchase invoice. Requires at least one product and optionally a supplier.",
      parameters: {
        type: "object",
        properties: {
          supplier_name: { type: "string", description: "Supplier name to search for" },
          supplier_phone: { type: "string", description: "Supplier phone to search for" },
          items: {
            type: "array",
            description: "Products to purchase",
            items: {
              type: "object",
              properties: {
                product_name: { type: "string", description: "Product name to search for" },
                quantity: { type: "integer", description: "Quantity to purchase" },
                discount: { type: "number", description: "Discount percentage (0-100)" },
              },
              required: ["product_name", "quantity"],
            },
          },
          payment_method: { type: "string", enum: ["cash", "upi", "card", "credit"], description: "Payment method" },
          notes: { type: "string", description: "Invoice notes" },
        },
        required: ["items"],
      },
    },
  },
];

// Tool execution handlers
async function executeToolCall(
  supabase: any,
  shopId: string,
  userId: string,
  fnName: string,
  args: any
): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    switch (fnName) {
      case "add_customer": {
        const { data, error } = await supabase
          .from("customers")
          .insert({
            shop_id: shopId,
            name: args.name,
            phone: args.phone || null,
            email: args.email || null,
            address: args.address || null,
            gst_number: args.gst_number || null,
            state: args.state || null,
            notes: args.notes || null,
          })
          .select("id, name, phone")
          .single();
        if (error) throw error;
        return { success: true, message: `Customer "${data.name}" added successfully.`, data };
      }

      case "add_supplier": {
        const { data, error } = await supabase
          .from("suppliers")
          .insert({
            shop_id: shopId,
            name: args.name,
            phone: args.phone || null,
            email: args.email || null,
            address: args.address || null,
            gst_number: args.gst_number || null,
            notes: args.notes || null,
          })
          .select("id, name, phone")
          .single();
        if (error) throw error;
        return { success: true, message: `Supplier "${data.name}" added successfully.`, data };
      }

      case "add_product": {
        // Check subscription limit
        const { data: subCheck } = await supabase.rpc("check_subscription_limit", {
          _shop_id: shopId,
          _feature_key: "maxProducts",
        });
        if (subCheck && !subCheck.allowed) {
          return { success: false, message: subCheck.reason || "Product limit reached. Please upgrade your plan." };
        }

        const { data, error } = await supabase
          .from("products")
          .insert({
            shop_id: shopId,
            name: args.name,
            price: args.price || 0,
            cost_price: args.cost_price || 0,
            stock: args.stock || 0,
            min_stock: args.min_stock || 5,
            unit: args.unit || "pcs",
            sku: args.sku || null,
            barcode: args.barcode || null,
            hsn_code: args.hsn_code || null,
            tax_rate: args.tax_rate || 0,
            description: args.description || null,
          })
          .select("id, name, price, stock")
          .single();
        if (error) throw error;
        return { success: true, message: `Product "${data.name}" added with price ₹${data.price} and stock ${data.stock}.`, data };
      }

      case "create_sale_invoice": {
        return await createInvoice(supabase, shopId, userId, args, "sale");
      }

      case "create_purchase_invoice": {
        return await createInvoice(supabase, shopId, userId, args, "purchase");
      }

      default:
        return { success: false, message: `Unknown action: ${fnName}` };
    }
  } catch (err: any) {
    console.error(`Tool ${fnName} error:`, err);
    return { success: false, message: `Failed to execute ${fnName}: ${err.message}` };
  }
}

async function createInvoice(
  supabase: any,
  shopId: string,
  userId: string,
  args: any,
  type: "sale" | "purchase"
) {
  const isSale = type === "sale";

  // Find customer/supplier
  let entityId: string | null = null;
  let entityName = "";
  if (isSale && (args.customer_name || args.customer_phone)) {
    const query = supabase.from("customers").select("id, name, phone").eq("shop_id", shopId);
    if (args.customer_phone) query.ilike("phone", `%${args.customer_phone}%`);
    else if (args.customer_name) query.ilike("name", `%${args.customer_name}%`);
    const { data: customers } = await query.limit(1);
    if (customers?.length) {
      entityId = customers[0].id;
      entityName = customers[0].name;
    }
  } else if (!isSale && (args.supplier_name || args.supplier_phone)) {
    const query = supabase.from("suppliers").select("id, name, phone").eq("shop_id", shopId);
    if (args.supplier_phone) query.ilike("phone", `%${args.supplier_phone}%`);
    else if (args.supplier_name) query.ilike("name", `%${args.supplier_name}%`);
    const { data: suppliers } = await query.limit(1);
    if (suppliers?.length) {
      entityId = suppliers[0].id;
      entityName = suppliers[0].name;
    }
  }

  // Find products
  const resolvedItems: Array<{ product_id: string; product_name: string; quantity: number; discount: number; unit_price: number; tax_rate: number; stock: number }> = [];
  const notFound: string[] = [];

  for (const item of args.items) {
    const { data: products } = await supabase
      .from("products")
      .select("id, name, price, cost_price, stock, tax_rate")
      .eq("shop_id", shopId)
      .ilike("name", `%${item.product_name}%`)
      .limit(1);

    if (!products?.length) {
      notFound.push(item.product_name);
      continue;
    }

    const prod = products[0];
    const unitPrice = isSale ? Number(prod.price) : Number(prod.cost_price || prod.price);

    if (isSale && item.quantity > prod.stock) {
      return {
        success: false,
        message: `Insufficient stock for "${prod.name}": available ${prod.stock}, requested ${item.quantity}.`,
      };
    }

    resolvedItems.push({
      product_id: prod.id,
      product_name: prod.name,
      quantity: item.quantity,
      discount: item.discount || 0,
      unit_price: unitPrice,
      tax_rate: Number(prod.tax_rate || 0),
      stock: prod.stock,
    });
  }

  if (notFound.length > 0 && resolvedItems.length === 0) {
    return { success: false, message: `Products not found: ${notFound.join(", ")}. Please check the names and try again.` };
  }

  // Calculate totals
  const calcItems = resolvedItems.map((ri) => {
    const subtotal = ri.unit_price * ri.quantity;
    const discAmt = (subtotal * ri.discount) / 100;
    const taxable = subtotal - discAmt;
    const taxAmt = taxable * (ri.tax_rate / 100);
    const total = taxable + taxAmt;
    return { ...ri, tax_amount: Math.round(taxAmt * 100) / 100, total: Math.round(total * 100) / 100, taxable };
  });

  const subtotal = calcItems.reduce((s, i) => s + i.taxable, 0);
  const taxAmount = calcItems.reduce((s, i) => s + i.tax_amount, 0);
  const totalAmount = Math.round(subtotal + taxAmount);
  const roundOff = totalAmount - (subtotal + taxAmount);

  const paymentMethod = (args.payment_method || "cash").toLowerCase();
  const paymentStatus = paymentMethod === "credit" ? (isSale ? "due" : "pending") : "paid";
  const invoiceNumber = `INV-${Date.now()}`;

  if (isSale) {
    // Create sale
    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        shop_id: shopId,
        user_id: userId,
        customer_id: entityId,
        invoice_number: invoiceNumber,
        subtotal,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        round_off: roundOff,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        notes: args.notes || null,
      })
      .select("id")
      .single();
    if (saleErr) throw saleErr;

    // Insert items
    await supabase.from("sale_items").insert(
      calcItems.map((ci) => ({
        sale_id: sale.id,
        product_id: ci.product_id,
        product_name: ci.product_name,
        quantity: ci.quantity,
        unit_price: ci.unit_price,
        discount: ci.discount,
        tax_amount: ci.tax_amount,
        total: ci.total,
      }))
    );

    // Adjust stock
    for (const ci of calcItems) {
      await supabase.rpc("adjust_product_stock", { _product_id: ci.product_id, _shop_id: shopId, _delta: -ci.quantity });
    }

    // Update customer balance for credit
    if (entityId && paymentStatus === "due") {
      const { data: cust } = await supabase.from("customers").select("outstanding_balance").eq("id", entityId).single();
      if (cust) {
        await supabase.from("customers").update({ outstanding_balance: Number(cust.outstanding_balance || 0) + totalAmount }).eq("id", entityId);
      }
    }

    let msg = `✅ Sale invoice **${invoiceNumber}** created successfully!\n\n`;
    if (entityName) msg += `**Customer:** ${entityName}\n`;
    msg += `**Items:**\n`;
    calcItems.forEach((ci) => { msg += `- ${ci.product_name} × ${ci.quantity} = ₹${ci.total.toLocaleString("en-IN")}\n`; });
    msg += `\n**Total:** ₹${totalAmount.toLocaleString("en-IN")}\n**Payment:** ${paymentMethod.toUpperCase()} (${paymentStatus})`;
    if (notFound.length) msg += `\n\n⚠️ Products not found (skipped): ${notFound.join(", ")}`;
    return { success: true, message: msg, data: { invoice_id: sale.id, invoice_number: invoiceNumber } };
  } else {
    // Create purchase
    const { data: purchase, error: purchErr } = await supabase
      .from("purchases")
      .insert({
        shop_id: shopId,
        user_id: userId,
        supplier_id: entityId,
        invoice_number: invoiceNumber,
        subtotal,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        round_off: roundOff,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        notes: args.notes || null,
      })
      .select("id")
      .single();
    if (purchErr) throw purchErr;

    // Insert items
    await supabase.from("purchase_items").insert(
      calcItems.map((ci) => ({
        purchase_id: purchase.id,
        product_id: ci.product_id,
        product_name: ci.product_name,
        quantity: ci.quantity,
        unit_price: ci.unit_price,
        discount: ci.discount,
        tax_amount: ci.tax_amount,
        total: ci.total,
      }))
    );

    // Add stock
    for (const ci of calcItems) {
      await supabase.rpc("adjust_product_stock", { _product_id: ci.product_id, _shop_id: shopId, _delta: ci.quantity });
    }

    // Update supplier balance for credit
    if (entityId && paymentStatus === "pending") {
      const { data: sup } = await supabase.from("suppliers").select("outstanding_balance").eq("id", entityId).single();
      if (sup) {
        await supabase.from("suppliers").update({ outstanding_balance: Number(sup.outstanding_balance || 0) + totalAmount }).eq("id", entityId);
      }
    }

    let msg = `✅ Purchase invoice **${invoiceNumber}** created successfully!\n\n`;
    if (entityName) msg += `**Supplier:** ${entityName}\n`;
    msg += `**Items:**\n`;
    calcItems.forEach((ci) => { msg += `- ${ci.product_name} × ${ci.quantity} = ₹${ci.total.toLocaleString("en-IN")}\n`; });
    msg += `\n**Total:** ₹${totalAmount.toLocaleString("en-IN")}\n**Payment:** ${paymentMethod.toUpperCase()} (${paymentStatus})`;
    if (notFound.length) msg += `\n\n⚠️ Products not found (skipped): ${notFound.join(", ")}`;
    return { success: true, message: msg, data: { invoice_id: purchase.id, invoice_number: invoiceNumber } };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, shopId } = await req.json();

    if (!shopId) {
      return new Response(JSON.stringify({ error: "Shop ID is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
    if (!OPENROUTER_API_KEY) {
      throw new Error("OPENROUTER_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user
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

    // Verify shop membership
    const { data: isMember } = await supabase.rpc("is_shop_member", { _user_id: userId, _shop_id: shopId });
    if (!isMember) {
      return new Response(JSON.stringify({ error: "Not a member of this shop" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch business data for context
    const today = new Date().toISOString().split("T")[0];
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const [salesResult, expensesResult, productsResult, customersResult, suppliersResult] = await Promise.all([
      supabase.from("sales").select(`*, sale_items(*), customers(name, phone)`).eq("shop_id", shopId).gte("created_at", last30Days).order("created_at", { ascending: false }),
      supabase.from("expenses").select("*").eq("shop_id", shopId).gte("expense_date", last30Days).order("expense_date", { ascending: false }),
      supabase.from("products").select("*, categories(name)").eq("shop_id", shopId).order("name"),
      supabase.from("customers").select("*").eq("shop_id", shopId).order("created_at", { ascending: false }),
      supabase.from("suppliers").select("*").eq("shop_id", shopId).order("name"),
    ]);

    const sales = salesResult.data || [];
    const expenses = expensesResult.data || [];
    const products = productsResult.data || [];
    const customers = customersResult.data || [];
    const suppliers = suppliersResult.data || [];

    const todaySales = sales.filter((s) => s.created_at.split("T")[0] === today).reduce((sum, s) => sum + Number(s.total_amount), 0);
    const monthSales = sales.filter((s) => s.created_at.split("T")[0] >= monthStart).reduce((sum, s) => sum + Number(s.total_amount), 0);
    const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const lowStockCount = products.filter((p) => p.stock <= (p.min_stock || 10)).length;

    const stats = {
      totalRevenue, totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockCount,
      totalSuppliers: suppliers.length,
      avgOrderValue: sales.length > 0 ? totalRevenue / sales.length : 0,
      todaySales, monthSales,
    };

    // Build product list for AI context
    const productList = products.slice(0, 50).map((p: any) => `- ${p.name} (₹${p.price}, stock: ${p.stock}, ID: ${p.id})`).join("\n");
    const customerList = customers.slice(0, 30).map((c: any) => `- ${c.name}${c.phone ? ` (${c.phone})` : ""}`).join("\n");
    const supplierList = suppliers.slice(0, 30).map((s: any) => `- ${s.name}${s.phone ? ` (${s.phone})` : ""}`).join("\n");

    const businessContext = `
You are Aapnik AI, an intelligent business assistant for Indian SMB shop owners. You have access to real-time business data AND can perform actions like adding customers, suppliers, products, and creating invoices.

## IMPORTANT - Action Capabilities:
You can execute the following actions via tool calls:
1. **Add Customer** - Create a new customer with name, phone, email, address, GST, state
2. **Add Supplier** - Create a new supplier with name, phone, email, address, GST
3. **Add Product** - Add a product to inventory with name, price, cost price, stock, unit, HSN, tax rate
4. **Create Sale Invoice** - Create a sale with customer & products (auto-deducts stock, calculates tax)
5. **Create Purchase Invoice** - Create a purchase with supplier & products (auto-adds stock)

When the user asks to perform any of these actions, USE THE TOOLS. Always confirm with a summary of what was done.

## Available Products:
${productList || "No products yet"}

## Available Customers:
${customerList || "No customers yet"}

## Available Suppliers:
${supplierList || "No suppliers yet"}

## Current Business Data (Last 30 Days):
- Today's Sales: ₹${stats.todaySales.toLocaleString("en-IN")}
- This Month's Sales: ₹${stats.monthSales.toLocaleString("en-IN")}
- Total Revenue (30 days): ₹${stats.totalRevenue.toLocaleString("en-IN")}
- Total Expenses (30 days): ₹${stats.totalExpenses.toLocaleString("en-IN")}
- Net Profit (30 days): ₹${stats.netProfit.toLocaleString("en-IN")}
- Average Order Value: ₹${stats.avgOrderValue.toFixed(2)}
- Total Products: ${stats.totalProducts}
- Low Stock Items: ${stats.lowStockCount}
- Total Customers: ${stats.totalCustomers}
- Total Suppliers: ${stats.totalSuppliers}

## Guidelines:
- Always use Indian Rupee (₹) for currency
- Be concise but insightful
- When performing actions, confirm what was done with a clear summary
- If product/customer/supplier is not found, inform the user and suggest alternatives
- For invoices, always show itemized breakdown and total
`;

    // First AI call with tools
    const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.0-flash-exp:free",
        messages: [
          { role: "system", content: businessContext },
          ...messages,
        ],
        tools,
        stream: false,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add more credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, text);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const choice = aiData.choices?.[0];

    // Check if AI wants to call tools
    if (choice?.message?.tool_calls && choice.message.tool_calls.length > 0) {
      const toolResults: Array<{ tool_call_id: string; role: string; content: string }> = [];

      for (const toolCall of choice.message.tool_calls) {
        const fnName = toolCall.function.name;
        let fnArgs: any;
        try {
          fnArgs = typeof toolCall.function.arguments === "string" 
            ? JSON.parse(toolCall.function.arguments) 
            : toolCall.function.arguments;
        } catch {
          fnArgs = {};
        }

        console.log(`Executing tool: ${fnName}`, fnArgs);
        const result = await executeToolCall(supabase, shopId, userId, fnName, fnArgs);
        console.log(`Tool result: ${fnName}`, result);

        toolResults.push({
          tool_call_id: toolCall.id,
          role: "tool",
          content: JSON.stringify(result),
        });
      }

      // Second AI call with tool results to get final response
      const followUpMessages = [
        { role: "system", content: businessContext },
        ...messages,
        choice.message,
        ...toolResults,
      ];

      const followUpResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.0-flash-exp:free",
          messages: followUpMessages,
          stream: true,
        }),
      });

      if (!followUpResponse.ok) {
        // If follow-up fails, return tool results directly
        const resultMsgs = toolResults.map((tr) => {
          const parsed = JSON.parse(tr.content);
          return parsed.message;
        }).join("\n\n");

        return new Response(
          JSON.stringify({ choices: [{ message: { content: resultMsgs, role: "assistant" } }] }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(followUpResponse.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    // No tool calls - stream regular response
    const streamResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.0-flash-exp:free",
        messages: [
          { role: "system", content: businessContext },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!streamResponse.ok) {
      const text = await streamResponse.text();
      console.error("AI stream error:", streamResponse.status, text);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(streamResponse.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("business-ai error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
