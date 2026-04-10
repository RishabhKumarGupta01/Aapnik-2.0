
-- Add detailed invoice fields to purchases table
ALTER TABLE public.purchases
ADD COLUMN IF NOT EXISTS invoice_type text,
ADD COLUMN IF NOT EXISTS invoice_prefix text,
ADD COLUMN IF NOT EXISTS invoice_postfix text,
ADD COLUMN IF NOT EXISTS challan_no text,
ADD COLUMN IF NOT EXISTS challan_date date,
ADD COLUMN IF NOT EXISTS po_no text,
ADD COLUMN IF NOT EXISTS po_date date,
ADD COLUMN IF NOT EXISTS lr_no text,
ADD COLUMN IF NOT EXISTS eway_no text,
ADD COLUMN IF NOT EXISTS delivery_mode text,
ADD COLUMN IF NOT EXISTS due_date date,
ADD COLUMN IF NOT EXISTS bank_name text,
ADD COLUMN IF NOT EXISTS terms_title text DEFAULT 'Terms and Conditions',
ADD COLUMN IF NOT EXISTS terms_detail text,
ADD COLUMN IF NOT EXISTS document_notes text,
ADD COLUMN IF NOT EXISTS ship_to_address text,
ADD COLUMN IF NOT EXISTS place_of_supply text,
ADD COLUMN IF NOT EXISTS reverse_charge boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS round_off numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS tcs_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS contact_person text,
ADD COLUMN IF NOT EXISTS subtotal numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS tax_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'cash';

-- Create purchase_items table
CREATE TABLE IF NOT EXISTS public.purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id),
  product_name text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL,
  discount numeric DEFAULT 0,
  tax_amount numeric DEFAULT 0,
  total numeric NOT NULL
);

ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view purchase items"
  ON public.purchase_items
  FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM purchases p WHERE p.id = purchase_items.purchase_id AND is_shop_member(auth.uid(), p.shop_id)
  ));

CREATE POLICY "Members can manage purchase items"
  ON public.purchase_items
  FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM purchases p WHERE p.id = purchase_items.purchase_id AND is_shop_member(auth.uid(), p.shop_id)
  ));
