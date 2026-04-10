import React, { useMemo } from 'react';
import { Download, TrendingUp, TrendingDown, DollarSign, ShoppingCart, Users, Package } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboardStats, useSales, useExpenses, useProducts } from '@/hooks/useShopData';
import { useSubscription } from '@/hooks/useSubscription';
import UpgradePrompt from '@/components/subscription/UpgradePrompt';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import DuePaymentReport from '@/components/reports/DuePaymentReport';
import GSTReport from '@/components/reports/GSTReport';
import ProfitLossReport from '@/components/reports/ProfitLossReport';
import SupplierPurchaseReport from '@/components/reports/SupplierPurchaseReport';
import ProductSalesReport from '@/components/reports/ProductSalesReport';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtCurrency } from '@/lib/currency';

const Reports: React.FC = () => {
  const { t } = useLanguage();
  const { currentShopId } = useAuth();
  const { canAccess, isLoading: subLoading } = useSubscription(currentShopId);
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const { data: expenses = [], isLoading: expensesLoading } = useExpenses();
  const { data: products = [], isLoading: productsLoading } = useProducts();

  const isLoading = statsLoading || salesLoading || expensesLoading || productsLoading;

  // Calculate report data from real data
  const reportData = useMemo(() => {
    // Revenue by day (last 7 days)
    const last7Days = [...Array(7)].map((_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split('T')[0];
    });

    const dailyRevenue = last7Days.map(date => {
      const daySales = sales.filter(s => s.created_at.split('T')[0] === date);
      const dayExpenses = expenses.filter(e => e.expense_date === date);
      return {
        day: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: daySales.reduce((sum, s) => sum + Number(s.total_amount), 0),
        expenses: dayExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
      };
    });

    // Sales by hour (today)
    const today = new Date().toISOString().split('T')[0];
    const todaySales = sales.filter(s => s.created_at.split('T')[0] === today);
    
    const hourlyData = [...Array(24)].map((_, hour) => {
      const hourSales = todaySales.filter(s => {
        const saleHour = new Date(s.created_at).getHours();
        return saleHour === hour;
      });
      return {
        hour: `${hour.toString().padStart(2, '0')}:00`,
        sales: hourSales.length,
        revenue: hourSales.reduce((sum, s) => sum + Number(s.total_amount), 0),
      };
    }).filter(h => h.sales > 0 || h.revenue > 0);

    // Top products by sales
    const productSales: Record<string, { name: string; quantity: number; revenue: number }> = {};
    sales.forEach(sale => {
      (sale.sale_items as any[])?.forEach(item => {
        if (!productSales[item.product_id]) {
          productSales[item.product_id] = { name: item.product_name, quantity: 0, revenue: 0 };
        }
        productSales[item.product_id].quantity += item.quantity;
        productSales[item.product_id].revenue += Number(item.total);
      });
    });

    const topProducts = Object.values(productSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Total calculations
    const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total_amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const profit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

    return {
      dailyRevenue,
      hourlyData,
      topProducts,
      totalRevenue,
      totalExpenses,
      profit,
      profitMargin,
      totalTransactions: sales.length,
      avgOrderValue: sales.length > 0 ? totalRevenue / sales.length : 0,
    };
  }, [sales, expenses]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[300px] rounded-xl" />
          <Skeleton className="h-[300px] rounded-xl" />
        </div>
      </div>
    );
  }

  const insights = [
    {
      title: 'Total Revenue',
      value: `₹${reportData.totalRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: 'text-emerald-600',
      bg: 'bg-emerald-500/10',
    },
    {
      title: 'Total Expenses',
      value: `₹${reportData.totalExpenses.toLocaleString()}`,
      icon: TrendingDown,
      color: 'text-destructive',
      bg: 'bg-destructive/10',
    },
    {
      title: 'Net Profit',
      value: `₹${reportData.profit.toLocaleString()}`,
      icon: reportData.profit >= 0 ? TrendingUp : TrendingDown,
      color: reportData.profit >= 0 ? 'text-emerald-600' : 'text-destructive',
      bg: reportData.profit >= 0 ? 'bg-emerald-500/10' : 'bg-destructive/10',
    },
    {
      title: 'Profit Margin',
      value: `${reportData.profitMargin.toFixed(1)}%`,
      icon: TrendingUp,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
  ];

  const handleExportReport = () => {
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Business Overview Report', pw / 2, 20, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pw / 2, 28, { align: 'center' });

    let y = 38;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Key Metrics', 14, y);
    y += 8;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const metrics = [
      ['Total Revenue', fmtCurrency(reportData.totalRevenue)],
      ['Total Expenses', fmtCurrency(reportData.totalExpenses)],
      ['Net Profit', fmtCurrency(reportData.profit)],
      ['Profit Margin', `${reportData.profitMargin.toFixed(1)}%`],
      ['Total Transactions', reportData.totalTransactions.toString()],
      ['Avg Order Value', fmtCurrency(reportData.avgOrderValue)],
      ['Customers', (stats?.customerCount || 0).toString()],
      ['Products', products.length.toString()],
    ];
    metrics.forEach(([label, value]) => {
      doc.text(label, 14, y);
      doc.text(value, pw - 14, y, { align: 'right' });
      y += 6;
    });

    y += 6;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Revenue Trend (Last 7 Days)', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Day', 'Revenue', 'Expenses']],
      body: reportData.dailyRevenue.map(d => [
        d.day,
        fmtCurrency(d.revenue),
        fmtCurrency(d.expenses),
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [59, 130, 246] },
    });

    y = (doc as any).lastAutoTable.finalY + 10;

    if (reportData.topProducts.length > 0) {
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Top Selling Products', 14, y);
      y += 4;

      autoTable(doc, {
        startY: y,
        head: [['#', 'Product', 'Qty Sold', 'Revenue']],
        body: reportData.topProducts.map((p, i) => [
          i + 1,
          p.name,
          p.quantity,
          fmtCurrency(p.revenue),
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [59, 130, 246] },
      });
    }

    doc.save(`business_overview_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (!subLoading && !canAccess('analytics')) {
    return (
      <div className="p-6">
        <UpgradePrompt feature="Advanced Reports & Analytics" requiredPlan="pro" description="Unlock detailed profit/loss reports, GST reports, supplier analytics, and product sales insights." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t('reports')}</h1>
          <p className="text-muted-foreground">Business analytics and insights</p>
        </div>
        <Button onClick={handleExportReport}>
          <Download className="w-4 h-4 mr-2" />
          Export Report
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
          <TabsList className="w-max">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="pnl">Profit & Loss</TabsTrigger>
            <TabsTrigger value="gst">GST Report</TabsTrigger>
            <TabsTrigger value="due-payments">Due Payments</TabsTrigger>
            <TabsTrigger value="supplier-purchases">Supplier Purchases</TabsTrigger>
            <TabsTrigger value="product-sales">Product Sales</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-6">

      {/* Key Insights */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {insights.map((insight) => (
          <div key={insight.title} className="bg-card rounded-xl p-4 border border-border/50">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-8 h-8 rounded-lg ${insight.bg} flex items-center justify-center`}>
                <insight.icon className={`w-4 h-4 ${insight.color}`} />
              </div>
            </div>
            <p className="text-2xl font-bold">{insight.value}</p>
            <p className="text-sm text-muted-foreground">{insight.title}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trend */}
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <h3 className="text-lg font-semibold mb-4">Revenue Trend (Last 7 Days)</h3>
          {reportData.dailyRevenue.some(d => d.revenue > 0) ? (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={reportData.dailyRevenue}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `₹${v / 1000}k`} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Revenue']} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(142, 76%, 36%)"
                    strokeWidth={2}
                    fill="url(#revenueGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground">
              No revenue data available
            </div>
          )}
        </div>

        {/* Sales by Hour */}
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <h3 className="text-lg font-semibold mb-4">Today's Sales by Hour</h3>
          {reportData.hourlyData.length > 0 ? (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reportData.hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" />
                  <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number, name: string) => [
                    name === 'revenue' ? `₹${value.toLocaleString()}` : value,
                    name === 'revenue' ? 'Revenue' : 'Sales'
                  ]} />
                  <Bar dataKey="sales" fill="hsl(221, 83%, 53%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground">
              No sales data for today
            </div>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <ShoppingCart className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Total Transactions</span>
          </div>
          <p className="text-2xl font-bold">{reportData.totalTransactions}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Avg Order Value</span>
          </div>
          <p className="text-2xl font-bold">₹{reportData.avgOrderValue.toFixed(0)}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Customers</span>
          </div>
          <p className="text-2xl font-bold">{stats?.customerCount || 0}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <Package className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Products</span>
          </div>
          <p className="text-2xl font-bold">{products.length}</p>
        </div>
      </div>

      {/* Top Products */}
      {reportData.topProducts.length > 0 && (
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <h3 className="text-lg font-semibold mb-4">Top Selling Products</h3>
          <div className="space-y-4">
            {reportData.topProducts.map((product, index) => (
              <div key={product.name} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center">
                    {index + 1}
                  </span>
                  <span className="font-medium">{product.name}</span>
                </div>
                <div className="text-right">
                  <p className="font-semibold">₹{product.revenue.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{product.quantity} sold</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
        </TabsContent>

        <TabsContent value="pnl">
          <ProfitLossReport />
        </TabsContent>

        <TabsContent value="gst">
          <GSTReport />
        </TabsContent>

        <TabsContent value="due-payments">
          <DuePaymentReport />
        </TabsContent>

        <TabsContent value="supplier-purchases">
          <SupplierPurchaseReport />
        </TabsContent>

        <TabsContent value="product-sales">
          <ProductSalesReport />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Reports;