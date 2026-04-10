import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useSales, useCustomers } from '@/hooks/useShopData';
import { format, subMonths, startOfMonth } from 'date-fns';

const NewVsExistingChart: React.FC = () => {
  const { data: sales = [] } = useSales();
  const { data: customers = [] } = useCustomers();

  const chartData = useMemo(() => {
    // Build map of customer_id -> first sale date
    const customerFirstSale: Record<string, string> = {};
    const sortedSales = [...(sales as any[])].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    sortedSales.forEach(sale => {
      if (sale.customer_id && !customerFirstSale[sale.customer_id]) {
        customerFirstSale[sale.customer_id] = sale.created_at;
      }
    });

    // Generate last 6 months
    const months: { key: string; label: string; start: Date; end: Date }[] = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const start = startOfMonth(date);
      const end = i === 0 ? new Date() : startOfMonth(subMonths(new Date(), i - 1));
      months.push({
        key: format(start, 'yyyy-MM'),
        label: format(start, 'MMM yyyy'),
        start,
        end,
      });
    }

    return months.map(month => {
      const monthSales = sortedSales.filter(s => {
        const d = new Date(s.created_at);
        return d >= month.start && d < month.end;
      });

      let newCustomerSales = 0;
      let existingCustomerSales = 0;
      let newCustomerCount = 0;
      let existingCustomerCount = 0;

      const seenCustomers = new Set<string>();

      monthSales.forEach(sale => {
        const amount = Number(sale.total_amount);
        if (!sale.customer_id) {
          // Walk-in = always "new"
          newCustomerSales += amount;
          newCustomerCount++;
          return;
        }

        const firstSaleDate = customerFirstSale[sale.customer_id];
        const isNew = firstSaleDate && new Date(firstSaleDate) >= month.start && new Date(firstSaleDate) < month.end;

        if (isNew) {
          newCustomerSales += amount;
          if (!seenCustomers.has(sale.customer_id)) {
            newCustomerCount++;
            seenCustomers.add(sale.customer_id);
          }
        } else {
          existingCustomerSales += amount;
          if (!seenCustomers.has(sale.customer_id)) {
            existingCustomerCount++;
            seenCustomers.add(sale.customer_id);
          }
        }
      });

      return {
        month: month.label,
        'New Customer': newCustomerSales,
        'Existing Customer': existingCustomerSales,
        newCount: newCustomerCount,
        existingCount: existingCustomerCount,
      };
    });
  }, [sales, customers]);

  const hasData = chartData.some(d => d['New Customer'] > 0 || d['Existing Customer'] > 0);

  return (
    <div className="bg-card rounded-xl p-6 border border-border/50">
      <h3 className="text-lg font-semibold mb-4">New vs Existing Customer Sales</h3>

      {!hasData ? (
        <div className="h-[300px] flex items-center justify-center text-muted-foreground">
          No customer sales data available
        </div>
      ) : (
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  borderColor: 'hsl(var(--border))',
                  borderRadius: '8px',
                }}
                formatter={(value: number, name: string) => [
                  `₹${value.toLocaleString()}`,
                  name,
                ]}
              />
              <Legend />
              <Bar
                dataKey="New Customer"
                fill="hsl(142, 76%, 36%)"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
              <Bar
                dataKey="Existing Customer"
                fill="hsl(var(--muted-foreground) / 0.3)"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default NewVsExistingChart;
