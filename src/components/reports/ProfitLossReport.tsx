import React, { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus, DollarSign, Calendar, RotateCcw } from 'lucide-react';
import { useSales, useExpenses, useProducts, usePurchases, useSalesReturns, usePurchaseReturns } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  startOfDay, startOfMonth, endOfMonth, subDays,
  isWithinInterval, parseISO, format, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval,
  endOfWeek,
} from 'date-fns';

const COLORS = ['hsl(221, 83%, 53%)', 'hsl(0, 84%, 60%)', 'hsl(142, 76%, 36%)', 'hsl(45, 93%, 47%)', 'hsl(262, 83%, 58%)'];

const ProfitLossReport: React.FC = () => {
  const { data: sales = [], isLoading: sl } = useSales();
  const { data: purchases = [], isLoading: pl } = usePurchases();
  const { data: expenses = [], isLoading: el } = useExpenses();
  const { data: products = [], isLoading: prl } = useProducts();
  const { data: salesReturns = [], isLoading: srl } = useSalesReturns();
  const { data: purchaseReturns = [], isLoading: prrl } = usePurchaseReturns();

  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });

  const isLoading = sl || pl || el || prl || srl || prrl;

  const setQuickFilter = (f: string) => {
    const today = new Date();
    switch (f) {
      case 'today': setDateRange({ from: startOfDay(today), to: today }); break;
      case 'week': setDateRange({ from: subDays(today, 7), to: today }); break;
      case 'month': setDateRange({ from: startOfMonth(today), to: endOfMonth(today) }); break;
      case 'quarter': setDateRange({ from: subDays(today, 90), to: today }); break;
    }
  };

  const inRange = (dateStr: string) => {
    if (!dateRange.from || !dateRange.to) return true;
    try {
      const d = parseISO(dateStr);
      return isWithinInterval(d, { start: startOfDay(dateRange.from), end: new Date(dateRange.to.getFullYear(), dateRange.to.getMonth(), dateRange.to.getDate(), 23, 59, 59) });
    } catch { return false; }
  };

  const data = useMemo(() => {
    const costMap = new Map<string, number>();
    products.forEach(p => { if (p.cost_price) costMap.set(p.id, Number(p.cost_price)); });

    const periodSales = sales.filter(s => inRange(s.created_at));
    const periodPurchases = (purchases as any[]).filter(p => inRange(p.created_at));
    const periodExpenses = expenses.filter(e => inRange(e.expense_date || e.created_at));
    const periodSalesReturns = salesReturns.filter(r => inRange(r.created_at));
    const periodPurchaseReturns = purchaseReturns.filter(r => inRange(r.created_at));

    const revenue = periodSales.reduce((s, sale) => s + Number(sale.total_amount || 0), 0);
    const salesReturnTotal = periodSalesReturns.reduce((s, r) => s + Number(r.total_amount || 0), 0);
    const netRevenue = revenue - salesReturnTotal;

    // COGS from sale items
    let cogs = 0;
    periodSales.forEach(sale => {
      ((sale as any).sale_items || []).forEach((item: any) => {
        const cost = costMap.get(item.product_id);
        if (cost) cogs += cost * (item.quantity || 1);
      });
    });

    const purchaseCost = periodPurchases.reduce((s, p) => s + Number(p.total_amount || 0), 0);
    const purchaseReturnTotal = periodPurchaseReturns.reduce((s, r) => s + Number(r.total_amount || 0), 0);
    const netPurchaseCost = purchaseCost - purchaseReturnTotal;
    const totalExpenses = periodExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    const grossProfit = netRevenue - cogs + purchaseReturnTotal;
    const netProfit = grossProfit - totalExpenses;
    const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
    const netMargin = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

    // Expense breakdown by category
    const expByCat: Record<string, number> = {};
    periodExpenses.forEach(e => {
      expByCat[e.category] = (expByCat[e.category] || 0) + Number(e.amount);
    });
    const expenseBreakdown = Object.entries(expByCat)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Trend data
    const from = dateRange.from || startOfMonth(new Date());
    const to = dateRange.to || endOfMonth(new Date());
    const diffDays = Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));

    let trendData: { label: string; revenue: number; purchases: number; expenses: number; profit: number }[] = [];

    if (diffDays <= 31) {
      const days = eachDayOfInterval({ start: from, end: to });
      trendData = days.map(day => {
        const dayStr = format(day, 'yyyy-MM-dd');
        const dayLabel = format(day, 'dd MMM');
        const rev = periodSales.filter(s => s.created_at.startsWith(dayStr)).reduce((s, sale) => s + Number(sale.total_amount), 0);
        const srRet = periodSalesReturns.filter(r => r.created_at.startsWith(dayStr)).reduce((s, r) => s + Number(r.total_amount), 0);
        const pur = periodPurchases.filter(p => p.created_at.startsWith(dayStr)).reduce((s, p) => s + Number(p.total_amount), 0);
        const prRet = periodPurchaseReturns.filter(r => r.created_at.startsWith(dayStr)).reduce((s, r) => s + Number(r.total_amount), 0);
        const exp = periodExpenses.filter(e => (e.expense_date || e.created_at).startsWith(dayStr)).reduce((s, e) => s + Number(e.amount), 0);
        return { label: dayLabel, revenue: rev - srRet, purchases: pur - prRet, expenses: exp, profit: (rev - srRet) - (pur - prRet) - exp };
      });
    } else if (diffDays <= 90) {
      const weeks = eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 });
      trendData = weeks.map(weekStart => {
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const label = format(weekStart, 'dd MMM');
        const inW = (d: string) => { const dt = parseISO(d); return dt >= weekStart && dt <= weekEnd; };
        const rev = periodSales.filter(s => inW(s.created_at)).reduce((s, sale) => s + Number(sale.total_amount), 0);
        const srRet = periodSalesReturns.filter(r => inW(r.created_at)).reduce((s, r) => s + Number(r.total_amount), 0);
        const pur = periodPurchases.filter(p => inW(p.created_at)).reduce((s, p) => s + Number(p.total_amount), 0);
        const prRet = periodPurchaseReturns.filter(r => inW(r.created_at)).reduce((s, r) => s + Number(r.total_amount), 0);
        const exp = periodExpenses.filter(e => inW(e.expense_date || e.created_at)).reduce((s, e) => s + Number(e.amount), 0);
        return { label, revenue: rev - srRet, purchases: pur - prRet, expenses: exp, profit: (rev - srRet) - (pur - prRet) - exp };
      });
    } else {
      const months = eachMonthOfInterval({ start: from, end: to });
      trendData = months.map(monthStart => {
        const monthEnd = endOfMonth(monthStart);
        const label = format(monthStart, 'MMM yy');
        const inM = (d: string) => { const dt = parseISO(d); return dt >= monthStart && dt <= monthEnd; };
        const rev = periodSales.filter(s => inM(s.created_at)).reduce((s, sale) => s + Number(sale.total_amount), 0);
        const srRet = periodSalesReturns.filter(r => inM(r.created_at)).reduce((s, r) => s + Number(r.total_amount), 0);
        const pur = periodPurchases.filter(p => inM(p.created_at)).reduce((s, p) => s + Number(p.total_amount), 0);
        const prRet = periodPurchaseReturns.filter(r => inM(r.created_at)).reduce((s, r) => s + Number(r.total_amount), 0);
        const exp = periodExpenses.filter(e => inM(e.expense_date || e.created_at)).reduce((s, e) => s + Number(e.amount), 0);
        return { label, revenue: rev - srRet, purchases: pur - prRet, expenses: exp, profit: (rev - srRet) - (pur - prRet) - exp };
      });
    }

    return {
      revenue, salesReturnTotal, netRevenue, cogs, purchaseCost, purchaseReturnTotal, netPurchaseCost,
      totalExpenses, grossProfit, netProfit, grossMargin, netMargin,
      salesCount: periodSales.length, purchaseCount: periodPurchases.length,
      salesReturnCount: periodSalesReturns.length, purchaseReturnCount: periodPurchaseReturns.length,
      expenseBreakdown, trendData,
    };
  }, [sales, purchases, expenses, products, salesReturns, purchaseReturns, dateRange]);

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;

  return (
    <div className="space-y-6">
      {/* Date Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <Button variant="outline" size="sm" onClick={() => setQuickFilter('today')}>Today</Button>
        <Button variant="outline" size="sm" onClick={() => setQuickFilter('week')}>Last 7 Days</Button>
        <Button variant="outline" size="sm" onClick={() => setQuickFilter('month')}>This Month</Button>
        <Button variant="outline" size="sm" onClick={() => setQuickFilter('quarter')}>Last 90 Days</Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              <Calendar className="w-4 h-4 mr-2" />
              {dateRange.from && dateRange.to
                ? `${format(dateRange.from, 'dd MMM')} - ${format(dateRange.to, 'dd MMM')}`
                : 'Custom Range'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarComponent
              mode="range"
              selected={{ from: dateRange.from, to: dateRange.to }}
              onSelect={(range) => setDateRange({ from: range?.from, to: range?.to })}
              numberOfMonths={2}
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <SummaryCard label="Net Revenue" value={data.netRevenue} icon={TrendingUp} color="text-primary" bg="bg-primary/10" sub={`${data.salesCount} sales`} />
        <SummaryCard label="Sales Returns" value={data.salesReturnTotal} icon={RotateCcw} color="text-amber-600" bg="bg-amber-500/10" sub={`${data.salesReturnCount} credit notes`} />
        <SummaryCard label="Net Purchases" value={data.netPurchaseCost} icon={TrendingDown} color="text-amber-600" bg="bg-amber-500/10" sub={`${data.purchaseReturnCount} debit notes`} />
        <SummaryCard label="Operating Expenses" value={data.totalExpenses} icon={Minus} color="text-destructive" bg="bg-destructive/10" />
        <SummaryCard
          label="Net Profit"
          value={data.netProfit}
          icon={data.netProfit >= 0 ? DollarSign : TrendingDown}
          color={data.netProfit >= 0 ? 'text-emerald-600' : 'text-destructive'}
          bg={data.netProfit >= 0 ? 'bg-emerald-500/10' : 'bg-destructive/10'}
          sub={`${data.netMargin.toFixed(1)}% margin`}
        />
      </div>

      {/* P&L Statement */}
      <div className="bg-card rounded-xl border border-border/50 p-6 space-y-3">
        <h3 className="text-lg font-semibold mb-4">Profit & Loss Statement</h3>
        <PLRow label="Sales Revenue" value={data.revenue} type="revenue" count={`${data.salesCount} transactions`} />
        {data.salesReturnTotal > 0 && (
          <PLRow label="Less: Sales Returns (Credit Notes)" value={data.salesReturnTotal} type="return" count={`${data.salesReturnCount} returns`} />
        )}
        <div className="border-t border-border/50 pt-2">
          <PLRow label="Net Revenue" value={data.netRevenue} type="revenue" />
        </div>
        <PLRow label="Cost of Goods Sold (COGS)" value={data.cogs} type="expense" />
        {data.purchaseReturnTotal > 0 && (
          <PLRow label="Less: Purchase Returns (Debit Notes)" value={data.purchaseReturnTotal} type="recovery" count={`${data.purchaseReturnCount} returns`} />
        )}
        <div className="border-t border-border/50 pt-2">
          <PLRow label="Gross Profit" value={data.grossProfit} type="profit" pct={data.grossMargin} />
        </div>
        <PLRow label="Total Purchases" value={data.purchaseCost} type="expense" count={`${data.purchaseCount} orders`} />
        <PLRow label="Operating Expenses" value={data.totalExpenses} type="expense" />
        <div className="border-t-2 border-border pt-3">
          <PLRow label="Net Profit / Loss" value={data.netProfit} type="profit" bold pct={data.netMargin} />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card rounded-xl border border-border/50 p-6">
          <h3 className="text-lg font-semibold mb-4">Revenue vs Costs Trend</h3>
          {data.trendData.some(d => d.revenue > 0 || d.purchases > 0 || d.expenses > 0) ? (
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.trendData} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`₹${value.toLocaleString('en-IN')}`, name]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                  />
                  <Legend />
                  <Bar dataKey="revenue" name="Net Revenue" fill="hsl(221, 83%, 53%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="purchases" name="Net Purchases" fill="hsl(45, 93%, 47%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="hsl(0, 84%, 60%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[320px] flex items-center justify-center text-muted-foreground">No data for selected period</div>
          )}
        </div>

        <div className="bg-card rounded-xl border border-border/50 p-6">
          <h3 className="text-lg font-semibold mb-4">Expense Breakdown</h3>
          {data.expenseBreakdown.length > 0 ? (
            <>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.expenseBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40}>
                      {data.expenseBreakdown.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => `₹${value.toLocaleString('en-IN')}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-4">
                {data.expenseBreakdown.slice(0, 5).map((cat, i) => (
                  <div key={cat.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-muted-foreground capitalize">{cat.name}</span>
                    </div>
                    <span className="font-medium">₹{cat.value.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground">No expenses recorded</div>
          )}
        </div>
      </div>
    </div>
  );
};

const SummaryCard: React.FC<{
  label: string; value: number; icon: React.ElementType; color: string; bg: string; sub?: string;
}> = ({ label, value, icon: Icon, color, bg, sub }) => (
  <div className="bg-card rounded-xl p-4 border border-border/50">
    <div className="flex items-center gap-2 mb-2">
      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', bg)}>
        <Icon className={cn('w-4 h-4', color)} />
      </div>
    </div>
    <p className="text-2xl font-bold">₹{Math.abs(value).toLocaleString('en-IN')}</p>
    <p className="text-sm text-muted-foreground">{label}</p>
    {sub && <p className="text-xs text-muted-foreground/60 mt-0.5">{sub}</p>}
  </div>
);

const PLRow: React.FC<{
  label: string; value: number; type: 'revenue' | 'expense' | 'profit' | 'return' | 'recovery'; bold?: boolean; pct?: number; count?: string;
}> = ({ label, value, type, bold, pct, count }) => {
  const isNeg = value < 0;
  return (
    <div className={cn('flex items-center justify-between py-1.5', bold && 'text-base')}>
      <div className="flex items-center gap-2">
        {type === 'revenue' && <TrendingUp className="w-4 h-4 text-primary" />}
        {type === 'expense' && <Minus className="w-4 h-4 text-destructive" />}
        {type === 'return' && <RotateCcw className="w-4 h-4 text-amber-500" />}
        {type === 'recovery' && <RotateCcw className="w-4 h-4 text-emerald-500" />}
        {type === 'profit' && (isNeg ? <TrendingDown className="w-4 h-4 text-destructive" /> : <DollarSign className="w-4 h-4 text-emerald-600" />)}
        <span className={cn('text-sm text-muted-foreground', bold && 'text-foreground font-semibold text-base')}>{label}</span>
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
          <span className={cn('text-xs px-1.5 py-0.5 rounded-full', isNeg ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-600')}>
            {pct.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
};

export default ProfitLossReport;
