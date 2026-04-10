import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Lock, Sparkles } from 'lucide-react';

interface UpgradePromptProps {
  feature: string;
  requiredPlan?: 'pro' | 'business';
  description?: string;
}

const UpgradePrompt: React.FC<UpgradePromptProps> = ({ 
  feature, 
  requiredPlan = 'pro',
  description 
}) => {
  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-6 w-6 text-primary" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">
          {feature} — {requiredPlan === 'business' ? 'Business' : 'Pro'} Feature
        </h3>
        <p className="text-sm text-muted-foreground max-w-md mb-6">
          {description || `Upgrade to the ${requiredPlan === 'business' ? 'Business' : 'Pro'} plan to unlock ${feature.toLowerCase()} and other powerful features.`}
        </p>
        <Link to="/settings">
          <Button className="gap-2">
            <Sparkles className="h-4 w-4" /> Upgrade to {requiredPlan === 'business' ? 'Business' : 'Pro'}
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
};

export default UpgradePrompt;
