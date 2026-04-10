import React, { useState } from 'react';
import { Sparkles, TrendingUp, TrendingDown, AlertCircle, Loader2, RefreshCw, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useUpdateProduct } from '@/hooks/useShopData';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PriceRecommendation {
  product_id: string;
  product_name: string;
  current_price: number;
  suggested_price: number;
  change_percent: number;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  type: 'increase' | 'decrease' | 'clearance';
}

interface PriceOptimizerResponse {
  summary: string;
  recommendations: PriceRecommendation[];
  insights: string[];
}

const PriceOptimizer: React.FC = () => {
  const { currentShopId } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<PriceOptimizerResponse | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const { mutateAsync: updateProduct } = useUpdateProduct();

  const fetchOptimizations = async () => {
    if (!currentShopId) {
      toast.error('No shop selected');
      return;
    }

    setIsLoading(true);
    setData(null);
    setAppliedIds(new Set());

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/price-optimizer`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ shopId: currentShopId }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get recommendations');
      }

      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Price optimizer error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze prices');
    } finally {
      setIsLoading(false);
    }
  };

  const applyRecommendation = async (rec: PriceRecommendation) => {
    try {
      await updateProduct({
        id: rec.product_id,
        price: rec.suggested_price,
      });
      setAppliedIds((prev) => new Set([...prev, rec.product_id]));
      toast.success(`Updated ${rec.product_name} price to ₹${rec.suggested_price}`);
    } catch (error) {
      toast.error('Failed to update price');
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'medium':
        return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'increase':
        return <TrendingUp className="w-4 h-4 text-emerald-600" />;
      case 'decrease':
      case 'clearance':
        return <TrendingDown className="w-4 h-4 text-amber-600" />;
      default:
        return null;
    }
  };

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">AI Price Optimizer</CardTitle>
              <CardDescription>
                Get smart pricing recommendations based on sales patterns
              </CardDescription>
            </div>
          </div>
          <Button
            onClick={fetchOptimizations}
            disabled={isLoading}
            variant={data ? 'outline' : 'default'}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : data ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Analyze Prices
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Initial State */}
        {!isLoading && !data && (
          <div className="text-center py-8 text-muted-foreground">
            <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Click "Analyze Prices" to get AI-powered pricing recommendations</p>
            <p className="text-sm mt-1">Based on your last 90 days of sales data</p>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <div className="grid gap-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {data && !isLoading && (
          <>
            {/* Summary */}
            <div className="p-4 rounded-lg bg-primary/5 border border-primary/10">
              <p className="text-sm">{data.summary}</p>
            </div>

            {/* Insights */}
            {data.insights && data.insights.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-primary" />
                  Key Insights
                </h4>
                <ul className="space-y-1">
                  {data.insights.map((insight, i) => (
                    <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-1">•</span>
                      {insight}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recommendations */}
            {data.recommendations && data.recommendations.length > 0 ? (
              <div className="space-y-3">
                <h4 className="text-sm font-medium">Recommendations</h4>
                {data.recommendations.map((rec, i) => {
                  const isApplied = appliedIds.has(rec.product_id);
                  return (
                    <div
                      key={i}
                      className={`p-4 rounded-lg border transition-colors ${
                        isApplied ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800' : 'bg-card'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {getTypeIcon(rec.type)}
                            <span className="font-medium truncate">{rec.product_name}</span>
                            <Badge variant="outline" className={getPriorityColor(rec.priority)}>
                              {rec.priority}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-sm mb-2">
                            <span className="text-muted-foreground">
                              ₹{rec.current_price?.toLocaleString()}
                            </span>
                            <span className="text-muted-foreground">→</span>
                            <span className="font-semibold text-primary">
                              ₹{rec.suggested_price?.toLocaleString()}
                            </span>
                            <Badge
                              variant="secondary"
                              className={
                                rec.change_percent > 0
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                              }
                            >
                              {rec.change_percent > 0 ? '+' : ''}
                              {rec.change_percent?.toFixed(1)}%
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{rec.reason}</p>
                        </div>
                        <div className="flex gap-2">
                          {isApplied ? (
                            <Badge className="bg-emerald-600">
                              <Check className="w-3 h-3 mr-1" />
                              Applied
                            </Badge>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => applyRecommendation(rec)}
                              >
                                Apply
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <Check className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
                <p>Your prices look optimized!</p>
                <p className="text-sm">No major adjustments recommended at this time.</p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default PriceOptimizer;
