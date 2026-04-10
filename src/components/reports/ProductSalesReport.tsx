import React, { useMemo, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSales, useProducts } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Download, TrendingUp, TrendingDown, Package, ArrowUpDown, FileText } from 'lucide-react';
import { exportToCSV } from '@/lib/csv-utils';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtCurrency } from '@/lib/currency';

const COLORS = [
  'hsl(221, 83%, 53%)', 'hsl(142, 76%, 36%)', 'hsl(45, 93%, 47%)',
  'hsl(0, 84%, 60%)', 'hsl(280, 67%, 50%)', 'hsl(190, 90%, 40%)',
  'hsl(30, 90%, 50%)', 'hsl(330, 70%, 50%)',
];

type SortKey = 'revenue' | 'quantity' | 'margin' | 'name';

const ProductSalesReport: React.FC = () => {
  const { t } = useLanguage();
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const { data: products = [], isLoading: productsLoading } = useProducts();
  const [sortBy, setSortBy] = useState<SortKey>('revenue');
  const [sortAsc, setSortAsc] = useState(false);
  const [period, setPeriod] = useState(30);

  const isLoading = salesLoading || productsLoading;

  const analysis = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - period);
    const filtered = sales.filter(s => new Date(s.created_at) >= cutoff);

    const costMap = new Map<string, number>();
    const priceMap = new Map<string, number>();
    products.forEach(p => {
      costMap.set(p.id, Number(p.cost_price) || 0);
      priceMap.set(p.id, Number(p.price) || 0);
    });

    const productData: Record<string, { name: string; revenue: number; quantity: number; cost: number }> = {};

    filtered.forEach(sale => {
      (sale.sale_items as any[] || []).forEach((item: any) => {
        if (!productData[item.product_id]) {
          productData[item.product_id] = { name: item.product_name, revenue: 0, quantity: 0, cost: 0 };
        }
        const qty = item.quantity || 1;
        productData[item.product_id].revenue += Number(item.total);
        productData[item.product_id].quantity += qty;
        productData[item.product_id].cost += (costMap.get(item.product_id) || 0) * qty;
      });
    });

    const list = Object.entries(productData).map(([id, d]) => {
      const profit = d.revenue - d.cost;
      const margin = d.revenue > 0 ? (profit / d.revenue) * 100 : 0;
      return { id, ...d, profit, margin };
    });

    list.sort((a, b) => {
      const mul = sortAsc ? 1 : -1;
      if (sortBy === 'name') return mul * a.name.localeCompare(b.name);
      return mul * (a[sortBy] - b[sortBy]);
    });

    const totalRevenue = list.reduce((s, p) => s + p.revenue, 0);
    const totalCost = list.reduce((s, p) => s + p.cost, 0);
    const totalProfit = totalRevenue - totalCost;
    const avgMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    return { list, totalRevenue, totalCost, totalProfit, avgMargin };
  }, [sales, products, period, sortBy, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) setSortAsc(!sortAsc);
    else { setSortBy(key); setSortAsc(false); }
  };

  const handleExport = () => {
    const rows = analysis.list.map(p => ({
      Product: p.name,
      QtySold: p.quantity,
      Revenue: p.revenue.toFixed(2),
      Cost: p.cost.toFixed(2),
      Profit: p.profit.toFixed(2),
      Margin: p.margin.toFixed(1),
    }));
    const columns = [
      { key: 'Product' as const, header: 'Product' },
      { key: 'QtySold' as const, header: 'Qty Sold' },
      { key: 'Revenue' as const, header: 'Revenue' },
      { key: 'Cost' as const, header: 'Cost' },
      { key: 'Profit' as const, header: 'Profit' },
      { key: 'Margin' as const, header: 'Margin %' },
    ];
    exportToCSV(rows, `product-sales-${period}d`, columns);
  };

  const handlePDFExport = () => {
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Product Sales Analysis', pw / 2, 20, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Period: Last ${period} Days  |  Generated: ${new Date().toLocaleDateString()}`, pw / 2, 28, { align: 'center' });

    let y = 36;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`Revenue: ${fmtCurrency(analysis.totalRevenue)}`, 14, y);
    doc.text(`COGS: ${fmtCurrency(analysis.totalCost)}`, pw / 2, y);
    y += 7;
    doc.text(`Profit: ${fmtCurrency(analysis.totalProfit)}`, 14, y);
    doc.text(`Avg Margin: ${analysis.avgMargin.toFixed(1)}%`, pw / 2, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      head: [['#', 'Product', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin %']],
      body: analysis.list.map((p, i) => [
        i + 1, p.name, p.quantity,
        fmtCurrency(p.revenue),
        fmtCurrency(p.cost),
        fmtCurrency(p.profit),
        `${p.margin.toFixed(1)}%`,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [59, 130, 246] },
    });

    doc.save(`product_sales_analysis_${period}d_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-[350px] rounded-xl" />
      </div>
    );
  }

  const top8 = analysis.list.slice(0, 8);
  const pieData = top8.map(p => ({ name: p.name, value: p.revenue }));

  const stats = [
    { label: 'Total Revenue', value: `₹${analysis.totalRevenue.toLocaleString()}`, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
    { label: 'Total COGS', value: `₹${analysis.totalCost.toLocaleString()}`, icon: TrendingDown, color: 'text-destructive', bg: 'bg-destructive/10' },
    { label: 'Total Profit', value: `₹${analysis.totalProfit.toLocaleString()}`, icon: TrendingUp, color: analysis.totalProfit >= 0 ? 'text-emerald-600' : 'text-destructive', bg: analysis.totalProfit >= 0 ? 'bg-emerald-500/10' : 'bg-destructive/10' },
    { label: 'Avg Margin', value: `${analysis.avgMargin.toFixed(1)}%`, icon: Package, color: 'text-primary', bg: 'bg-primary/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Period + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex gap-2">
          {[7, 30, 90, 365].map(d => (
            <Button key={d} size="sm" variant={period === d ? 'default' : 'outline'} onClick={() => setPeriod(d)}>
              {d < 365 ? `${d} Days` : '1 Year'}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" /> CSV
        </Button>
        <Button size="sm" variant="outline" onClick={handlePDFExport}>
          <FileText className="w-4 h-4 mr-2" /> PDF
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-card rounded-xl p-4 border border-border/50">
            <div className={`w-8 h-8 rounded-lg ${s.bg} flex items-center justify-center mb-2`}>
              <s.icon className={`w-4 h-4 ${s.color}`} />
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      {analysis.list.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Top Products by Revenue</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top8} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString()}`} />
                  <Bar dataKey="revenue" fill="hsl(221, 83%, 53%)" radius={[0, 4, 4, 0]} name="Revenue" />
                  <Bar dataKey="cost" fill="hsl(0, 84%, 60%)" radius={[0, 4, 4, 0]} name="Cost" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Revenue Distribution</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name.slice(0, 12)} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => `₹${v.toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {analysis.list.length > 0 ? (
        <div className="bg-card rounded-xl border border-border/50 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead className="cursor-pointer" onClick={() => toggleSort('name')}>
                  Product <ArrowUpDown className="w-3 h-3 inline ml-1" />
                </TableHead>
                <TableHead className="cursor-pointer text-right" onClick={() => toggleSort('quantity')}>
                  Qty Sold <ArrowUpDown className="w-3 h-3 inline ml-1" />
                </TableHead>
                <TableHead className="cursor-pointer text-right" onClick={() => toggleSort('revenue')}>
                  Revenue <ArrowUpDown className="w-3 h-3 inline ml-1" />
                </TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Profit</TableHead>
                <TableHead className="cursor-pointer text-right" onClick={() => toggleSort('margin')}>
                  Margin <ArrowUpDown className="w-3 h-3 inline ml-1" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {analysis.list.map((p, i) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-muted-foreground">{i + 1}</TableCell>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-right">{p.quantity}</TableCell>
                  <TableCell className="text-right font-semibold">₹{p.revenue.toLocaleString()}</TableCell>
                  <TableCell className="text-right text-muted-foreground">₹{p.cost.toLocaleString()}</TableCell>
                  <TableCell className={`text-right font-semibold ${p.profit >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                    ₹{p.profit.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={p.margin >= 20 ? 'default' : p.margin >= 0 ? 'secondary' : 'destructive'}>
                      {p.margin.toFixed(1)}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="bg-card rounded-xl p-12 border border-border/50 text-center text-muted-foreground">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">No product sales data</p>
          <p className="text-sm">Sales data will appear here once you start selling</p>
        </div>
      )}
    </div>
  );
};

export default ProductSalesReport;
