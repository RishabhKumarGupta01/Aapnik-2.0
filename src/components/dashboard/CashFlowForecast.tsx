import React, { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import { useSales, useExpenses, useSalesReturns, usePurchaseReturns } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { subDays, addDays, format, parseISO, startOfDay, differenceInDays } from 'date-fns';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';

const CashFlowForecast: React.FC = () => {
  const { data: sales = [], isLoading: sL } = useSales();
  const { data: expenses = [], isLoading: eL } = useExpenses();
  const { data: salesReturns = [], isLoading: srL } = useSalesReturns();
  const { data: purchaseReturns = [], isLoading: prL } = usePurchaseReturns();

  const isLoading = sL || eL || srL || prL;

  const { chartData, totals } = useMemo(() => {
    const now = new Date();
    const lookback = 30;
    const forecast = 30;
    const cutoff = subDays(now, lookback);

    // Daily historical income
    const incomeMap = new Map<string, number>();
    const expenseMap = new Map<string, number>();

    sales.forEach(s => {
      const d = format(parseISO(s.created_at), 'yyyy-MM-dd');
      if (parseISO(s.created_at) >= cutoff) {
        incomeMap.set(d, (incomeMap.get(d) || 0) + Number(s.total_amount || 0));
      }
    });

    // Subtract sales returns from income
    salesReturns.forEach(r => {
      const d = format(parseISO(r.created_at), 'yyyy-MM-dd');
      if (parseISO(r.created_at) >= cutoff) {
        incomeMap.set(d, (incomeMap.get(d) || 0) - Number(r.total_amount || 0));
      }
    });

    // Add purchase returns as income recovery
    purchaseReturns.forEach(r => {
      const d = format(parseISO(r.created_at), 'yyyy-MM-dd');
      if (parseISO(r.created_at) >= cutoff) {
        incomeMap.set(d, (incomeMap.get(d) || 0) + Number(r.total_amount || 0));
      }
    });

    expenses.forEach(e => {
      const d = e.expense_date || format(parseISO(e.created_at), 'yyyy-MM-dd');
      if (parseISO(d) >= cutoff) {
        expenseMap.set(d, (expenseMap.get(d) || 0) + Number(e.amount || 0));
      }
    });

    // Compute daily averages from historical data
    const totalIncome = Array.from(incomeMap.values()).reduce((a, b) => a + b, 0);
    const totalExpense = Array.from(expenseMap.values()).reduce((a, b) => a + b, 0);
    const avgDailyIncome = totalIncome / lookback;
    const avgDailyExpense = totalExpense / lookback;

    const today = startOfDay(now);
    const data: { date: string; label: string; income: number; expenses: number; net: number; forecast?: boolean }[] = [];

    // Historical days
    for (let i = -6; i <= 0; i++) {
      const d = addDays(today, i);
      const key = format(d, 'yyyy-MM-dd');
      const inc = incomeMap.get(key) || 0;
      const exp = expenseMap.get(key) || 0;
      data.push({
        date: key,
        label: format(d, 'dd MMM'),
        income: Math.round(inc),
        expenses: Math.round(exp),
        net: Math.round(inc - exp),
      });
    }

    // Forecast days
    for (let i = 1; i <= forecast; i++) {
      const d = addDays(today, i);
      data.push({
        date: format(d, 'yyyy-MM-dd'),
        label: format(d, 'dd MMM'),
        income: Math.round(avgDailyIncome),
        expenses: Math.round(avgDailyExpense),
        net: Math.round(avgDailyIncome - avgDailyExpense),
        forecast: true,
      });
    }

    const projectedIncome = Math.round(avgDailyIncome * 30);
    const projectedExpense = Math.round(avgDailyExpense * 30);
    const projectedNet = projectedIncome - projectedExpense;

    return {
      chartData: data,
      totals: { projectedIncome, projectedExpense, projectedNet, avgDailyIncome: Math.round(avgDailyIncome), avgDailyExpense: Math.round(avgDailyExpense) },
    };
  }, [sales, expenses]);

  if (isLoading) return <Skeleton className="h-[380px] rounded-xl" />;

  const todayLabel = format(new Date(), 'dd MMM');

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Cash Flow Forecast</h2>
            <p className="text-sm text-muted-foreground">30-day projection based on recent trends</p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground mb-0.5">Projected Income</p>
          <p className="text-xl font-bold">₹{totals.projectedIncome.toLocaleString('en-IN')}</p>
          <p className="text-xs text-muted-foreground">~₹{totals.avgDailyIncome.toLocaleString('en-IN')}/day</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground mb-0.5">Projected Expenses</p>
          <p className="text-xl font-bold">₹{totals.projectedExpense.toLocaleString('en-IN')}</p>
          <p className="text-xs text-muted-foreground">~₹{totals.avgDailyExpense.toLocaleString('en-IN')}/day</p>
        </div>
        <div className={cn(
          'rounded-lg p-3',
          totals.projectedNet >= 0 ? 'bg-emerald-500/10' : 'bg-destructive/10'
        )}>
          <p className="text-xs text-muted-foreground mb-0.5">Net Cash Flow</p>
          <p className={cn(
            'text-xl font-bold',
            totals.projectedNet >= 0 ? 'text-emerald-600' : 'text-destructive'
          )}>
            {totals.projectedNet >= 0 ? '+' : ''}₹{totals.projectedNet.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="cfIncome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="cfExpense" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--destructive))" stopOpacity={0.2} />
                <stop offset="95%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10 }}
              className="fill-muted-foreground"
              interval={5}
            />
            <YAxis
              tick={{ fontSize: 10 }}
              className="fill-muted-foreground"
              tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const isForecast = payload[0]?.payload?.forecast;
                return (
                  <div className="rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
                    <p className="font-medium mb-1">{label} {isForecast ? '(forecast)' : ''}</p>
                    <p className="text-primary">Income: ₹{Number(payload[0]?.value || 0).toLocaleString('en-IN')}</p>
                    <p className="text-destructive">Expenses: ₹{Number(payload[1]?.value || 0).toLocaleString('en-IN')}</p>
                  </div>
                );
              }}
            />
            <ReferenceLine x={todayLabel} stroke="hsl(var(--foreground))" strokeDasharray="4 4" strokeOpacity={0.4} label={{ value: 'Today', fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
            <Area type="monotone" dataKey="income" stroke="hsl(var(--primary))" fill="url(#cfIncome)" strokeWidth={2} />
            <Area type="monotone" dataKey="expenses" stroke="hsl(var(--destructive))" fill="url(#cfExpense)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default CashFlowForecast;
