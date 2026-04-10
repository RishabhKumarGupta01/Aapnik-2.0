import React, { useMemo, useState } from 'react';
import { Package, TrendingUp, Download, Calendar, FileText } from 'lucide-react';
import { usePurchases, useSuppliers } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { exportToCSV } from '@/lib/csv-utils';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtCurrency } from '@/lib/currency';

const COLORS = [
  'hsl(221, 83%, 53%)', 'hsl(142, 76%, 36%)', 'hsl(38, 92%, 50%)',
  'hsl(0, 84%, 60%)', 'hsl(262, 83%, 58%)', 'hsl(187, 85%, 43%)',
  'hsl(330, 81%, 60%)', 'hsl(25, 95%, 53%)',
];

const SupplierPurchaseReport: React.FC = () => {
  const { data: purchases = [], isLoading: pl } = usePurchases();
  const { data: suppliers = [], isLoading: sl } = useSuppliers();
  const [period, setPeriod] = useState<'all' | '30' | '90' | '365'>('all');

  const isLoading = pl || sl;

  const reportData = useMemo(() => {
    const now = new Date();
    const filtered = period === 'all' ? purchases : purchases.filter(p => {
      const days = (now.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24);
      return days <= Number(period);
    });

    const supplierMap = new Map(suppliers.map(s => [s.id, s]));

    const summary: Record<string, {
      id: string; name: string; totalSpent: number; invoiceCount: number;
      avgInvoice: number; lastPurchase: string; outstanding: number;
    }> = {};

    filtered.forEach(p => {
      const sid = p.supplier_id || 'unknown';
      const supplier = supplierMap.get(sid);
      if (!summary[sid]) {
        summary[sid] = {
          id: sid,
          name: supplier?.name || 'Walk-in',
          totalSpent: 0,
          invoiceCount: 0,
          avgInvoice: 0,
          lastPurchase: '',
          outstanding: Number(supplier?.outstanding_balance || 0),
        };
      }
      summary[sid].totalSpent += Number(p.total_amount);
      summary[sid].invoiceCount += 1;
      if (!summary[sid].lastPurchase || p.created_at > summary[sid].lastPurchase) {
        summary[sid].lastPurchase = p.created_at;
      }
    });

    const list = Object.values(summary)
      .map(s => ({ ...s, avgInvoice: s.invoiceCount > 0 ? s.totalSpent / s.invoiceCount : 0 }))
      .sort((a, b) => b.totalSpent - a.totalSpent);

    const totalSpent = list.reduce((s, x) => s + x.totalSpent, 0);
    const totalInvoices = list.reduce((s, x) => s + x.invoiceCount, 0);
    const totalOutstanding = list.reduce((s, x) => s + x.outstanding, 0);

    return { list, totalSpent, totalInvoices, totalOutstanding };
  }, [purchases, suppliers, period]);

  const handleExport = () => {
    exportToCSV(reportData.list, 'supplier_purchase_summary', [
      { key: 'name', header: 'Supplier' },
      { key: 'invoiceCount', header: 'Invoices' },
      { key: 'totalSpent', header: 'Total Spent' },
      { key: 'avgInvoice', header: 'Avg Invoice' },
      { key: 'outstanding', header: 'Outstanding' },
    ]);
  };

  const handlePDFExport = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Title
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Supplier Purchase Summary', pageWidth / 2, 20, { align: 'center' });

    // Period
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const periodLabel = period === 'all' ? 'All Time' : `Last ${period} Days`;
    doc.text(`Period: ${periodLabel}  |  Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, 28, { align: 'center' });

    // Summary cards
    let y = 36;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total Spent: ${fmtCurrency(reportData.totalSpent)}`, 14, y);
    doc.text(`Total Invoices: ${reportData.totalInvoices}`, pageWidth / 2, y);
    y += 7;
    doc.text(`Suppliers: ${reportData.list.length}`, 14, y);
    doc.text(`Outstanding: ${fmtCurrency(reportData.totalOutstanding)}`, pageWidth / 2, y);
    y += 10;

    // Table
    autoTable(doc, {
      startY: y,
      head: [['#', 'Supplier', 'Invoices', 'Total Spent', 'Avg Invoice', 'Outstanding', 'Last Purchase']],
      body: reportData.list.map((s, i) => [
        i + 1,
        s.name,
        s.invoiceCount,
        fmtCurrency(s.totalSpent),
        fmtCurrency(s.avgInvoice),
        s.outstanding > 0 ? fmtCurrency(s.outstanding) : 'Clear',
        s.lastPurchase ? new Date(s.lastPurchase).toLocaleDateString() : '—',
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [59, 130, 246] },
    });

    doc.save(`supplier_purchase_summary_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
    );
  }

  const chartData = reportData.list.slice(0, 8);
  const pieData = reportData.list.slice(0, 6).map(s => ({ name: s.name, value: s.totalSpent }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-xl font-bold">Supplier Purchase Summary</h2>
        <div className="flex gap-2 flex-wrap">
          {([['all', 'All Time'], ['30', '30 Days'], ['90', '90 Days'], ['365', '1 Year']] as const).map(([val, label]) => (
            <Button key={val} size="sm" variant={period === val ? 'default' : 'outline'} onClick={() => setPeriod(val)}>
              {label}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4 mr-1" /> CSV
          </Button>
          <Button size="sm" variant="outline" onClick={handlePDFExport}>
            <FileText className="w-4 h-4 mr-1" /> PDF
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-sm text-muted-foreground">Total Spent</p>
          <p className="text-2xl font-bold">₹{reportData.totalSpent.toLocaleString()}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-sm text-muted-foreground">Total Invoices</p>
          <p className="text-2xl font-bold">{reportData.totalInvoices}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-sm text-muted-foreground">Suppliers</p>
          <p className="text-2xl font-bold">{reportData.list.length}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-sm text-muted-foreground">Outstanding</p>
          <p className="text-2xl font-bold text-destructive">₹{reportData.totalOutstanding.toLocaleString()}</p>
        </div>
      </div>

      {/* Charts */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Spend by Supplier</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => [`₹${v.toLocaleString()}`, 'Spent']} />
                  <Bar dataKey="totalSpent" fill="hsl(221, 83%, 53%)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Spend Distribution</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`₹${v.toLocaleString()}`, 'Spent']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {reportData.list.length > 0 ? (
        <div className="bg-card rounded-xl border border-border/50 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">Invoices</TableHead>
                <TableHead className="text-right">Total Spent</TableHead>
                <TableHead className="text-right">Avg Invoice</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Last Purchase</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportData.list.map((s, i) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{i + 1}</TableCell>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-right">{s.invoiceCount}</TableCell>
                  <TableCell className="text-right font-semibold">₹{s.totalSpent.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{s.avgInvoice.toFixed(0)}</TableCell>
                  <TableCell className="text-right">
                    {s.outstanding > 0 ? (
                      <Badge variant="destructive">₹{s.outstanding.toLocaleString()}</Badge>
                    ) : (
                      <Badge variant="secondary">Clear</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {s.lastPurchase ? new Date(s.lastPurchase).toLocaleDateString() : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="bg-card rounded-xl p-12 border border-border/50 text-center text-muted-foreground">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p>No purchase data found for the selected period</p>
        </div>
      )}
    </div>
  );
};

export default SupplierPurchaseReport;
