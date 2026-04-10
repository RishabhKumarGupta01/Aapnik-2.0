import React, { useState, useMemo } from 'react';
import { RotateCcw, Search, Download, ChevronDown } from 'lucide-react';
import { useSalesReturns, usePurchaseReturns } from '@/hooks/useShopData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';

const ReturnsHistory: React.FC = () => {
  const { data: salesReturns = [], isLoading: srLoading } = useSalesReturns();
  const { data: purchaseReturns = [], isLoading: prLoading } = usePurchaseReturns();
  const [searchTerm, setSearchTerm] = useState('');
  const isLoading = srLoading || prLoading;

  const filteredSR = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return (salesReturns as any[]).filter(r =>
      r.credit_note_number?.toLowerCase().includes(q) ||
      r.customers?.name?.toLowerCase().includes(q) ||
      r.reason?.toLowerCase().includes(q)
    );
  }, [salesReturns, searchTerm]);

  const filteredPR = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return (purchaseReturns as any[]).filter(r =>
      r.debit_note_number?.toLowerCase().includes(q) ||
      r.suppliers?.name?.toLowerCase().includes(q) ||
      r.reason?.toLowerCase().includes(q)
    );
  }, [purchaseReturns, searchTerm]);

  const srTotal = filteredSR.reduce((s, r) => s + Number(r.total_amount), 0);
  const prTotal = filteredPR.reduce((s, r) => s + Number(r.total_amount), 0);

  const handleExport = (type: 'sales' | 'purchase') => {
    const data = type === 'sales' ? filteredSR : filteredPR;
    if (data.length === 0) { toast.error('Nothing to export'); return; }
    const rows = data.map((r: any) => ({
      note_number: type === 'sales' ? r.credit_note_number : r.debit_note_number,
      date: format(new Date(r.created_at), 'dd/MM/yyyy'),
      party: type === 'sales' ? (r.customers?.name || 'Walk-in') : (r.suppliers?.name || 'Unknown'),
      items: (type === 'sales' ? r.sales_return_items : r.purchase_return_items)?.length || 0,
      total: r.total_amount,
      refund_method: r.refund_method,
      reason: r.reason || '',
    }));
    exportToCSV(rows, `${type}_returns`, [
      { key: 'note_number', header: type === 'sales' ? 'Credit Note' : 'Debit Note' },
      { key: 'date', header: 'Date' },
      { key: 'party', header: type === 'sales' ? 'Customer' : 'Supplier' },
      { key: 'items', header: 'Items' },
      { key: 'total', header: 'Total' },
      { key: 'refund_method', header: 'Refund Method' },
      { key: 'reason', header: 'Reason' },
    ]);
    toast.success('Exported successfully');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    );
  }

  const getMethodBadge = (method: string) => {
    switch (method) {
      case 'credit': return 'bg-primary/10 text-primary';
      case 'cash': return 'bg-emerald-500/10 text-emerald-600';
      case 'upi': return 'bg-violet-500/10 text-violet-600';
      case 'card': return 'bg-amber-500/10 text-amber-600';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const renderReturnCard = (r: any, type: 'sales' | 'purchase') => {
    const noteNum = type === 'sales' ? r.credit_note_number : r.debit_note_number;
    const party = type === 'sales' ? r.customers?.name : r.suppliers?.name;
    const items = type === 'sales' ? r.sales_return_items : r.purchase_return_items;

    return (
      <div key={r.id} className="bg-card rounded-xl border border-border/50 p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-semibold">{noteNum || `#${r.id.slice(0, 8)}`}</p>
            <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), 'dd MMM yyyy, hh:mm a')}</p>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getMethodBadge(r.refund_method)}`}>
            {r.refund_method}
          </span>
        </div>
        {party && <p className="text-sm text-muted-foreground">{party}</p>}
        {r.reason && <p className="text-xs text-muted-foreground italic">"{r.reason}"</p>}
        <div className="border-t border-border/50 pt-2 space-y-1">
          {items?.map((item: any) => (
            <div key={item.id} className="flex justify-between text-sm">
              <span className="truncate mr-2">{item.product_name} × {item.quantity}</span>
              <span className="font-medium shrink-0">₹{Number(item.total).toLocaleString()}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center pt-2 border-t border-border/50">
          <span className="text-sm text-muted-foreground">{items?.length || 0} items returned</span>
          <span className="font-semibold text-destructive">₹{Number(r.total_amount).toLocaleString()}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <RotateCcw className="w-7 h-7 text-primary" />
            Returns History
          </h1>
          <p className="text-muted-foreground">View all sales returns (credit notes) and purchase returns (debit notes)</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{salesReturns.length}</p>
          <p className="text-sm text-muted-foreground">Sales Returns</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-destructive">₹{srTotal.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Credit Notes Total</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{purchaseReturns.length}</p>
          <p className="text-sm text-muted-foreground">Purchase Returns</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-destructive">₹{prTotal.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Debit Notes Total</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search by note number, customer, supplier, reason..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <Tabs defaultValue="sales" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="sales">Sales Returns ({filteredSR.length})</TabsTrigger>
            <TabsTrigger value="purchase">Purchase Returns ({filteredPR.length})</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="sales" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => handleExport('sales')}>
              <Download className="w-4 h-4 mr-2" />Export
            </Button>
          </div>
          {filteredSR.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border/50">
              <RotateCcw className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No sales returns yet</h3>
              <p className="text-muted-foreground">Process a return from the Sales History page</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSR.map((r: any) => renderReturnCard(r, 'sales'))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="purchase" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => handleExport('purchase')}>
              <Download className="w-4 h-4 mr-2" />Export
            </Button>
          </div>
          {filteredPR.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border/50">
              <RotateCcw className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No purchase returns yet</h3>
              <p className="text-muted-foreground">Process a return from the Purchase History page</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPR.map((r: any) => renderReturnCard(r, 'purchase'))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ReturnsHistory;
