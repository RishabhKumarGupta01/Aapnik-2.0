
-- Sales Returns table
CREATE TABLE public.sales_returns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES public.shops(id),
  sale_id UUID NOT NULL REFERENCES public.sales(id),
  customer_id UUID REFERENCES public.customers(id),
  user_id UUID NOT NULL,
  credit_note_number TEXT,
  return_date DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  tax_amount NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  refund_method TEXT NOT NULL DEFAULT 'credit', -- 'credit' (adjust balance) or 'cash'/'upi'/'card' (direct refund)
  reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Sales Return Items
CREATE TABLE public.sales_return_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  return_id UUID NOT NULL REFERENCES public.sales_returns(id) ON DELETE CASCADE,
  sale_item_id UUID REFERENCES public.sale_items(id),
  product_id UUID NOT NULL REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL,
  tax_amount NUMERIC DEFAULT 0,
  total NUMERIC NOT NULL
);

-- Purchase Returns table
CREATE TABLE public.purchase_returns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID NOT NULL REFERENCES public.shops(id),
  purchase_id UUID NOT NULL REFERENCES public.purchases(id),
  supplier_id UUID REFERENCES public.suppliers(id),
  user_id UUID NOT NULL,
  debit_note_number TEXT,
  return_date DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  tax_amount NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  refund_method TEXT NOT NULL DEFAULT 'credit',
  reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Purchase Return Items
CREATE TABLE public.purchase_return_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  return_id UUID NOT NULL REFERENCES public.purchase_returns(id) ON DELETE CASCADE,
  purchase_item_id UUID REFERENCES public.purchase_items(id),
  product_id UUID NOT NULL REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL,
  tax_amount NUMERIC DEFAULT 0,
  total NUMERIC NOT NULL
);

-- RLS for sales_returns
ALTER TABLE public.sales_returns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view sales returns"
  ON public.sales_returns FOR SELECT
  TO authenticated
  USING (is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Members can create sales returns"
  ON public.sales_returns FOR INSERT
  TO authenticated
  WITH CHECK (is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Owners can delete sales returns"
  ON public.sales_returns FOR DELETE
  TO authenticated
  USING (is_shop_owner(auth.uid(), shop_id));

-- RLS for sales_return_items
ALTER TABLE public.sales_return_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view sales return items"
  ON public.sales_return_items FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.sales_returns r WHERE r.id = sales_return_items.return_id AND is_shop_member(auth.uid(), r.shop_id)));

CREATE POLICY "Members can create sales return items"
  ON public.sales_return_items FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.sales_returns r WHERE r.id = sales_return_items.return_id AND is_shop_member(auth.uid(), r.shop_id)));

-- RLS for purchase_returns
ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view purchase returns"
  ON public.purchase_returns FOR SELECT
  TO authenticated
  USING (is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Owners and managers can create purchase returns"
  ON public.purchase_returns FOR INSERT
  TO authenticated
  WITH CHECK (is_owner_or_manager(auth.uid(), shop_id));

CREATE POLICY "Owners can delete purchase returns"
  ON public.purchase_returns FOR DELETE
  TO authenticated
  USING (is_shop_owner(auth.uid(), shop_id));

-- RLS for purchase_return_items
ALTER TABLE public.purchase_return_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view purchase return items"
  ON public.purchase_return_items FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.purchase_returns r WHERE r.id = purchase_return_items.return_id AND is_shop_member(auth.uid(), r.shop_id)));

CREATE POLICY "Members can create purchase return items"
  ON public.purchase_return_items FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.purchase_returns r WHERE r.id = purchase_return_items.return_id AND is_owner_or_manager(auth.uid(), r.shop_id)));
