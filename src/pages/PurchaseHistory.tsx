import React, { useState, useMemo } from 'react';
import { useBusinessType } from '@/hooks/useBusinessType';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Download, 
  Calendar,
  Eye,
  FileText,
  ChevronDown,
  ShoppingCart,
  Pencil,
  Trash2,
  RotateCcw
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePurchases } from '@/hooks/useShopData';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format, startOfMonth, endOfMonth, subDays, isWithinInterval } from 'date-fns';
import { generateInvoicePDF } from '@/lib/invoice-utils';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';
import PurchaseReturnModal from '@/components/modals/PurchaseReturnModal';

interface PurchaseItem {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  discount: number | null;
  total: number;
}

interface Purchase {
  id: string;
  invoice_number: string | null;
  created_at: string;
  supplier_id: string | null;
  subtotal: number;
  discount_amount: number | null;
  tax_amount: number | null;
  total_amount: number;
  payment_method: string | null;
  payment_status: string | null;
  notes: string | null;
  suppliers: {
    id: string;
    name: string;
    phone: string | null;
  } | null;
  purchase_items: PurchaseItem[];
}

const PurchaseHistory: React.FC = () => {
  const navigate = useNavigate();
  const { userRoles, currentShopId } = useAuth();
  const { data: purchases = [], isLoading } = usePurchases();
  const queryClient = useQueryClient();
  const { showB2BFeatures } = useBusinessType();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Purchase | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnPurchase, setReturnPurchase] = useState<Purchase | null>(null);

  const currentShop = userRoles.find(r => r.shop_id === currentShopId)?.shop;

  const setQuickDateFilter = (filter: string) => {
    const today = new Date();
    switch (filter) {
      case 'today':
        setDateRange({ from: today, to: today });
        break;
      case 'week':
        setDateRange({ from: subDays(today, 7), to: today });
        break;
      case 'month':
        setDateRange({ from: startOfMonth(today), to: endOfMonth(today) });
        break;
      case 'all':
        setDateRange({ from: undefined, to: undefined });
        break;
    }
  };

  const filteredPurchases = useMemo(() => {
    return (purchases as Purchase[]).filter(purchase => {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        purchase.invoice_number?.toLowerCase().includes(searchLower) ||
        purchase.suppliers?.name?.toLowerCase().includes(searchLower) ||
        purchase.suppliers?.phone?.includes(searchTerm);
      
      if (!matchesSearch) return false;
      if (paymentFilter !== 'all' && purchase.payment_method !== paymentFilter) return false;
      if (statusFilter !== 'all' && purchase.payment_status !== statusFilter) return false;
      
      if (dateRange.from && dateRange.to) {
        const purchaseDate = new Date(purchase.created_at);
        if (!isWithinInterval(purchaseDate, { start: dateRange.from, end: dateRange.to })) return false;
      }
      
      return true;
    });
  }, [purchases, searchTerm, paymentFilter, statusFilter, dateRange]);

  const stats = useMemo(() => {
    const totalSpent = filteredPurchases.reduce((sum, p) => sum + Number(p.total_amount), 0);
    const totalTransactions = filteredPurchases.length;
    const avgOrderValue = totalTransactions > 0 ? totalSpent / totalTransactions : 0;
    const pendingCount = filteredPurchases.filter(p => p.payment_status === 'pending').length;
    
    return { totalSpent, totalTransactions, avgOrderValue, pendingCount };
  }, [filteredPurchases]);

  const handleViewDetails = (purchase: Purchase) => {
    setSelectedPurchase(purchase);
    setShowDetails(true);
  };

  const handleReturn = (purchase: Purchase) => {
    setReturnPurchase(purchase);
    setShowReturnModal(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      // Restore stock for deleted purchase items
      for (const item of deleteTarget.purchase_items) {
        const { data: product } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock: Math.max(0, product.stock - item.quantity) }).eq('id', item.product_id);
        }
      }
      await supabase.from('purchase_items').delete().eq('purchase_id', deleteTarget.id);
      const { error } = await supabase.from('purchases').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Purchase invoice deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete purchase');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDownloadPDF = (purchase: Purchase) => {
    generateInvoicePDF({
      invoiceNumber: purchase.invoice_number || `PUR-${purchase.id.slice(0, 8)}`,
      date: format(new Date(purchase.created_at), 'dd/MM/yyyy'),
      shopName: currentShop?.name || 'Shop',
      shopAddress: currentShop?.address || undefined,
      shopPhone: currentShop?.phone || undefined,
      shopGst: currentShop?.gst_number || undefined,
      customerName: purchase.suppliers?.name,
      customerPhone: purchase.suppliers?.phone || undefined,
      items: purchase.purchase_items.map(item => ({
        name: item.product_name,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        discount: item.discount ? Number(item.discount) : undefined,
        total: Number(item.total),
      })),
      subtotal: Number(purchase.subtotal),
      discountAmount: purchase.discount_amount ? Number(purchase.discount_amount) : undefined,
      taxAmount: purchase.tax_amount ? Number(purchase.tax_amount) : undefined,
      totalAmount: Number(purchase.total_amount),
      paymentMethod: purchase.payment_method || 'Cash',
      paymentStatus: purchase.payment_status || 'Pending',
      notes: purchase.notes || undefined,
    });
    toast.success('Purchase invoice downloaded');
  };

  const handleExportAll = () => {
    if (filteredPurchases.length === 0) {
      toast.error('No purchases to export');
      return;
    }

    const exportData = filteredPurchases.map(purchase => ({
      invoice_number: purchase.invoice_number || '',
      date: format(new Date(purchase.created_at), 'dd/MM/yyyy HH:mm'),
      supplier: purchase.suppliers?.name || 'Unknown',
      items_count: purchase.purchase_items.length,
      subtotal: purchase.subtotal,
      discount: purchase.discount_amount || 0,
      ...(showB2BFeatures ? { tax: purchase.tax_amount || 0 } : {}),
      total: purchase.total_amount,
      payment_method: purchase.payment_method || '',
      status: purchase.payment_status || '',
    }));

    exportToCSV(exportData, 'purchase_history', [
      { key: 'invoice_number', header: 'Invoice' },
      { key: 'date', header: 'Date' },
      { key: 'supplier', header: 'Supplier' },
      { key: 'items_count', header: 'Items' },
      { key: 'subtotal', header: 'Subtotal' },
      { key: 'discount', header: 'Discount' },
      ...(showB2BFeatures ? [{ key: 'tax' as const, header: 'Tax' }] : []),
      { key: 'total', header: 'Total' },
      { key: 'payment_method', header: 'Payment Method' },
      { key: 'status', header: 'Status' },
    ]);
    toast.success('Purchases exported successfully');
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case 'paid':
        return 'bg-emerald-500/10 text-emerald-600';
      case 'pending':
        return 'bg-amber-500/10 text-amber-600';
      case 'cancelled':
        return 'bg-destructive/10 text-destructive';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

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
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Purchase History</h1>
          <p className="text-muted-foreground">View and manage all your purchase transactions</p>
        </div>
        <Button variant="outline" onClick={handleExportAll}>
          <Download className="w-4 h-4 mr-2" />
          Export All
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">₹{stats.totalSpent.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total Spent</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{stats.totalTransactions}</p>
          <p className="text-sm text-muted-foreground">Transactions</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">₹{stats.avgOrderValue.toFixed(0)}</p>
          <p className="text-sm text-muted-foreground">Avg Order Value</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-amber-600">{stats.pendingCount}</p>
          <p className="text-sm text-muted-foreground">Pending Payments</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by invoice, supplier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('today')}>Today</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('week')}>Last 7 Days</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('month')}>This Month</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('all')}>All Time</Button>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <Calendar className="w-4 h-4 mr-2" />
                {dateRange.from && dateRange.to 
                  ? `${format(dateRange.from, 'dd MMM')} - ${format(dateRange.to, 'dd MMM')}`
                  : 'Custom Range'
                }
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarComponent
                mode="range"
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={(range) => setDateRange({ from: range?.from, to: range?.to })}
                numberOfMonths={1}
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={paymentFilter} onValueChange={setPaymentFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Payment" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="upi">UPI</SelectItem>
              <SelectItem value="credit">Credit</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Empty State */}
      {purchases.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <ShoppingCart className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No purchases yet</h3>
          <p className="text-muted-foreground">Start recording purchases in the Purchase Invoice page</p>
        </div>
      )}

      {/* Purchases - Mobile Cards */}
      {purchases.length > 0 && (
        <div className="md:hidden space-y-3">
          {filteredPurchases.map((purchase) => (
            <div key={purchase.id} className="bg-card rounded-xl border border-border/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{purchase.invoice_number || `#${purchase.id.slice(0, 8)}`}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(purchase.created_at), 'dd MMM yyyy, hh:mm a')}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                      <ChevronDown className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleViewDetails(purchase)}>
                      <Eye className="w-4 h-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate(`/create-purchase?edit=${purchase.id}`)}>
                      <Pencil className="w-4 h-4 mr-2" />
                      Edit Invoice
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDownloadPDF(purchase)}>
                      <FileText className="w-4 h-4 mr-2" />
                      Download PDF
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteTarget(purchase)}>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleReturn(purchase)}>
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Return / Debit Note
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <p className="text-sm text-muted-foreground truncate">{purchase.suppliers?.name || 'Unknown Supplier'}</p>
                <span className="text-xs text-muted-foreground">• {purchase.purchase_items.length} items</span>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                <div className="flex gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary capitalize">
                    {purchase.payment_method || 'cash'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusBadge(purchase.payment_status)}`}>
                    {purchase.payment_status || 'pending'}
                  </span>
                </div>
                <p className="font-semibold">₹{Number(purchase.total_amount).toLocaleString()}</p>
              </div>
            </div>
          ))}
          {filteredPurchases.length === 0 && (
            <div className="p-8 text-center text-muted-foreground bg-card rounded-xl border border-border/50">
              No purchases match your filters
            </div>
          )}
        </div>
      )}

      {/* Purchases - Desktop Table */}
      {purchases.length > 0 && (
        <div className="hidden md:block bg-card rounded-xl border border-border/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left p-4 font-medium text-muted-foreground">Invoice</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Supplier</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Items</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Total</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Payment</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPurchases.map((purchase) => (
                  <tr key={purchase.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="p-4">
                      <span className="font-medium">{purchase.invoice_number || `#${purchase.id.slice(0, 8)}`}</span>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {format(new Date(purchase.created_at), 'dd MMM yyyy')}
                      <br />
                      <span className="text-xs">{format(new Date(purchase.created_at), 'hh:mm a')}</span>
                    </td>
                    <td className="p-4">
                      <div>
                        <p className="font-medium">{purchase.suppliers?.name || 'Unknown Supplier'}</p>
                        {purchase.suppliers?.phone && (
                          <p className="text-xs text-muted-foreground">{purchase.suppliers.phone}</p>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-center">{purchase.purchase_items.length}</td>
                    <td className="p-4 text-right font-semibold">
                      ₹{Number(purchase.total_amount).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary capitalize">
                          {purchase.payment_method || 'cash'}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusBadge(purchase.payment_status)}`}>
                          {purchase.payment_status || 'pending'}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              Actions
                              <ChevronDown className="w-4 h-4 ml-1" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewDetails(purchase)}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/create-purchase?edit=${purchase.id}`)}>
                              <Pencil className="w-4 h-4 mr-2" />
                              Edit Invoice
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadPDF(purchase)}>
                              <FileText className="w-4 h-4 mr-2" />
                              Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteTarget(purchase)}>
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleReturn(purchase)}>
                              <RotateCcw className="w-4 h-4 mr-2" />
                              Return / Debit Note
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {filteredPurchases.length === 0 && purchases.length > 0 && (
            <div className="p-8 text-center text-muted-foreground">
              No purchases match your filters
            </div>
          )}
        </div>
      )}

      {/* Purchase Details Modal */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Purchase Details</DialogTitle>
          </DialogHeader>
          
          {selectedPurchase && (
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-lg">
                    {selectedPurchase.invoice_number || `#${selectedPurchase.id.slice(0, 8)}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(selectedPurchase.created_at), 'dd MMM yyyy, hh:mm a')}
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusBadge(selectedPurchase.payment_status)}`}>
                  {selectedPurchase.payment_status || 'pending'}
                </span>
              </div>

              {selectedPurchase.suppliers && (
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-sm text-muted-foreground mb-1">Supplier</p>
                  <p className="font-medium">{selectedPurchase.suppliers.name}</p>
                  {selectedPurchase.suppliers.phone && (
                    <p className="text-sm text-muted-foreground">{selectedPurchase.suppliers.phone}</p>
                  )}
                </div>
              )}

              <div>
                <p className="text-sm font-medium mb-2">Items</p>
                <div className="border rounded-lg divide-y">
                  {selectedPurchase.purchase_items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center p-3">
                      <div>
                        <p className="font-medium">{item.product_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {item.quantity} × ₹{Number(item.unit_price).toLocaleString()}
                        </p>
                      </div>
                      <p className="font-medium">₹{Number(item.total).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>₹{Number(selectedPurchase.subtotal).toLocaleString()}</span>
                </div>
                {selectedPurchase.discount_amount && Number(selectedPurchase.discount_amount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Discount</span>
                    <span className="text-emerald-600">-₹{Number(selectedPurchase.discount_amount).toLocaleString()}</span>
                  </div>
                )}
                {showB2BFeatures && selectedPurchase.tax_amount && Number(selectedPurchase.tax_amount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax (GST)</span>
                    <span>₹{Number(selectedPurchase.tax_amount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                  <span>Total</span>
                  <span>₹{Number(selectedPurchase.total_amount).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex gap-4 text-sm">
                <div className="flex-1 bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground mb-1">Payment Method</p>
                  <p className="font-medium capitalize">{selectedPurchase.payment_method || 'Cash'}</p>
                </div>
                <div className="flex-1 bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground mb-1">Status</p>
                  <p className="font-medium capitalize">{selectedPurchase.payment_status || 'Pending'}</p>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <Button className="flex-1" onClick={() => handleDownloadPDF(selectedPurchase)}>
                  <FileText className="w-4 h-4 mr-2" />
                  Download PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete Purchase Invoice</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete invoice{' '}
              <span className="font-semibold">{deleteTarget?.invoice_number || `#${deleteTarget?.id.slice(0, 8)}`}</span>?
              This will restore the purchased stock quantities. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Purchase Return Modal */}
      <PurchaseReturnModal
        open={showReturnModal}
        onOpenChange={setShowReturnModal}
        purchase={returnPurchase}
      />
    </div>
  );
};

export default PurchaseHistory;
