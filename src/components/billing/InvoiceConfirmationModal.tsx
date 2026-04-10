import React from 'react';
import { FileText, Share2, Printer, Check, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { generateDetailedInvoicePDF } from '@/lib/detailed-invoice-pdf';
import { shareInvoiceWhatsApp } from '@/lib/invoice-utils';
import { format } from 'date-fns';

interface SaleData {
  id: string;
  invoice_number: string;
  created_at: string;
  subtotal: number;
  discount_amount: number | null;
  tax_amount: number | null;
  total_amount: number;
  payment_method: string | null;
  payment_status: string | null;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  tax_rate?: number;
}

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
}

interface ShopInfo {
  name: string;
  address?: string | null;
  phone?: string | null;
  gst_number?: string | null;
  logo_url?: string | null;
  state?: string | null;
  email?: string | null;
  pan_number?: string | null;
  upi_id?: string | null;
}

interface InvoiceConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saleData: SaleData | null;
  cartItems: CartItem[];
  customer: Customer | null;
  shop: ShopInfo | null;
  paidAmount: number;
  dueAmount: number;
  showB2BFeatures?: boolean;
}

const InvoiceConfirmationModal: React.FC<InvoiceConfirmationModalProps> = ({
  open,
  onOpenChange,
  saleData,
  cartItems,
  customer,
  shop,
  paidAmount,
  dueAmount,
  showB2BFeatures = true,
}) => {
  if (!saleData) return null;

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

  const invoiceNumber = saleData.invoice_number || `INV-${saleData.id.slice(0, 8)}`;
  const invoiceDate = format(new Date(saleData.created_at), 'dd/MM/yyyy');
  const totalTaxable = saleData.subtotal;
  const totalTax = saleData.tax_amount || 0;
  const grandTotal = saleData.total_amount;
  const invoiceLabel = showB2BFeatures ? 'Tax Invoice' : 'Receipt';

  const handlePrintPDF = async () => {
    await generateDetailedInvoicePDF({
      shopName: shop?.name || 'Shop',
      shopAddress: shop?.address || undefined,
      shopPhone: shop?.phone || undefined,
      shopGst: shop?.gst_number || undefined,
      shopLogo: shop?.logo_url || undefined,
      shopState: shop?.state || undefined,
      shopEmail: shop?.email || undefined,
      shopPan: shop?.pan_number || undefined,
      shopUpiId: shop?.upi_id || undefined,
      customerName: customer?.name || undefined,
      customerAddress: customer?.address || undefined,
      customerPhone: customer?.phone || undefined,
      invoiceType: invoiceLabel,
      invoiceNumber,
      invoiceDate,
      items: cartItems.map(item => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        discount: 0,
        discountType: 'Rs' as const,
        taxRate: item.tax_rate || 0,
        total: item.price * item.quantity * (1 + (item.tax_rate || 0) / 100),
      })),
      totalTaxable,
      totalTax,
      grandTotal,
      totalInWords: numberToWords(Math.abs(grandTotal)),
      paymentType: (saleData.payment_method || 'cash').toUpperCase(),
      paymentStatus: saleData.payment_status === 'paid' ? 'Paid' : 'Due',
    });
  };

  const handleShareWhatsApp = () => {
    shareInvoiceWhatsApp({
      invoiceNumber,
      date: invoiceDate,
      shopName: shop?.name || 'Shop',
      customerName: customer?.name,
      items: cartItems.map(item => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.price,
        total: item.price * item.quantity,
      })),
      subtotal: saleData.subtotal,
      discountAmount: saleData.discount_amount || undefined,
      taxAmount: saleData.tax_amount || undefined,
      totalAmount: saleData.total_amount,
      paymentMethod: saleData.payment_method || 'cash',
      paymentStatus: saleData.payment_status || 'paid',
    }, customer?.phone || undefined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Check className="w-5 h-5 text-primary" />
            </div>
            <span>Sale Complete!</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Sale Summary */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{showB2BFeatures ? 'Invoice Number' : 'Receipt No.'}</span>
              <span className="font-mono font-medium">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Date</span>
              <span>{invoiceDate}</span>
            </div>
            {customer && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Customer</span>
                <span>{customer.name}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Items</span>
              <span>{cartItems.length} items</span>
            </div>
            <div className="border-t border-border pt-2 mt-2">
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>₹{saleData.total_amount.toLocaleString()}</span>
              </div>
            </div>
            {dueAmount > 0 && (
              <>
                <div className="flex justify-between text-sm text-primary">
                  <span>Paid</span>
                  <span>₹{paidAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-destructive font-medium">
                  <span>Due</span>
                  <span>₹{dueAmount.toLocaleString()}</span>
                </div>
              </>
            )}
          </div>

          {/* Payment Status Badge */}
          <div className="flex justify-center">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              saleData.payment_status === 'paid' 
                ? 'bg-primary/10 text-primary'
                : 'bg-accent text-accent-foreground'
            }`}>
              {saleData.payment_status === 'paid' ? 'Fully Paid' : 'Partial Payment'}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="flex-col h-auto py-4"
              onClick={handlePrintPDF}
            >
              <Printer className="w-5 h-5 mb-1" />
              <span className="text-sm">{showB2BFeatures ? 'Print Invoice' : 'Print Receipt'}</span>
            </Button>
            <Button
              variant="outline"
              className="flex-col h-auto py-4"
              onClick={handleShareWhatsApp}
            >
              <Share2 className="w-5 h-5 mb-1" />
              <span className="text-sm">Share WhatsApp</span>
            </Button>
          </div>

          {/* Close Button */}
          <Button 
            className="w-full" 
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default InvoiceConfirmationModal;
