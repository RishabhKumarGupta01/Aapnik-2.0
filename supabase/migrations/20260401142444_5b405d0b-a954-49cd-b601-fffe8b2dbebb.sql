
-- Create plan_features table
CREATE TABLE public.plan_features (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan TEXT NOT NULL,
  feature_key TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  limit_value INTEGER NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(plan, feature_key)
);

-- Enable RLS
ALTER TABLE public.plan_features ENABLE ROW LEVEL SECURITY;

-- Everyone can read plan features (they're global config)
CREATE POLICY "Anyone can view plan features"
ON public.plan_features
FOR SELECT
TO authenticated
USING (true);

-- Only allow modifications via migrations/admin (no user-level write policy)
-- We'll add an admin policy for owners to manage via settings
CREATE POLICY "Owners can manage plan features"
ON public.plan_features
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'owner'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'owner'
  )
);

-- Seed default features for all plans
INSERT INTO public.plan_features (plan, feature_key, enabled, limit_value) VALUES
  -- Free plan
  ('free', 'maxProducts', true, 50),
  ('free', 'analytics', false, NULL),
  ('free', 'aiAssistant', false, NULL),
  ('free', 'cashFlowForecast', false, NULL),
  ('free', 'priceOptimizer', false, NULL),
  ('free', 'multiShop', false, NULL),
  ('free', 'gstr1Export', false, NULL),
  ('free', 'stateSalesMap', false, NULL),
  ('free', 'customInvoiceBranding', false, NULL),
  ('free', 'teamRoles', false, NULL),
  ('free', 'returnsManagement', false, NULL),
  ('free', 'multiLanguage', false, NULL),
  -- Pro plan
  ('pro', 'maxProducts', true, NULL),
  ('pro', 'analytics', true, NULL),
  ('pro', 'aiAssistant', true, NULL),
  ('pro', 'cashFlowForecast', true, NULL),
  ('pro', 'priceOptimizer', true, NULL),
  ('pro', 'multiShop', false, NULL),
  ('pro', 'gstr1Export', false, NULL),
  ('pro', 'stateSalesMap', false, NULL),
  ('pro', 'customInvoiceBranding', false, NULL),
  ('pro', 'teamRoles', false, NULL),
  ('pro', 'returnsManagement', true, NULL),
  ('pro', 'multiLanguage', true, NULL),
  -- Business plan
  ('business', 'maxProducts', true, NULL),
  ('business', 'analytics', true, NULL),
  ('business', 'aiAssistant', true, NULL),
  ('business', 'cashFlowForecast', true, NULL),
  ('business', 'priceOptimizer', true, NULL),
  ('business', 'multiShop', true, NULL),
  ('business', 'gstr1Export', true, NULL),
  ('business', 'stateSalesMap', true, NULL),
  ('business', 'customInvoiceBranding', true, NULL),
  ('business', 'teamRoles', true, NULL),
  ('business', 'returnsManagement', true, NULL),
  ('business', 'multiLanguage', true, NULL);
