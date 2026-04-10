import React, { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, DollarSign, RotateCcw } from 'lucide-react';
import { useSales, useExpenses, useProducts, useSalesReturns, usePurchaseReturns } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  startOfDay, startOfWeek, startOfMonth,
  isAfter, parseISO
} from 'date-fns';

type Period = 'daily' | 'weekly' | 'monthly';

const ProfitLossSummary: React.FC = () => {
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const { data: expenses = [], isLoading: expensesLoading } = useExpenses();
  const { data: products = [], isLoading: productsLoading } = useProducts();
  const { data: salesReturns = [], isLoading: srLoading } = useSalesReturns();
  const { data: purchaseReturns = [], isLoading: prLoading } = usePurchaseReturns();
  const [period, setPeriod] = useState<Period>('monthly');

  const isLoading = salesLoading || expensesLoading || productsLoading || srLoading || prLoading;

  const summary = useMemo(() => {
    const now = new Date();
    let cutoff: Date;
    if (period === 'daily') cutoff = startOfDay(now);
    else if (period === 'weekly') cutoff = startOfWeek(now, { weekStartsOn: 1 });
    else cutoff = startOfMonth(now);

    // Filter sales in period
    const periodSales = sales.filter(s => isAfter(parseISO(s.created_at), cutoff));

    // Revenue
    const revenue = periodSales.reduce((sum, s) => sum + Number(s.total_amount || 0), 0);

    // COGS
    const productCostMap = new Map<string, number>();
    products.forEach(p => {
      if (p.cost_price && Number(p.cost_price) > 0) {
        productCostMap.set(p.id, Number(p.cost_price));
      }
    });

    let cogs = 0;
    periodSales.forEach(sale => {
      const items = (sale as any).sale_items || [];
      items.forEach((item: any) => {
        const costPrice = productCostMap.get(item.product_id);
        if (costPrice) cogs += costPrice * (item.quantity || 1);
      });
    });

    const grossProfit = revenue - cogs;

    // Expenses in period
    const periodExpenses = expenses.filter(e => {
      const expDate = parseISO(e.expense_date || e.created_at);
      return isAfter(expDate, cutoff);
    });
    const totalExpenses = periodExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    // Sales returns (credit notes) — reduces revenue
    const periodSalesReturns = salesReturns.filter(r => isAfter(parseISO(r.created_at), cutoff));
    const salesReturnTotal = periodSalesReturns.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);

    // Purchase returns (debit notes) — reduces purchase cost / recovers money
    const periodPurchaseReturns = purchaseReturns.filter(r => isAfter(parseISO(r.created_at), cutoff));
    const purchaseReturnTotal = periodPurchaseReturns.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);

    const netRevenue = revenue - salesReturnTotal;
    const adjustedGrossProfit = netRevenue - cogs + purchaseReturnTotal;
    const netProfit = adjustedGrossProfit - totalExpenses;
    const grossMargin = netRevenue > 0 ? (adjustedGrossProfit / netRevenue) * 100 : 0;
    const netMargin = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

    return {
      revenue, salesReturnTotal, netRevenue, cogs, adjustedGrossProfit,
      purchaseReturnTotal, totalExpenses, netProfit, grossMargin, netMargin,
      txCount: periodSales.length,
      salesReturnCount: periodSalesReturns.length,
      purchaseReturnCount: periodPurchaseReturns.length,
    };
  }, [sales, expenses, products, salesReturns, purchaseReturns, period]);

  if (isLoading) return <Skeleton className="h-[280px] rounded-xl" />;

  const periodLabel = period === 'daily' ? "Today's" : period === 'weekly' ? "This Week's" : "This Month's";

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold">Profit & Loss</h2>
          <p className="text-sm text-muted-foreground">{periodLabel} financial summary</p>
        </div>
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList className="h-8">
            <TabsTrigger value="daily" className="text-xs px-2.5 h-6">Daily</TabsTrigger>
            <TabsTrigger value="weekly" className="text-xs px-2.5 h-6">Weekly</TabsTrigger>
            <TabsTrigger value="monthly" className="text-xs px-2.5 h-6">Monthly</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* P&L Breakdown */}
      <div className="space-y-2">
        <Row label="Sales Revenue" value={summary.revenue} type="revenue" count={`${summary.txCount} sales`} />
        {summary.salesReturnTotal > 0 && (
          <Row label="Sales Returns (Credit Notes)" value={summary.salesReturnTotal} type="return" count={`${summary.salesReturnCount} returns`} />
        )}
        <Row label="Net Revenue" value={summary.netRevenue} type="revenue" />
        <Row label="Cost of Goods Sold" value={summary.cogs} type="expense" />
        {summary.purchaseReturnTotal > 0 && (
          <Row label="Purchase Returns (Debit Notes)" value={summary.purchaseReturnTotal} type="recovery" count={`${summary.purchaseReturnCount} returns`} />
        )}
        <div className="border-t border-border/50 pt-2">
          <Row label="Gross Profit" value={summary.adjustedGrossProfit} type="profit" pct={summary.grossMargin} />
        </div>
        <Row label="Operating Expenses" value={summary.totalExpenses} type="expense" />
        <div className="border-t-2 border-border pt-2">
          <Row label="Net Profit" value={summary.netProfit} type="profit" bold pct={summary.netMargin} />
        </div>
      </div>
    </div>
  );
};

const Row: React.FC<{
  label: string;
  value: number;
  type: 'revenue' | 'expense' | 'profit' | 'return' | 'recovery';
  bold?: boolean;
  pct?: number;
  count?: string;
}> = ({ label, value, type, bold, pct, count }) => {
  const isNeg = value < 0;

  return (
    <div className={cn('flex items-center justify-between py-1', bold && 'text-base')}>
      <div className="flex items-center gap-2">
        {type === 'revenue' && <TrendingUp className="w-4 h-4 text-primary" />}
        {type === 'expense' && <Minus className="w-4 h-4 text-destructive" />}
        {type === 'return' && <RotateCcw className="w-4 h-4 text-amber-500" />}
        {type === 'recovery' && <RotateCcw className="w-4 h-4 text-emerald-500" />}
        {type === 'profit' && (
          isNeg
            ? <TrendingDown className="w-4 h-4 text-destructive" />
            : <DollarSign className="w-4 h-4 text-emerald-600" />
        )}
        <span className={cn('text-sm text-muted-foreground', bold && 'text-foreground font-semibold text-base')}>
          {label}
        </span>
        {count && <span className="text-xs text-muted-foreground/60">({count})</span>}
      </div>
      <div className="flex items-center gap-2">
        <span className={cn(
          'font-mono tabular-nums',
          bold ? 'font-bold text-base' : 'text-sm font-medium',
          type === 'expense' && 'text-destructive',
          type === 'return' && 'text-amber-600',
          type === 'recovery' && 'text-emerald-600',
          type === 'profit' && (isNeg ? 'text-destructive' : 'text-emerald-600'),
        )}>
          {type === 'expense' || type === 'return' ? '−' : ''}
          {type === 'recovery' ? '+' : ''}₹{Math.abs(value).toLocaleString('en-IN')}
        </span>
        {pct !== undefined && (
          <span className={cn(
            'text-xs px-1.5 py-0.5 rounded-full',
            isNeg ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-600'
          )}>
            {pct.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
};

export default ProfitLossSummary;
