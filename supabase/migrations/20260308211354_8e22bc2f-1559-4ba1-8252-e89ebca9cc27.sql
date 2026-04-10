
-- Fix CRITICAL: Remove the dangerous 'Users can insert own roles' policy
-- that allows any authenticated user to grant themselves owner access to any shop
DROP POLICY IF EXISTS "Users can insert own roles" ON public.user_roles;

-- Create a SECURITY DEFINER function to assign owner role when a shop is created
CREATE OR REPLACE FUNCTION public.assign_shop_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, shop_id, role)
  VALUES (NEW.created_by, NEW.id, 'owner');
  RETURN NEW;
END;
$$;

-- Create trigger on shops table to auto-assign owner role
DROP TRIGGER IF EXISTS on_shop_created_assign_owner ON public.shops;
CREATE TRIGGER on_shop_created_assign_owner
  AFTER INSERT ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_shop_owner();
