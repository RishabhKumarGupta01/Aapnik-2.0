import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useProducts } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts';

const ProfitMarginChart: React.FC = () => {
  const { data: products = [], isLoading } = useProducts();

  // Only products with cost_price set
  const productsWithCost = products
    .filter((p) => p.cost_price && Number(p.cost_price) > 0)
    .map((p) => {
      const cost = Number(p.cost_price);
      const price = Number(p.price);
      const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
      const profit = price - cost;
      return {
        name: p.name.length > 18 ? p.name.slice(0, 16) + '…' : p.name,
        fullName: p.name,
        cost,
        price,
        margin: Math.round(margin * 10) / 10,
        profit,
        stock: p.stock,
      };
    })
    .sort((a, b) => a.margin - b.margin);

  // Summary stats
  const avgMargin = productsWithCost.length > 0
    ? productsWithCost.reduce((s, p) => s + p.margin, 0) / productsWithCost.length
    : 0;
  const lowMarginCount = productsWithCost.filter((p) => p.margin < 15).length;
  const highMarginCount = productsWithCost.filter((p) => p.margin >= 40).length;
  const topChart = productsWithCost.slice(-15); // show up to 15 products

  if (isLoading) {
    return <Skeleton className="h-[420px] rounded-xl" />;
  }

  if (productsWithCost.length === 0) {
    return (
      <div className="bg-card rounded-xl border border-border/50 p-6">
        <h2 className="text-lg font-semibold mb-2">Profit Margin Analysis</h2>
        <div className="text-center py-8">
          <p className="text-muted-foreground text-sm">
            No products with cost price set. Add cost prices in Inventory to see margin analysis.
          </p>
        </div>
      </div>
    );
  }

  const getBarColor = (margin: number) => {
    if (margin < 10) return 'hsl(var(--destructive))';
    if (margin < 20) return 'hsl(30, 80%, 55%)';
    if (margin < 40) return 'hsl(45, 85%, 50%)';
    return 'hsl(142, 60%, 45%)';
  };

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Profit Margin Analysis</h2>
        <p className="text-sm text-muted-foreground">Cost vs selling price insights per product</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <p className="text-2xl font-bold">{Math.round(avgMargin)}%</p>
          <p className="text-xs text-muted-foreground">Avg Margin</p>
        </div>
        <div className="rounded-lg bg-destructive/10 p-3 text-center">
          <div className="flex items-center justify-center gap-1">
            <TrendingDown className="w-4 h-4 text-destructive" />
            <p className="text-2xl font-bold text-destructive">{lowMarginCount}</p>
          </div>
          <p className="text-xs text-muted-foreground">Low (&lt;15%)</p>
        </div>
        <div className="rounded-lg bg-emerald-500/10 p-3 text-center">
          <div className="flex items-center justify-center gap-1">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <p className="text-2xl font-bold text-emerald-600">{highMarginCount}</p>
          </div>
          <p className="text-xs text-muted-foreground">High (≥40%)</p>
        </div>
      </div>

      {/* Chart */}
      <div className="h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={topChart} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
            <XAxis
              type="number"
              domain={[0, 'auto']}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const d = payload[0].payload;
                return (
                  <div className="bg-popover border border-border rounded-lg shadow-md p-3 text-sm">
                    <p className="font-semibold mb-1">{d.fullName}</p>
                    <div className="space-y-0.5 text-muted-foreground">
                      <p>Cost: <span className="text-foreground font-medium">₹{d.cost.toLocaleString()}</span></p>
                      <p>Price: <span className="text-foreground font-medium">₹{d.price.toLocaleString()}</span></p>
                      <p>Profit: <span className="text-foreground font-medium">₹{d.profit.toLocaleString()}</span></p>
                      <p>Margin: <span className="text-foreground font-semibold">{d.margin}%</span></p>
                      <p>Stock: <span className="text-foreground">{d.stock}</span></p>
                    </div>
                  </div>
                );
              }}
            />
            <ReferenceLine x={avgMargin} stroke="hsl(var(--primary))" strokeDasharray="4 4" label="" />
            <Bar dataKey="margin" radius={[0, 4, 4, 0]} barSize={16}>
              {topChart.map((entry, idx) => (
                <Cell key={idx} fill={getBarColor(entry.margin)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Low-margin products alert */}
      {lowMarginCount > 0 && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
          <p className="text-sm font-medium text-destructive">
            {lowMarginCount} product{lowMarginCount !== 1 ? 's' : ''} with margins below 15%
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {productsWithCost
              .filter((p) => p.margin < 15)
              .slice(0, 3)
              .map((p) => `${p.fullName} (${p.margin}%)`)
              .join(', ')}
            {lowMarginCount > 3 ? ` +${lowMarginCount - 3} more` : ''}
          </p>
        </div>
      )}
    </div>
  );
};

export default ProfitMarginChart;
