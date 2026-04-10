import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type PlanTier = 'free' | 'pro' | 'business';

interface PlanLimits {
  maxProducts: number;
  analytics: boolean;
  aiAssistant: boolean;
  cashFlowForecast: boolean;
  priceOptimizer: boolean;
  multiShop: boolean;
  gstr1Export: boolean;
  stateSalesMap: boolean;
  customInvoiceBranding: boolean;
  teamRoles: boolean;
  returnsManagement: boolean;
  multiLanguage: boolean;
}

// Fallback defaults (used while DB data loads)
const DEFAULT_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    maxProducts: 50, analytics: false, aiAssistant: false, cashFlowForecast: false,
    priceOptimizer: false, multiShop: false, gstr1Export: false, stateSalesMap: false,
    customInvoiceBranding: false, teamRoles: false, returnsManagement: false, multiLanguage: false,
  },
  pro: {
    maxProducts: Infinity, analytics: true, aiAssistant: true, cashFlowForecast: true,
    priceOptimizer: true, multiShop: false, gstr1Export: false, stateSalesMap: false,
    customInvoiceBranding: false, teamRoles: false, returnsManagement: true, multiLanguage: true,
  },
  business: {
    maxProducts: Infinity, analytics: true, aiAssistant: true, cashFlowForecast: true,
    priceOptimizer: true, multiShop: true, gstr1Export: true, stateSalesMap: true,
    customInvoiceBranding: true, teamRoles: true, returnsManagement: true, multiLanguage: true,
  },
};

function buildLimitsFromRows(rows: any[], plan: PlanTier): PlanLimits {
  const base = { ...DEFAULT_LIMITS[plan] };
  for (const row of rows) {
    if (row.plan !== plan) continue;
    const key = row.feature_key as keyof PlanLimits;
    if (key === 'maxProducts') {
      base.maxProducts = row.limit_value != null ? row.limit_value : Infinity;
    } else if (key in base) {
      (base as any)[key] = row.enabled;
    }
  }
  return base;
}

export function useSubscription(shopId: string | null) {
  // Fetch plan features from DB
  const { data: planFeaturesRows } = useQuery({
    queryKey: ['plan-features'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('plan_features')
        .select('plan, feature_key, enabled, limit_value');
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000, // cache 5 min
  });

  const PLAN_LIMITS: Record<PlanTier, PlanLimits> = useMemo(() => {
    const rows = planFeaturesRows || [];
    return {
      free: buildLimitsFromRows(rows, 'free'),
      pro: buildLimitsFromRows(rows, 'pro'),
      business: buildLimitsFromRows(rows, 'business'),
    };
  }, [planFeaturesRows]);

  const { data: subscription, isLoading } = useQuery({
    queryKey: ['subscription', shopId],
    queryFn: async () => {
      if (!shopId) return null;
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('shop_id', shopId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!shopId,
  });

  const currentPlan: PlanTier = (subscription?.plan as PlanTier) || 'free';
  const limits = useMemo(() => PLAN_LIMITS[currentPlan], [PLAN_LIMITS, currentPlan]);

  const isExpired = subscription?.expires_at
    ? new Date(subscription.expires_at) < new Date()
    : false;

  const isTrial = !!subscription?.is_trial;
  const trialStartedAt = subscription?.trial_started_at
    ? new Date(subscription.trial_started_at)
    : null;

  const trialDaysLeft = useMemo(() => {
    if (!isTrial || !trialStartedAt) return 0;
    const trialEnd = new Date(trialStartedAt);
    trialEnd.setDate(trialEnd.getDate() + 14);
    const diff = Math.ceil((trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  }, [isTrial, trialStartedAt]);

  const isTrialExpired = isTrial && trialDaysLeft === 0;
  const effectivePlan: PlanTier = (isExpired || isTrialExpired) ? 'free' : currentPlan;
  const effectiveLimits = useMemo(() => PLAN_LIMITS[effectivePlan], [PLAN_LIMITS, effectivePlan]);

  return {
    subscription,
    currentPlan: effectivePlan,
    limits: effectiveLimits,
    canAccess: (feature: keyof PlanLimits) => {
      const value = effectiveLimits[feature];
      return typeof value === 'boolean' ? value : true;
    },
    isLoading,
    isExpired,
    isTrial,
    trialDaysLeft,
    isTrialExpired,
    PLAN_LIMITS,
  };
}

export { DEFAULT_LIMITS as PLAN_LIMITS };
export type { PlanLimits };
