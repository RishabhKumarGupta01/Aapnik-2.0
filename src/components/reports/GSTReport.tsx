import React, { useMemo, useState } from 'react';
import { FileText, Download, MapPin, IndianRupee, ArrowRightLeft, FileSpreadsheet } from 'lucide-react';
import { useSales, useCustomers, useProducts } from '@/hooks/useShopData';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { exportToCSV } from '@/lib/csv-utils';
import { exportGSTR1, exportGSTR1Sections } from '@/lib/gstr1-export';
import { INDIAN_STATES } from '@/lib/indian-states';
import { toast } from 'sonner';

const GSTReport: React.FC = () => {
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const { data: customers = [], isLoading: customersLoading } = useCustomers();
  const { data: products = [], isLoading: productsLoading } = useProducts();
  const { userRoles, currentShopId } = useAuth();
  const [period, setPeriod] = useState('all');

  const isLoading = salesLoading || customersLoading || productsLoading;

  // Get shop state from auth context
  const currentShop = userRoles.find(r => r.shop_id === currentShopId)?.shop;
  const shopState = (currentShop as any)?.state as string | null;

  const reportData = useMemo(() => {
    // Build customer state map
    const customerStateMap: Record<string, string> = {};
    customers.forEach((c) => {
      if (c.state) customerStateMap[c.id] = c.state;
    });

    // Filter sales by period
    const now = new Date();
    const filteredSales = sales.filter((sale) => {
      if (period === 'all') return true;
      const saleDate = new Date(sale.created_at);
      if (period === 'this-month') {
        return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
      }
      if (period === 'last-month') {
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return saleDate.getMonth() === lastMonth.getMonth() && saleDate.getFullYear() === lastMonth.getFullYear();
      }
      if (period === 'this-quarter') {
        const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
        return saleDate >= quarterStart;
      }
      if (period === 'this-year') {
        return saleDate.getFullYear() === now.getFullYear();
      }
      return true;
    });

    // Aggregate by state
    const stateData: Record<string, { taxable: number; cgst: number; sgst: number; igst: number; totalTax: number; salesCount: number }> = {};

    filteredSales.forEach((sale) => {
      const state = sale.customer_id ? customerStateMap[sale.customer_id] : undefined;
      const stateName = state || 'Unknown';
      
      if (!stateData[stateName]) {
        stateData[stateName] = { taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0, salesCount: 0 };
      }

      const taxAmount = Number(sale.tax_amount || 0);
      const subtotal = Number(sale.subtotal || 0);

      stateData[stateName].taxable += subtotal;
      stateData[stateName].salesCount += 1;

      // Determine intra-state vs inter-state
      // If shop state is set and customer state is set and they differ → IGST
      // Otherwise → CGST + SGST (split equally)
      const isInterState = shopState && state && state !== shopState;

      if (isInterState) {
        stateData[stateName].igst += taxAmount;
      } else {
        stateData[stateName].cgst += taxAmount / 2;
        stateData[stateName].sgst += taxAmount / 2;
      }
      stateData[stateName].totalTax += taxAmount;
    });

    const stateRows = Object.entries(stateData)
      .map(([state, data]) => ({ state, ...data }))
      .sort((a, b) => b.totalTax - a.totalTax);

    const totals = stateRows.reduce(
      (acc, row) => ({
        taxable: acc.taxable + row.taxable,
        cgst: acc.cgst + row.cgst,
        sgst: acc.sgst + row.sgst,
        igst: acc.igst + row.igst,
        totalTax: acc.totalTax + row.totalTax,
        salesCount: acc.salesCount + row.salesCount,
      }),
      { taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0, salesCount: 0 }
    );

    // Chart data (top 10 states)
    const chartData = stateRows
      .filter((r) => r.state !== 'Unknown')
      .slice(0, 10)
      .map((r) => ({
        state: r.state.length > 12 ? r.state.slice(0, 12) + '…' : r.state,
        CGST: Math.round(r.cgst),
        SGST: Math.round(r.sgst),
        IGST: Math.round(r.igst),
      }));

    return { stateRows, totals, chartData };
  }, [sales, customers, period, shopState]);

  const handleExport = () => {
    exportToCSV(
      reportData.stateRows.map((r) => ({
        state: r.state,
        sales_count: r.salesCount,
        taxable_amount: r.taxable.toFixed(2),
        cgst: r.cgst.toFixed(2),
        sgst: r.sgst.toFixed(2),
        igst: r.igst.toFixed(2),
        total_tax: r.totalTax.toFixed(2),
      })),
      'gst_report_by_state',
      [
        { key: 'state', header: 'State' },
        { key: 'sales_count', header: 'No. of Sales' },
        { key: 'taxable_amount', header: 'Taxable Amount (₹)' },
        { key: 'cgst', header: 'CGST (₹)' },
        { key: 'sgst', header: 'SGST (₹)' },
        { key: 'igst', header: 'IGST (₹)' },
        { key: 'total_tax', header: 'Total Tax (₹)' },
      ]
    );
  };

  const periodLabel = period === 'all' ? 'All Time' : period === 'this-month' ? 'This Month' : period === 'last-month' ? 'Last Month' : period === 'this-quarter' ? 'This Quarter' : 'This Year';

  const handleGSTR1Export = (type: 'combined' | 'sections') => {
    const filteredSales = sales.filter((sale) => {
      if (period === 'all') return true;
      const now = new Date();
      const saleDate = new Date(sale.created_at);
      if (period === 'this-month') return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
      if (period === 'last-month') {
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return saleDate.getMonth() === lm.getMonth() && saleDate.getFullYear() === lm.getFullYear();
      }
      if (period === 'this-quarter') return saleDate >= new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
      if (period === 'this-year') return saleDate.getFullYear() === now.getFullYear();
      return true;
    });

    const options = {
      sales: filteredSales as any,
      customers: customers as any,
      products: products as any,
      shopState,
      shopGst: (currentShop as any)?.gst_number || null,
      shopName: currentShop?.name || null,
      period: periodLabel,
    };

    if (type === 'combined') {
      exportGSTR1(options);
      toast.success('GSTR-1 report exported');
    } else {
      exportGSTR1Sections(options);
      toast.success('GSTR-1 sections exported (5 files)');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[300px] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            GST Report by State
          </h3>
          <p className="text-sm text-muted-foreground">
            Tax collected breakdown by customer state for GST compliance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="this-month">This Month</SelectItem>
              <SelectItem value="last-month">Last Month</SelectItem>
              <SelectItem value="this-quarter">This Quarter</SelectItem>
              <SelectItem value="this-year">This Year</SelectItem>
            </SelectContent>
          </Select>
          {reportData.stateRows.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExport}>
                  <FileText className="w-4 h-4 mr-2" />
                  State Summary (CSV)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleGSTR1Export('combined')}>
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  GSTR-1 Combined
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleGSTR1Export('sections')}>
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  GSTR-1 Separate Sections
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Shop State Info */}
      {!shopState && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-center gap-3">
          <ArrowRightLeft className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium">Shop state not set</p>
            <p className="text-xs text-muted-foreground">Set your shop's state in Settings → Store Profile to enable IGST calculation for inter-state sales.</p>
          </div>
        </div>
      )}
      {shopState && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center gap-3">
          <MapPin className="w-5 h-5 text-primary flex-shrink-0" />
          <p className="text-sm"><span className="font-medium">Shop State:</span> {shopState} — Sales to other states are classified as inter-state (IGST)</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-primary" />
            </div>
          </div>
          <p className="text-2xl font-bold">₹{reportData.totals.taxable.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Taxable Amount</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-600">₹{reportData.totals.cgst.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total CGST</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-blue-600">₹{reportData.totals.sgst.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total SGST</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4 text-orange-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-orange-600">₹{reportData.totals.igst.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total IGST</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <MapPin className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-bold">
            {reportData.stateRows.filter((r) => r.state !== 'Unknown').length}
          </p>
          <p className="text-sm text-muted-foreground">States with Sales</p>
        </div>
      </div>

      {/* Chart */}
      {reportData.chartData.length > 0 && (
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <h4 className="font-semibold mb-4">Tax Collection by State</h4>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData.chartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tickFormatter={(v) => `₹${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="state" width={100} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => `₹${value.toLocaleString()}`} />
                <Bar dataKey="CGST" stackId="tax" fill="hsl(142, 76%, 36%)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="SGST" stackId="tax" fill="hsl(221, 83%, 53%)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="IGST" stackId="tax" fill="hsl(25, 95%, 53%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-3 justify-center text-sm">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'hsl(142, 76%, 36%)' }} />
              <span className="text-muted-foreground">CGST</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'hsl(221, 83%, 53%)' }} />
              <span className="text-muted-foreground">SGST</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'hsl(25, 95%, 53%)' }} />
              <span className="text-muted-foreground">IGST</span>
            </div>
          </div>
        </div>
      )}

      {/* State-wise Table */}
      <div className="bg-card rounded-xl border border-border/50 overflow-hidden">
        <div className="p-4 border-b border-border/50">
          <h4 className="font-semibold">State-wise Tax Breakdown</h4>
        </div>
        {reportData.stateRows.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 flex items-center justify-center">
              <FileText className="w-6 h-6 text-primary" />
            </div>
            <p className="text-muted-foreground">No sales data available</p>
            <p className="text-sm text-muted-foreground mt-1">
              Make some sales to see the GST breakdown
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>State</TableHead>
                <TableHead className="text-right">Sales</TableHead>
                <TableHead className="text-right">Taxable Amount</TableHead>
                <TableHead className="text-right">CGST</TableHead>
                <TableHead className="text-right">SGST</TableHead>
                <TableHead className="text-right">IGST</TableHead>
                <TableHead className="text-right">Total Tax</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportData.stateRows.map((row) => (
                <TableRow key={row.state}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {row.state !== 'Unknown' && <MapPin className="w-3.5 h-3.5 text-muted-foreground" />}
                      {row.state}
                      {row.state === 'Unknown' && (
                        <Badge variant="secondary" className="text-xs">No state set</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{row.salesCount}</TableCell>
                  <TableCell className="text-right">₹{row.taxable.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{row.cgst.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{row.sgst.toLocaleString()}</TableCell>
                  <TableCell className="text-right">₹{row.igst.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-semibold">₹{row.totalTax.toLocaleString()}</TableCell>
                </TableRow>
              ))}
              {/* Totals Row */}
              <TableRow className="bg-muted/50 font-semibold">
                <TableCell>Total</TableCell>
                <TableCell className="text-right">{reportData.totals.salesCount}</TableCell>
                <TableCell className="text-right">₹{reportData.totals.taxable.toLocaleString()}</TableCell>
                <TableCell className="text-right">₹{reportData.totals.cgst.toLocaleString()}</TableCell>
                <TableCell className="text-right">₹{reportData.totals.sgst.toLocaleString()}</TableCell>
                <TableCell className="text-right">₹{reportData.totals.igst.toLocaleString()}</TableCell>
                <TableCell className="text-right">₹{reportData.totals.totalTax.toLocaleString()}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
};

export default GSTReport;
