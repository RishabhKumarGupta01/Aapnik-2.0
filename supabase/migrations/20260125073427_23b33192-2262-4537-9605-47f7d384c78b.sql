-- Ensure shop creators can read the shop immediately after creation
-- (required because the app creates a shop via insert(...).select().single())

ALTER TABLE public.shops
ADD COLUMN IF NOT EXISTS created_by uuid;

-- Backfill existing rows from the current owner role (if any)
UPDATE public.shops s
SET created_by = (
  SELECT ur.user_id
  FROM public.user_roles ur
  WHERE ur.shop_id = s.id
    AND ur.role = 'owner'
  LIMIT 1
)
WHERE s.created_by IS NULL;

-- Default to the currently authenticated user and enforce not-null
ALTER TABLE public.shops
ALTER COLUMN created_by SET DEFAULT auth.uid();

ALTER TABLE public.shops
ALTER COLUMN created_by SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_shops_created_by ON public.shops(created_by);

-- Replace policies to allow the creator to SELECT immediately after INSERT
DROP POLICY IF EXISTS "Authenticated users can create shops" ON public.shops;
DROP POLICY IF EXISTS "Users can view their shops" ON public.shops;

CREATE POLICY "Authenticated users can create shops"
ON public.shops
FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can view their shops"
ON public.shops
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR id IN (SELECT get_user_shop_ids(auth.uid()))
);
