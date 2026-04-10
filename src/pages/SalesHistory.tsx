import React, { useState, useMemo } from 'react';
import { useBusinessType } from '@/hooks/useBusinessType';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Download, 
  Filter, 
  Calendar,
  Eye,
  FileText,
  MessageCircle,
  ChevronDown,
  Receipt,
  Pencil,
  RotateCcw
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSales } from '@/hooks/useShopData';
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
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format, startOfMonth, endOfMonth, subDays, isWithinInterval } from 'date-fns';
import { generateDetailedInvoicePDF } from '@/lib/detailed-invoice-pdf';
import { shareInvoiceWhatsApp } from '@/lib/invoice-utils';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';
import SalesReturnModal from '@/components/modals/SalesReturnModal';

interface SaleItem {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  discount: number | null;
  tax_amount: number | null;
  total: number;
}

interface Sale {
  id: string;
  invoice_number: string | null;
  invoice_type: string | null;
  invoice_prefix: string | null;
  invoice_postfix: string | null;
  created_at: string;
  customer_id: string | null;
  subtotal: number;
  discount_amount: number | null;
  tax_amount: number | null;
  total_amount: number;
  payment_method: string | null;
  payment_status: string | null;
  notes: string | null;
  challan_no: string | null;
  challan_date: string | null;
  po_no: string | null;
  po_date: string | null;
  lr_no: string | null;
  eway_no: string | null;
  delivery_mode: string | null;
  due_date: string | null;
  bank_name: string | null;
  terms_title: string | null;
  terms_detail: string | null;
  document_notes: string | null;
  ship_to_address: string | null;
  place_of_supply: string | null;
  contact_person: string | null;
  reverse_charge: boolean | null;
  round_off: number | null;
  tcs_amount: number | null;
  customers: {
    id: string;
    name: string;
    phone: string | null;
    address?: string | null;
    gst_number?: string | null;
    state?: string | null;
  } | null;
  sale_items: SaleItem[];
}

