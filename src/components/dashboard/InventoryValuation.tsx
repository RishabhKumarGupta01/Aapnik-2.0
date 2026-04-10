import React from 'react';
import { Package, TrendingUp, AlertTriangle } from 'lucide-react';
import { useProducts } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';

const InventoryValuation: React.FC = () => {
  const { data: products = [], isLoading } = useProducts();

  if (isLoading) return <Skeleton className="h-[180px] rounded-xl" />;

  const withCost = products.filter((p) => p.cost_price && Number(p.cost_price) > 0);
  const noCostCount = products.length - withCost.length;

  let totalCostValue = 0;
  let totalRetailValue = 0;
  let totalItems = 0;

  products.forEach((p) => {
    const stock = p.stock || 0;
    totalItems += stock;
    totalRetailValue += Number(p.price) * stock;
    if (p.cost_price && Number(p.cost_price) > 0) {
      totalCostValue += Number(p.cost_price) * stock;
    }
  });

  const potentialProfit = totalRetailValue - totalCostValue;

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Inventory Valuation</h2>
          <p className="text-sm text-muted-foreground">Stock value based on cost &amp; selling prices</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Package className="w-5 h-5 text-primary" />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground mb-0.5">Cost Value</p>
          <p className="text-xl font-bold">₹{totalCostValue.toLocaleString()}</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground mb-0.5">Retail Value</p>
          <p className="text-xl font-bold">₹{totalRetailValue.toLocaleString()}</p>
        </div>
        <div className="rounded-lg bg-emerald-500/10 p-3">
          <div className="flex items-center gap-1 mb-0.5">
            <TrendingUp className="w-3 h-3 text-emerald-600" />
            <p className="text-xs text-muted-foreground">Potential Profit</p>
          </div>
          <p className="text-xl font-bold text-emerald-600">₹{potentialProfit.toLocaleString()}</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground mb-0.5">Total Units</p>
          <p className="text-xl font-bold">{totalItems.toLocaleString()}</p>
        </div>
      </div>

      {noCostCount > 0 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
          <span>{noCostCount} product{noCostCount !== 1 ? 's' : ''} missing cost price — only retail value counted for those</span>
        </div>
      )}
    </div>
  );
};

export default InventoryValuation;
