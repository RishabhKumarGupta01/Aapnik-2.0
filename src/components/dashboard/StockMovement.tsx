import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, TrendingUp, Clock } from 'lucide-react';
import { useSales, useProducts } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { subDays, parseISO, differenceInDays } from 'date-fns';

type Window = '7' | '14' | '30';

const StockMovement: React.FC = () => {
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const { data: products = [], isLoading: productsLoading } = useProducts();
  const [window, setWindow] = useState<Window>('30');

  const isLoading = salesLoading || productsLoading;

  const movements = useMemo(() => {
    const days = Number(window);
    const cutoff = subDays(new Date(), days);

    // Aggregate qty sold per product in window
    const qtyMap = new Map<string, number>();
    sales.forEach(sale => {
      if (parseISO(sale.created_at) < cutoff) return;
      const items = (sale as any).sale_items || [];
      items.forEach((item: any) => {
        qtyMap.set(item.product_id, (qtyMap.get(item.product_id) || 0) + (item.quantity || 1));
      });
    });

    // Build movement data
    const data = products
      .filter(p => p.is_active !== false)
      .map(p => {
        const qtySold = qtyMap.get(p.id) || 0;
        const dailyRate = qtySold / days;
        const stock = p.stock || 0;
        const daysUntilOut = dailyRate > 0 ? Math.round(stock / dailyRate) : null;

        return {
          id: p.id,
          name: p.name,
          stock,
          qtySold,
          dailyRate,
          daysUntilOut,
        };
      })
      .filter(m => m.qtySold > 0)
      .sort((a, b) => b.dailyRate - a.dailyRate);

    const atRisk = data.filter(m => m.daysUntilOut !== null && m.daysUntilOut <= 14);

    return { data, atRisk };
  }, [sales, products, window]);

  if (isLoading) return <Skeleton className="h-[320px] rounded-xl" />;

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Activity className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Stock Movement</h2>
            <p className="text-sm text-muted-foreground">Fastest sellers & restock predictions</p>
          </div>
        </div>
        <Tabs value={window} onValueChange={(v) => setWindow(v as Window)}>
          <TabsList className="h-8">
            <TabsTrigger value="7" className="text-xs px-2.5 h-6">7 days</TabsTrigger>
            <TabsTrigger value="14" className="text-xs px-2.5 h-6">14 days</TabsTrigger>
            <TabsTrigger value="30" className="text-xs px-2.5 h-6">30 days</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* At-risk alert */}
      {movements.atRisk.length > 0 && (
        <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            <span className="text-sm font-medium text-destructive">
              {movements.atRisk.length} product{movements.atRisk.length !== 1 ? 's' : ''} may run out within 14 days
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {movements.atRisk.slice(0, 5).map(m => (
              <span key={m.id} className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">
                {m.name} — ~{m.daysUntilOut}d left
              </span>
            ))}
            {movements.atRisk.length > 5 && (
              <span className="text-xs text-muted-foreground">+{movements.atRisk.length - 5} more</span>
            )}
          </div>
        </div>
      )}

      {/* Top movers table */}
      {movements.data.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">No sales data in this period</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-muted-foreground">
                <th className="text-left py-2 font-medium">Product</th>
                <th className="text-right py-2 font-medium">Sold</th>
                <th className="text-right py-2 font-medium">Daily Avg</th>
                <th className="text-right py-2 font-medium">Stock</th>
                <th className="text-right py-2 font-medium">Days Left</th>
              </tr>
            </thead>
            <tbody>
              {movements.data.slice(0, 10).map((m, i) => (
                <tr key={m.id} className="border-b border-border/30">
                  <td className="py-2.5 flex items-center gap-2">
                    {i < 3 && <TrendingUp className="w-3.5 h-3.5 text-primary" />}
                    <span className={cn(i < 3 && 'font-medium')}>{m.name}</span>
                  </td>
                  <td className="text-right py-2.5 font-mono tabular-nums">{m.qtySold}</td>
                  <td className="text-right py-2.5 font-mono tabular-nums">{m.dailyRate.toFixed(1)}/d</td>
                  <td className="text-right py-2.5 font-mono tabular-nums">{m.stock}</td>
                  <td className="text-right py-2.5">
                    {m.daysUntilOut !== null ? (
                      <span className={cn(
                        'inline-flex items-center gap-1 font-mono tabular-nums px-2 py-0.5 rounded-full text-xs',
                        m.daysUntilOut <= 7 && 'bg-destructive/10 text-destructive',
                        m.daysUntilOut > 7 && m.daysUntilOut <= 14 && 'bg-amber-500/10 text-amber-600',
                        m.daysUntilOut > 14 && 'bg-muted text-muted-foreground',
                      )}>
                        <Clock className="w-3 h-3" />
                        {m.daysUntilOut}d
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {movements.data.length > 10 && (
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Showing top 10 of {movements.data.length} active products
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default StockMovement;
