
CREATE TABLE public.custom_hsn_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  code text NOT NULL,
  description text NOT NULL,
  gst_rate numeric DEFAULT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(shop_id, code)
);

ALTER TABLE public.custom_hsn_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view custom HSN codes"
  ON public.custom_hsn_codes
  FOR SELECT
  TO authenticated
  USING (is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Owners and managers can manage custom HSN codes"
  ON public.custom_hsn_codes
  FOR ALL
  TO authenticated
  USING (is_owner_or_manager(auth.uid(), shop_id))
  WITH CHECK (is_owner_or_manager(auth.uid(), shop_id));
