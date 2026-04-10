
CREATE TABLE public.notices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES public.shops(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'update',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

-- Anyone can read published notices (public landing page)
CREATE POLICY "Anyone can view published notices"
  ON public.notices
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

-- Shop owners can manage their notices
CREATE POLICY "Owners can manage notices"
  ON public.notices
  FOR ALL
  TO authenticated
  USING (is_shop_owner(auth.uid(), shop_id))
  WITH CHECK (is_shop_owner(auth.uid(), shop_id));
