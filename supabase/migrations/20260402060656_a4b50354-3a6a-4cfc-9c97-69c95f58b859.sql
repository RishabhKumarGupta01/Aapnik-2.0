
-- 1. Fix storage policies: restrict to own shop's files
-- Drop overly permissive policies on shop-logos
DROP POLICY IF EXISTS "Authenticated users can upload shop logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update shop logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete shop logos" ON storage.objects;

-- Recreate with ownership checks
CREATE POLICY "Users can upload logos for their own shop"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'shop-logos'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can update logos for their own shop"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'shop-logos'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can delete logos for their own shop"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'shop-logos'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

-- Drop overly permissive policies on invoice-signatures
DROP POLICY IF EXISTS "Authenticated users can upload signatures" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update signatures" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete signatures" ON storage.objects;

-- Recreate with ownership checks
CREATE POLICY "Users can upload signatures for their own shop"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'invoice-signatures'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can update signatures for their own shop"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'invoice-signatures'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

CREATE POLICY "Users can delete signatures for their own shop"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'invoice-signatures'
  AND (storage.foldername(name))[1] IN (SELECT shop_id::text FROM public.user_roles WHERE user_id = auth.uid())
);

-- 2. Fix plan_features privilege escalation: remove owner write access
DROP POLICY IF EXISTS "Owners can manage plan features" ON public.plan_features;

-- 3. Add missing UPDATE policies for returns tables
CREATE POLICY "Shop members can update sales returns"
ON public.sales_returns FOR UPDATE
TO authenticated
USING (public.is_shop_member(auth.uid(), shop_id))
WITH CHECK (public.is_shop_member(auth.uid(), shop_id));

CREATE POLICY "Shop members can update purchase returns"
ON public.purchase_returns FOR UPDATE
TO authenticated
USING (public.is_shop_member(auth.uid(), shop_id))
WITH CHECK (public.is_shop_member(auth.uid(), shop_id));
