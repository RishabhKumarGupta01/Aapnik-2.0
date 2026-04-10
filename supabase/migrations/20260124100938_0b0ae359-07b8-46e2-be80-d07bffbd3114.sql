-- Fix handle_updated_at function with proper search_path
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Drop overly permissive shop insert policy and create a proper one
DROP POLICY IF EXISTS "Owners can create shops" ON public.shops;

-- Allow authenticated users to create shops (they become owner via user_roles)
CREATE POLICY "Authenticated users can create shops"
  ON public.shops FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);