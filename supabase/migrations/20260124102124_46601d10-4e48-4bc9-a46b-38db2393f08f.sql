-- Drop existing restrictive policies on shops
DROP POLICY IF EXISTS "Authenticated users can create shops" ON public.shops;
DROP POLICY IF EXISTS "Owners can delete their shops" ON public.shops;
DROP POLICY IF EXISTS "Owners can update their shops" ON public.shops;
DROP POLICY IF EXISTS "Users can view their shops" ON public.shops;

-- Recreate as PERMISSIVE policies (default)
CREATE POLICY "Authenticated users can create shops" 
ON public.shops 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Owners can update their shops" 
ON public.shops 
FOR UPDATE 
TO authenticated
USING (is_shop_owner(auth.uid(), id));

CREATE POLICY "Owners can delete their shops" 
ON public.shops 
FOR DELETE 
TO authenticated
USING (is_shop_owner(auth.uid(), id));

CREATE POLICY "Users can view their shops" 
ON public.shops 
FOR SELECT 
TO authenticated
USING (id IN (SELECT get_user_shop_ids(auth.uid())));

-- Drop existing restrictive policies on user_roles
DROP POLICY IF EXISTS "Owners can delete roles" ON public.user_roles;
DROP POLICY IF EXISTS "Owners can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Owners can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view roles in their shops" ON public.user_roles;

-- Recreate as PERMISSIVE policies
CREATE POLICY "Users can insert own roles" 
ON public.user_roles 
FOR INSERT 
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owners can manage roles" 
ON public.user_roles 
FOR INSERT 
TO authenticated
WITH CHECK (is_shop_owner(auth.uid(), shop_id));

CREATE POLICY "Owners can update roles" 
ON public.user_roles 
FOR UPDATE 
TO authenticated
USING (is_shop_owner(auth.uid(), shop_id));

CREATE POLICY "Owners can delete roles" 
ON public.user_roles 
FOR DELETE 
TO authenticated
USING (is_shop_owner(auth.uid(), shop_id));

CREATE POLICY "Users can view roles in their shops" 
ON public.user_roles 
FOR SELECT 
TO authenticated
USING (is_shop_member(auth.uid(), shop_id));

-- Fix subscriptions policies
DROP POLICY IF EXISTS "Owners can manage subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Owners can view subscriptions" ON public.subscriptions;

CREATE POLICY "Shop members can create subscriptions" 
ON public.subscriptions 
FOR INSERT 
TO authenticated
WITH CHECK (is_shop_member(auth.uid(), shop_id) OR EXISTS (
  SELECT 1 FROM public.user_roles 
  WHERE user_id = auth.uid() AND shop_id = subscriptions.shop_id
));

CREATE POLICY "Owners can manage subscriptions" 
ON public.subscriptions 
FOR ALL 
TO authenticated
USING (is_shop_owner(auth.uid(), shop_id));

CREATE POLICY "Members can view subscriptions" 
ON public.subscriptions 
FOR SELECT 
TO authenticated
USING (is_shop_member(auth.uid(), shop_id));