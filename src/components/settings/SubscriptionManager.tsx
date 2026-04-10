import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription, type PlanTier, type PlanLimits } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, Crown, Sparkles, Zap, Loader2, Clock } from 'lucide-react';
import { toast } from 'sonner';

const PLAN_INFO: Record<PlanTier, { name: string; price: string; description: string; icon: React.ElementType }> = {
  free: { name: 'Free', price: '₹0/mo', description: 'Basic billing & inventory for small shops', icon: Zap },
  pro: { name: 'Pro', price: '₹299/mo', description: 'Unlimited products, AI assistant, and automations', icon: Sparkles },
  business: { name: 'Business', price: '₹499/mo', description: 'Multi-shop, GST reports, and advanced analytics', icon: Crown },
};

const FEATURE_LABELS: Record<keyof PlanLimits, string> = {
  maxProducts: 'Unlimited Products',
  analytics: 'Advanced Analytics',
  aiAssistant: 'AI Business Assistant',
  cashFlowForecast: 'Cash Flow Forecast',
  priceOptimizer: 'Price Optimizer',
  multiShop: 'Multi-Shop Management',
  gstr1Export: 'GSTR-1 Export',
  stateSalesMap: 'State Sales Map',
  customInvoiceBranding: 'Custom Invoice Branding',
  teamRoles: 'Team Roles & Permissions',
  returnsManagement: 'Returns Management',
  multiLanguage: 'Multi-Language Support',
};

const SubscriptionManager: React.FC = () => {
  const { currentShopId } = useAuth();
  const { currentPlan, limits, isLoading, isExpired, subscription, isTrial, trialDaysLeft, isTrialExpired, PLAN_LIMITS } = useSubscription(currentShopId);
  const queryClient = useQueryClient();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentInfo = PLAN_INFO[currentPlan];
  const CurrentIcon = currentInfo.icon;

  const handleStartTrial = async () => {
    if (!currentShopId) return;
    const { error } = await supabase
      .from('subscriptions')
      .insert({
        shop_id: currentShopId,
        plan: 'pro',
        status: 'active',
        is_trial: true,
        trial_started_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      } as any);
    if (error) {
      toast.error('Failed to start trial');
    } else {
      toast.success('🎉 Your 14-day Pro trial has started!');
      queryClient.invalidateQueries({ queryKey: ['subscription', currentShopId] });
    }
  };

  const handleUpgrade = (plan: PlanTier) => {
    toast.info(`Stripe payments coming soon! Contact support to upgrade to ${PLAN_INFO[plan].name}.`);
  };

  const booleanFeatures = Object.entries(FEATURE_LABELS).filter(([key]) => key !== 'maxProducts') as [keyof PlanLimits, string][];

    return (
    <div className="space-y-6">
      {/* Trial Banner */}
      {isTrial && !isTrialExpired && (
        <div className="rounded-xl border-2 border-amber-500/30 bg-amber-500/5 p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-foreground">Pro Trial Active</p>
            <p className="text-sm text-muted-foreground">
              {trialDaysLeft} day{trialDaysLeft !== 1 ? 's' : ''} remaining. Upgrade to keep Pro features after your trial ends.
            </p>
          </div>
          <Button size="sm" onClick={() => handleUpgrade('pro')}>
            <Sparkles className="w-3.5 h-3.5 mr-1" /> Upgrade Now
          </Button>
        </div>
      )}

      {isTrialExpired && (
        <div className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-destructive flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-foreground">Pro Trial Expired</p>
            <p className="text-sm text-muted-foreground">
              Your trial has ended. Upgrade to Pro to continue using premium features.
            </p>
          </div>
          <Button size="sm" onClick={() => handleUpgrade('pro')}>
            <Sparkles className="w-3.5 h-3.5 mr-1" /> Upgrade
          </Button>
        </div>
      )}

      {/* Current Plan Card */}
      <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center">
              <CurrentIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg text-foreground">{currentInfo.name} Plan</h3>
                <Badge variant={isExpired || isTrialExpired ? 'destructive' : 'default'} className="text-xs">
                  {isTrialExpired ? 'Trial Expired' : isExpired ? 'Expired' : isTrial ? 'Trial' : 'Active'}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{currentInfo.description}</p>
            </div>
          </div>
          <p className="text-2xl font-bold text-primary">{isTrial ? 'Free Trial' : currentInfo.price}</p>
        </div>
        {subscription?.expires_at && (
          <p className="text-xs text-muted-foreground mt-3">
            {isExpired || isTrialExpired ? 'Expired on' : isTrial ? 'Trial ends on' : 'Renews on'}: {new Date(subscription.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        )}
      </div>

      {/* Plan Comparison */}
      <div>
        <h4 className="font-semibold text-foreground mb-3">Compare Plans</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['free', 'pro', 'business'] as PlanTier[]).map((plan) => {
            const info = PLAN_INFO[plan];
            const planLimits = PLAN_LIMITS[plan];
            const isCurrent = currentPlan === plan;
            const Icon = info.icon;

            return (
              <div
                key={plan}
                className={`rounded-xl border p-5 flex flex-col ${
                  isCurrent
                    ? 'border-primary/40 bg-primary/5 ring-1 ring-primary/20'
                    : 'border-border hover:border-primary/20'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="w-4 h-4 text-primary" />
                  <h5 className="font-bold text-foreground">{info.name}</h5>
                  {isCurrent && <Badge variant="outline" className="text-xs ml-auto">Current</Badge>}
                </div>
                <p className="text-xl font-bold text-foreground mb-1">{info.price}</p>
                <p className="text-xs text-muted-foreground mb-4">{info.description}</p>

                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                    <span className="text-foreground">
                      {planLimits.maxProducts === Infinity ? 'Unlimited' : planLimits.maxProducts} Products
                    </span>
                  </div>
                  {booleanFeatures.map(([key, label]) => {
                    const hasFeature = planLimits[key] === true;
                    return (
                      <div key={key} className="flex items-center gap-2 text-sm">
                        {hasFeature ? (
                          <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 text-muted-foreground/40 flex-shrink-0" />
                        )}
                        <span className={hasFeature ? 'text-foreground' : 'text-muted-foreground/60'}>
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 space-y-2">
                  {isCurrent ? (
                    <Button variant="outline" className="w-full" disabled>
                      Current Plan
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="w-full gap-2"
                        variant={plan === 'business' ? 'default' : 'outline'}
                        onClick={() => handleUpgrade(plan)}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {currentPlan === 'free' || (currentPlan === 'pro' && plan === 'business')
                          ? `Upgrade to ${info.name}`
                          : `Switch to ${info.name}`}
                      </Button>
                      {plan === 'pro' && currentPlan === 'free' && !isTrial && !isTrialExpired && (
                        <Button
                          variant="ghost"
                          className="w-full gap-2 text-xs"
                          onClick={handleStartTrial}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Start 14-Day Free Trial
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Your Features */}
      <div>
        <h4 className="font-semibold text-foreground mb-3">Your Features</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/30 text-sm">
            <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
            <span className="text-foreground">
              {limits.maxProducts === Infinity ? 'Unlimited' : `Up to ${limits.maxProducts}`} Products
            </span>
          </div>
          {booleanFeatures.map(([key, label]) => {
            const has = limits[key] === true;
            return (
              <div
                key={key}
                className={`flex items-center gap-2 p-2.5 rounded-lg text-sm ${
                  has ? 'bg-muted/30' : 'bg-muted/10'
                }`}
              >
                {has ? (
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
                )}
                <span className={has ? 'text-foreground' : 'text-muted-foreground/60'}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SubscriptionManager;
