import React, { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSales } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';

type Period = 'week' | 'month';

const SalesChart: React.FC = () => {
  const { t } = useLanguage();
  const { data: sales = [], isLoading } = useSales();
  const [period, setPeriod] = useState<Period>('week');

  const chartData = useMemo(() => {
    if (period === 'week') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const last7Days = [...Array(7)].map((_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - i));
        return {
          date: date.toISOString().split('T')[0],
          dayName: days[date.getDay()],
        };
      });

      return last7Days.map(({ date, dayName }) => {
        const daySales = sales.filter(s => s.created_at.split('T')[0] === date);
        return {
          name: dayName,
          sales: daySales.reduce((sum, s) => sum + Number(s.total_amount), 0),
          orders: daySales.length,
        };
      });
    } else {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      return [...Array(daysInMonth)].map((_, i) => {
        const day = i + 1;
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const daySales = sales.filter(s => s.created_at.split('T')[0] === dateStr);
        return {
          name: `${day}`,
          sales: daySales.reduce((sum, s) => sum + Number(s.total_amount), 0),
          orders: daySales.length,
        };
      });
    }
  }, [sales, period]);

  const hasData = chartData.some(d => d.sales > 0);
  const noDataMsg = period === 'week' ? 'No sales data for this week' : 'No sales data for this month';

  if (isLoading) {
    return (
      <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-6 w-32" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
        <Skeleton className="h-[300px] w-full" />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">{t('salesOverview')}</h3>
        <div className="flex gap-2">
          <button
            onClick={() => setPeriod('week')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
              period === 'week'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary'
            }`}
          >
            {t('thisWeek')}
          </button>
          <button
            onClick={() => setPeriod('month')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
              period === 'month'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary'
            }`}
          >
            {t('thisMonth')}
          </button>
        </div>
      </div>
      
      <div className="h-[300px]">
        {!hasData ? (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p>{noDataMsg}</p>
              <p className="text-sm">Start making sales to see the chart</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="name" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                interval={period === 'month' ? 4 : 0}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                tickFormatter={(value) => `₹${value / 1000}k`}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Sales']}
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#salesGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default SalesChart;