const SalesHistory: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { userRoles, currentShopId } = useAuth();
  const { data: sales = [], isLoading } = useSales();
  const { showB2BFeatures } = useBusinessType();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnSale, setReturnSale] = useState<Sale | null>(null);

  const currentShop = userRoles.find(r => r.shop_id === currentShopId)?.shop;

  // Quick date filters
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

  // Filter sales
  const filteredSales = useMemo(() => {
    return (sales as Sale[]).filter(sale => {
      // Search filter
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        sale.invoice_number?.toLowerCase().includes(searchLower) ||
        sale.customers?.name?.toLowerCase().includes(searchLower) ||
        sale.customers?.phone?.includes(searchTerm);
      
      if (!matchesSearch) return false;
      
      // Payment method filter
      if (paymentFilter !== 'all' && sale.payment_method !== paymentFilter) {
        return false;
      }
      
      // Status filter
      if (statusFilter !== 'all' && sale.payment_status !== statusFilter) {
        return false;
      }
      
      // Date range filter
      if (dateRange.from && dateRange.to) {
        const saleDate = new Date(sale.created_at);
        if (!isWithinInterval(saleDate, { start: dateRange.from, end: dateRange.to })) {
          return false;
        }
      }
      
      return true;
    });
  }, [sales, searchTerm, paymentFilter, statusFilter, dateRange]);

  // Calculate summary stats
  const stats = useMemo(() => {
    const totalRevenue = filteredSales.reduce((sum, s) => sum + Number(s.total_amount), 0);
    const totalTransactions = filteredSales.length;
    const avgOrderValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
    const paidCount = filteredSales.filter(s => s.payment_status === 'paid').length;
    
    return {
      totalRevenue,
      totalTransactions,
      avgOrderValue,
      paidCount,
    };
  }, [filteredSales]);

  const handleViewDetails = (sale: Sale) => {
    setSelectedSale(sale);
    setShowDetails(true);
  };

  const handleReturn = (sale: Sale) => {
    setReturnSale(sale);
    setShowReturnModal(true);
  };

  const numberToWords = (num: number): string => {
    if (num === 0) return 'ZERO RUPEES ONLY';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const convert = (n: number): string => {
      if (n < 20) return ones[n];
      if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
      if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convert(n % 100) : '');
      if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '');
      if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '');
      return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '');
    };
    const rupees = Math.floor(num);
    const paise = Math.round((num - rupees) * 100);
    let result = convert(rupees) + ' Rupees';
    if (paise > 0) result += ' and ' + convert(paise) + ' Paise';
    return result.toUpperCase() + ' ONLY';
  };

  const handleDownloadPDF = async (sale: Sale) => {
    const totalTaxable = Number(sale.subtotal);
    const totalTax = Number(sale.tax_amount || 0);
    const grandTotal = Number(sale.total_amount);

    await generateDetailedInvoicePDF({
      shopName: currentShop?.name || 'Shop',
      shopAddress: currentShop?.address || undefined,
      shopPhone: currentShop?.phone || undefined,
      shopGst: currentShop?.gst_number || undefined,
      shopLogo: currentShop?.logo_url || undefined,
      shopState: currentShop?.state || undefined,
      shopEmail: currentShop?.email || undefined,
      shopPan: currentShop?.pan_number || undefined,
      shopUpiId: currentShop?.upi_id || undefined,
      customerName: sale.customers?.name || undefined,
      customerAddress: sale.customers?.address || undefined,
      customerPhone: sale.customers?.phone || undefined,
      customerGstin: sale.customers?.gst_number || undefined,
      contactPerson: sale.contact_person || undefined,
      reverseCharge: sale.reverse_charge || false,
      shipTo: sale.ship_to_address || undefined,
      placeOfSupply: sale.place_of_supply || undefined,
      invoiceType: sale.invoice_type || 'Tax Invoice',
      invoiceNumber: sale.invoice_number || `INV-${sale.id.slice(0, 8)}`,
      invoiceDate: format(new Date(sale.created_at), 'dd/MM/yyyy'),
      challanNo: sale.challan_no || undefined,
      challanDate: sale.challan_date || undefined,
      poNo: sale.po_no || undefined,
      poDate: sale.po_date || undefined,
      lrNo: sale.lr_no || undefined,
      ewayNo: sale.eway_no || undefined,
      deliveryMode: sale.delivery_mode || undefined,
      items: sale.sale_items.map(item => {
        const qty = item.quantity || 1;
        const unitPrice = Number(item.unit_price);
        const discount = Number(item.discount || 0);
        const taxAmt = Number(item.tax_amount || 0);
        const subtotal = unitPrice * qty;
        const taxable = subtotal - discount;
        const taxRate = taxable > 0 ? (taxAmt / taxable) * 100 : 0;
        return {
          name: item.product_name,
          quantity: qty,
          price: unitPrice,
          discount: discount,
          discountType: 'Rs' as const,
          taxRate: Math.round(taxRate * 100) / 100,
          total: Number(item.total),
        };
      }),
      totalTaxable,
      totalTax,
      tcsAmount: Number(sale.tcs_amount || 0),
      extraDiscount: Number(sale.discount_amount || 0),
      roundOff: Number(sale.round_off || 0),
      grandTotal,
      totalInWords: numberToWords(Math.abs(grandTotal)),
      dueDate: sale.due_date || undefined,
      bankName: sale.bank_name || undefined,
      termsTitle: sale.terms_title || undefined,
      termsDetail: sale.terms_detail || undefined,
      paymentType: (sale.payment_method || 'cash').toUpperCase(),
      paymentStatus: sale.payment_status === 'paid' ? 'Paid' : 'Due',
    });
    toast.success('Invoice downloaded');
  };

  const handleShareWhatsApp = (sale: Sale) => {
    shareInvoiceWhatsApp({
      invoiceNumber: sale.invoice_number || `INV-${sale.id.slice(0, 8)}`,
      date: format(new Date(sale.created_at), 'dd/MM/yyyy'),
      shopName: currentShop?.name || 'Shop',
      customerName: sale.customers?.name,
      items: sale.sale_items.map(item => ({
        name: item.product_name,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        total: Number(item.total),
      })),
      subtotal: Number(sale.subtotal),
      discountAmount: sale.discount_amount ? Number(sale.discount_amount) : undefined,
      taxAmount: sale.tax_amount ? Number(sale.tax_amount) : undefined,
      totalAmount: Number(sale.total_amount),
      paymentMethod: sale.payment_method || 'Cash',
      paymentStatus: sale.payment_status || 'Paid',
    }, sale.customers?.phone || undefined);
  };

  const handleExportAll = () => {
    if (filteredSales.length === 0) {
      toast.error('No sales to export');
      return;
    }

    const exportData = filteredSales.map(sale => ({
      invoice_number: sale.invoice_number || '',
      date: format(new Date(sale.created_at), 'dd/MM/yyyy HH:mm'),
      customer: sale.customers?.name || 'Walk-in',
      items_count: sale.sale_items.length,
      subtotal: sale.subtotal,
      discount: sale.discount_amount || 0,
      ...(showB2BFeatures ? { tax: sale.tax_amount || 0 } : {}),
      total: sale.total_amount,
      payment_method: sale.payment_method || '',
      status: sale.payment_status || '',
    }));

    exportToCSV(exportData, 'sales_history', [
      { key: 'invoice_number', header: 'Invoice' },
      { key: 'date', header: 'Date' },
      { key: 'customer', header: 'Customer' },
      { key: 'items_count', header: 'Items' },
      { key: 'subtotal', header: 'Subtotal' },
      { key: 'discount', header: 'Discount' },
      ...(showB2BFeatures ? [{ key: 'tax' as const, header: 'Tax' }] : []),
      { key: 'total', header: 'Total' },
      { key: 'payment_method', header: 'Payment Method' },
      { key: 'status', header: 'Status' },
    ]);
    toast.success('Sales exported successfully');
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
          <h1 className="text-2xl md:text-3xl font-bold">Sales History</h1>
          <p className="text-muted-foreground">View and manage all your sales transactions</p>
        </div>
        <Button variant="outline" onClick={handleExportAll}>
          <Download className="w-4 h-4 mr-2" />
          Export All
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">₹{stats.totalRevenue.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground">Total Revenue</p>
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
          <p className="text-2xl font-bold text-emerald-600">{stats.paidCount}</p>
          <p className="text-sm text-muted-foreground">Paid Orders</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by invoice, customer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Quick Date Filters + Date Picker */}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('today')}>Today</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('week')}>Last 7 Days</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('month')}>This Month</Button>
          <Button variant="outline" size="sm" onClick={() => setQuickDateFilter('all')}>All Time</Button>

          {/* Date Range Picker */}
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

        {/* Payment & Status Filters */}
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
      {sales.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Receipt className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No sales yet</h3>
          <p className="text-muted-foreground">Start making sales in the Billing page</p>
        </div>
      )}

      {/* Sales - Mobile Cards */}
      {sales.length > 0 && (
        <div className="md:hidden space-y-3">
          {filteredSales.map((sale) => (
            <div key={sale.id} className="bg-card rounded-xl border border-border/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{sale.invoice_number || `#${sale.id.slice(0, 8)}`}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(sale.created_at), 'dd MMM yyyy, hh:mm a')}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                      <ChevronDown className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleViewDetails(sale)}>
                      <Eye className="w-4 h-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate(`/create-invoice?edit=${sale.id}`)}>
                      <Pencil className="w-4 h-4 mr-2" />
                      Edit Invoice
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDownloadPDF(sale)}>
                      <FileText className="w-4 h-4 mr-2" />
                      Download PDF
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleShareWhatsApp(sale)}>
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Share on WhatsApp
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleReturn(sale)}>
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Return / Credit Note
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <p className="text-sm text-muted-foreground truncate">{sale.customers?.name || 'Walk-in Customer'}</p>
                <span className="text-xs text-muted-foreground">• {sale.sale_items.length} items</span>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                <div className="flex gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary capitalize">
                    {sale.payment_method || 'cash'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusBadge(sale.payment_status)}`}>
                    {sale.payment_status || 'paid'}
                  </span>
                </div>
                <p className="font-semibold">₹{Number(sale.total_amount).toLocaleString()}</p>
              </div>
            </div>
          ))}
          {filteredSales.length === 0 && (
            <div className="p-8 text-center text-muted-foreground bg-card rounded-xl border border-border/50">
              No sales match your filters
            </div>
          )}
        </div>
      )}

      {/* Sales - Desktop Table */}
      {sales.length > 0 && (
        <div className="hidden md:block bg-card rounded-xl border border-border/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left p-4 font-medium text-muted-foreground">Invoice</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Customer</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Items</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Total</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Payment</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                    <td className="p-4">
                      <span className="font-medium">{sale.invoice_number || `#${sale.id.slice(0, 8)}`}</span>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {format(new Date(sale.created_at), 'dd MMM yyyy')}
                      <br />
                      <span className="text-xs">{format(new Date(sale.created_at), 'hh:mm a')}</span>
                    </td>
                    <td className="p-4">
                      <div>
                        <p className="font-medium">{sale.customers?.name || 'Walk-in Customer'}</p>
                        {sale.customers?.phone && (
                          <p className="text-xs text-muted-foreground">{sale.customers.phone}</p>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-center">{sale.sale_items.length}</td>
                    <td className="p-4 text-right font-semibold">
                      ₹{Number(sale.total_amount).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary capitalize">
                          {sale.payment_method || 'cash'}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusBadge(sale.payment_status)}`}>
                          {sale.payment_status || 'paid'}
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
                            <DropdownMenuItem onClick={() => handleViewDetails(sale)}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/create-invoice?edit=${sale.id}`)}>
                              <Pencil className="w-4 h-4 mr-2" />
                              Edit Invoice
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadPDF(sale)}>
                              <FileText className="w-4 h-4 mr-2" />
                              Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleShareWhatsApp(sale)}>
                              <MessageCircle className="w-4 h-4 mr-2" />
                              Share on WhatsApp
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleReturn(sale)}>
                              <RotateCcw className="w-4 h-4 mr-2" />
                              Return / Credit Note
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
          
          {filteredSales.length === 0 && sales.length > 0 && (
            <div className="p-8 text-center text-muted-foreground">
              No sales match your filters
            </div>
          )}
        </div>
      )}

      {/* Sale Details Modal */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Sale Details</DialogTitle>
          </DialogHeader>
          
          {selectedSale && (
            <div className="space-y-4">
              {/* Invoice Info */}
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold text-lg">
                    {selectedSale.invoice_number || `#${selectedSale.id.slice(0, 8)}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(selectedSale.created_at), 'dd MMM yyyy, hh:mm a')}
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusBadge(selectedSale.payment_status)}`}>
                  {selectedSale.payment_status || 'paid'}
                </span>
              </div>

              {/* Customer */}
              {selectedSale.customers && (
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-sm text-muted-foreground mb-1">Customer</p>
                  <p className="font-medium">{selectedSale.customers.name}</p>
                  {selectedSale.customers.phone && (
                    <p className="text-sm text-muted-foreground">{selectedSale.customers.phone}</p>
                  )}
                </div>
              )}

              {/* Items */}
              <div>
                <p className="text-sm font-medium mb-2">Items</p>
                <div className="border rounded-lg divide-y">
                  {selectedSale.sale_items.map((item) => (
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

              {/* Summary */}
              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>₹{Number(selectedSale.subtotal).toLocaleString()}</span>
                </div>
                {selectedSale.discount_amount && Number(selectedSale.discount_amount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Discount</span>
                    <span className="text-emerald-600">-₹{Number(selectedSale.discount_amount).toLocaleString()}</span>
                  </div>
                )}
                {showB2BFeatures && selectedSale.tax_amount && Number(selectedSale.tax_amount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax (GST)</span>
                    <span>₹{Number(selectedSale.tax_amount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                  <span>Total</span>
                  <span>₹{Number(selectedSale.total_amount).toLocaleString()}</span>
                </div>
              </div>

              {/* Payment Info */}
              <div className="flex gap-4 text-sm">
                <div className="flex-1 bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground mb-1">Payment Method</p>
                  <p className="font-medium capitalize">{selectedSale.payment_method || 'Cash'}</p>
                </div>
                <div className="flex-1 bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground mb-1">Status</p>
                  <p className="font-medium capitalize">{selectedSale.payment_status || 'Paid'}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4">
                <Button className="flex-1" onClick={() => handleDownloadPDF(selectedSale)}>
                  <FileText className="w-4 h-4 mr-2" />
                  Download PDF
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => handleShareWhatsApp(selectedSale)}>
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Share WhatsApp
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sales Return Modal */}
      <SalesReturnModal
        open={showReturnModal}
        onOpenChange={setShowReturnModal}
        sale={returnSale}
      />
    </div>
  );
};

export default SalesHistory;
