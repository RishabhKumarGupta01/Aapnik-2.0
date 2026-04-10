import React, { useMemo } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useSales, useCustomers } from '@/hooks/useShopData';
import { format } from 'date-fns';
import { ArrowLeft, IndianRupee, ShoppingCart, Users } from 'lucide-react';

interface StateDrilldownSheetProps {
  stateName: string | null;
  open: boolean;
  onClose: () => void;
}

const StateDrilldownSheet: React.FC<StateDrilldownSheetProps> = ({ stateName, open, onClose }) => {
  const { data: sales = [] } = useSales();
  const { data: customers = [] } = useCustomers();

  const drilldownData = useMemo(() => {
    if (!stateName) return { sales: [], topProducts: [], customers: [], totalAmount: 0, totalOrders: 0 };

    // Get customer IDs for this state
    const stateCustomerIds = new Set<string>();
    const customerMap: Record<string, string> = {};
    customers.forEach(c => {
      if ((c as any).state === stateName) {
        stateCustomerIds.add(c.id);
        customerMap[c.id] = c.name;
      }
    });

    // Filter sales for this state
    const stateSales = (sales as any[]).filter(s => s.customer_id && stateCustomerIds.has(s.customer_id));
    const totalAmount = stateSales.reduce((sum, s) => sum + Number(s.total_amount), 0);

    // Top products from sale_items
    const productMap: Record<string, { name: string; qty: number; revenue: number }> = {};
    stateSales.forEach(sale => {
      (sale.sale_items || []).forEach((item: any) => {
        if (!productMap[item.product_id]) {
          productMap[item.product_id] = { name: item.product_name, qty: 0, revenue: 0 };
        }
        productMap[item.product_id].qty += item.quantity || 1;
        productMap[item.product_id].revenue += Number(item.total);
      });
    });
    const topProducts = Object.values(productMap).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

    // Customer breakdown
    const custBreakdown: Record<string, { name: string; amount: number; orders: number }> = {};
    stateSales.forEach(sale => {
      const cid = sale.customer_id;
      const cname = customerMap[cid] || 'Unknown';
      if (!custBreakdown[cid]) custBreakdown[cid] = { name: cname, amount: 0, orders: 0 };
      custBreakdown[cid].amount += Number(sale.total_amount);
      custBreakdown[cid].orders += 1;
    });
    const customerBreakdown = Object.values(custBreakdown).sort((a, b) => b.amount - a.amount);

    return {
      sales: stateSales.slice(0, 20),
      topProducts,
      customers: customerBreakdown,
      totalAmount,
      totalOrders: stateSales.length,
    };
  }, [stateName, sales, customers]);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <button onClick={onClose} className="p-1 rounded-md hover:bg-muted">
              <ArrowLeft className="w-4 h-4" />
            </button>
            {stateName}
          </SheetTitle>
          <SheetDescription>Sales breakdown for {stateName}</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <IndianRupee className="w-4 h-4 mx-auto mb-1 text-primary" />
              <p className="text-lg font-bold">₹{drilldownData.totalAmount.toLocaleString('en-IN')}</p>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <ShoppingCart className="w-4 h-4 mx-auto mb-1 text-primary" />
              <p className="text-lg font-bold">{drilldownData.totalOrders}</p>
              <p className="text-xs text-muted-foreground">Orders</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <Users className="w-4 h-4 mx-auto mb-1 text-primary" />
              <p className="text-lg font-bold">{drilldownData.customers.length}</p>
              <p className="text-xs text-muted-foreground">Customers</p>
            </div>
          </div>

          {/* Top Products */}
          {drilldownData.topProducts.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Top Products</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drilldownData.topProducts.map((p, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-right">{p.qty}</TableCell>
                      <TableCell className="text-right">₹{p.revenue.toLocaleString('en-IN')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Customer Breakdown */}
          {drilldownData.customers.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Customers</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drilldownData.customers.map((c, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="text-right">{c.orders}</TableCell>
                      <TableCell className="text-right">₹{c.amount.toLocaleString('en-IN')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Recent Sales */}
          {drilldownData.sales.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Recent Sales</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drilldownData.sales.map((sale: any) => (
                    <TableRow key={sale.id}>
                      <TableCell className="text-xs">{format(new Date(sale.created_at), 'dd MMM yyyy')}</TableCell>
                      <TableCell className="text-xs">{sale.invoice_number || '-'}</TableCell>
                      <TableCell className="text-right font-medium">₹{Number(sale.total_amount).toLocaleString('en-IN')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {drilldownData.totalOrders === 0 && (
            <p className="text-center text-sm text-muted-foreground py-8">No sales data for {stateName}.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default StateDrilldownSheet;
