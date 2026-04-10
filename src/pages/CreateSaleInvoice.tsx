import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus, Trash2, RotateCcw, Download } from 'lucide-react';
import { getInvoiceSettings } from '@/lib/invoice-settings';
import { generateDetailedInvoicePDF } from '@/lib/detailed-invoice-pdf';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { useProducts, useCustomers, useCreateSale } from '@/hooks/useShopData';
import { useAuth } from '@/contexts/AuthContext';
import { useBusinessType } from '@/hooks/useBusinessType';
import { supabase } from '@/integrations/supabase/client';
import { INDIAN_STATES } from '@/lib/indian-states';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface InvoiceItem {
  id: string;
  product_id: string;
  product_name: string;
  hsn_code: string;
  quantity: number;
  stock: number;
  uom: string;
  price: number;
  discount: number;
  tax_rate: number;
  total: number;
}

const EMPTY_ITEM: InvoiceItem = {
  id: crypto.randomUUID(),
  product_id: '',
  product_name: '',
  hsn_code: '',
  quantity: 0,
  stock: 0,
  uom: 'pcs',
  price: 0,
  discount: 0,
  tax_rate: 0,
  total: 0,
};

const DELIVERY_MODES = ['Door Delivery', 'Pickup', 'Courier', 'Transport', 'By Hand'];
const INVOICE_TYPES = ['Tax Invoice', 'Bill of Supply', 'Export Invoice', 'Credit Note', 'Debit Note'];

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

const CreateSaleInvoice: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editSaleId = searchParams.get('edit');
  const preselectedCustomerId = searchParams.get('customerId');
  const { currentShopId, user } = useAuth();
  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const createSale = useCreateSale();
  const { showB2BFeatures } = useBusinessType();

  // Shop info for PDF
  const [shopInfo, setShopInfo] = useState<any>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(!!editSaleId);
  const [originalItems, setOriginalItems] = useState<Array<{ product_id: string; quantity: number }>>([]);

  useEffect(() => {
    if (!currentShopId) return;
    supabase.from('shops').select('name, address, phone, gst_number, logo_url, state, email, pan_number, upi_id, invoice_settings').eq('id', currentShopId).single()
      .then(({ data }) => {
        setShopInfo(data);
        // Apply saved invoice settings as defaults for new invoices
        if (!editSaleId && data) {
          const remoteRaw = (data as any)?.invoice_settings;
          const hasRemote = remoteRaw && typeof remoteRaw === 'object' && Object.keys(remoteRaw).length > 0;
          const savedSettings = hasRemote
            ? { ...getInvoiceSettings(currentShopId), ...remoteRaw }
            : getInvoiceSettings(currentShopId);
          if (savedSettings.defaultInvoiceType) setInvoiceType(savedSettings.defaultInvoiceType);
          if (savedSettings.invoicePrefix) setInvoicePrefix(savedSettings.invoicePrefix);
          if (savedSettings.invoicePostfix) setInvoicePostfix(savedSettings.invoicePostfix);
          if (savedSettings.defaultBankHolderName) setBankHolderName(savedSettings.defaultBankHolderName);
          if (savedSettings.defaultBankName) setBankName(savedSettings.defaultBankName);
          if (savedSettings.defaultBankIfsc) setBankIfsc(savedSettings.defaultBankIfsc);
          if (savedSettings.defaultBankAccount) setBankAccount(savedSettings.defaultBankAccount);
          if (savedSettings.defaultTermsTitle) setTermsTitle(savedSettings.defaultTermsTitle);
          if (savedSettings.defaultTermsDetail) setTermsDetail(savedSettings.defaultTermsDetail);
          if (savedSettings.defaultPaymentTerms) setDocumentNotes(savedSettings.defaultPaymentTerms);
          if (savedSettings.defaultDueDays > 0) {
            const due = new Date();
            due.setDate(due.getDate() + savedSettings.defaultDueDays);
            setDueDate(format(due, 'yyyy-MM-dd'));
          }
        }
      });

    // Auto-increment: fetch the latest invoice number for this shop
    if (!editSaleId) {
      supabase
        .from('sales')
        .select('invoice_number')
        .eq('shop_id', currentShopId)
        .not('invoice_number', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .then(({ data: latestSales }) => {
          if (latestSales && latestSales.length > 0) {
            const lastInv = latestSales[0].invoice_number || '';
            const numMatch = lastInv.match(/(\d+)/);
            if (numMatch) {
              const nextNum = parseInt(numMatch[1], 10) + 1;
              setInvoiceNumber(String(nextNum));
              const prefixEnd = lastInv.indexOf(numMatch[1]);
              if (prefixEnd > 0) setInvoicePrefix(lastInv.slice(0, prefixEnd));
              const postfixStart = prefixEnd + numMatch[1].length;
              if (postfixStart < lastInv.length) setInvoicePostfix(lastInv.slice(postfixStart));
            }
          } else {
            setInvoiceNumber('1');
          }
        });
    }
  }, [currentShopId, editSaleId]);

  // Customer Information
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [reverseCharge, setReverseCharge] = useState(false);
  const [shipTo, setShipTo] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');

  // Invoice Details
  const [invoiceType, setInvoiceType] = useState('Tax Invoice');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoicePostfix, setInvoicePostfix] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [challanNo, setChallanNo] = useState('');
  const [challanDate, setChallanDate] = useState('');
  const [poNo, setPoNo] = useState('');
  const [poDate, setPoDate] = useState('');
  const [lrNo, setLrNo] = useState('');
  const [ewayNo, setEwayNo] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('');

  // Items
  const [items, setItems] = useState<InvoiceItem[]>([{ ...EMPTY_ITEM }]);
  const [discountType, setDiscountType] = useState<'%' | 'Rs'>('%');

  // Footer
  const [dueDate, setDueDate] = useState('');
  const [bankHolderName, setBankHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [termsTitle, setTermsTitle] = useState('Terms and Conditions');
  const [termsDetail, setTermsDetail] = useState('');
  const [documentNotes, setDocumentNotes] = useState('');
  const [tcsLabel, setTcsLabel] = useState('TCS');
  const [tcsOperator, setTcsOperator] = useState('+');
  const [tcsValue, setTcsValue] = useState(0);
  const [tcsType, setTcsType] = useState<'%' | 'Rs'>('%');
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [extraDiscountOperator, setExtraDiscountOperator] = useState('-');
  const [extraDiscountType, setExtraDiscountType] = useState<'%' | 'Rs'>('Rs');
  const [roundOff, setRoundOff] = useState(true);
  const [paymentType, setPaymentType] = useState('');
  const [isPending, setIsPending] = useState(false);

  // Load existing sale for edit mode
  useEffect(() => {
    if (!editSaleId || !currentShopId) return;
    setIsLoadingEdit(true);
    
    const loadSale = async () => {
      try {
        const { data: sale, error } = await supabase
          .from('sales')
          .select(`*, customers:customer_id (id, name, phone, address, gst_number, state), sale_items (id, product_id, product_name, quantity, unit_price, discount, tax_amount, total)`)
          .eq('id', editSaleId)
          .single();
        
        if (error || !sale) throw error || new Error('Sale not found');

        // Populate customer fields
        if (sale.customer_id) {
          setSelectedCustomerId(sale.customer_id);
          const c = sale.customers as any;
          if (c) {
            setCustomerName(c.name || '');
            setCustomerAddress(c.address || '');
            setCustomerPhone(c.phone || '');
            setCustomerGstin(c.gst_number || '');
            setPlaceOfSupply(c.state || (sale as any).place_of_supply || '');
          }
        }
        setContactPerson((sale as any).contact_person || '');
        setReverseCharge((sale as any).reverse_charge || false);
        setShipTo((sale as any).ship_to_address || '');
        if ((sale as any).place_of_supply) setPlaceOfSupply((sale as any).place_of_supply);

        // Invoice details
        setInvoiceType((sale as any).invoice_type || 'Tax Invoice');
        const invNum = sale.invoice_number || '';
        setInvoicePrefix((sale as any).invoice_prefix || '');
        setInvoicePostfix((sale as any).invoice_postfix || '');
        // Extract numeric part
        const prefix = (sale as any).invoice_prefix || '';
        const postfix = (sale as any).invoice_postfix || '';
        let numPart = invNum;
        if (prefix && numPart.startsWith(prefix)) numPart = numPart.slice(prefix.length);
        if (postfix && numPart.endsWith(postfix)) numPart = numPart.slice(0, -postfix.length);
        setInvoiceNumber(numPart || invNum);
        
        setInvoiceDate(sale.created_at ? format(new Date(sale.created_at), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
        setChallanNo((sale as any).challan_no || '');
        setChallanDate((sale as any).challan_date || '');
        setPoNo((sale as any).po_no || '');
        setPoDate((sale as any).po_date || '');
        setLrNo((sale as any).lr_no || '');
        setEwayNo((sale as any).eway_no || '');
        setDeliveryMode((sale as any).delivery_mode || '');

        // Footer
        setDueDate((sale as any).due_date || '');
        setBankName((sale as any).bank_name || '');
        setTermsTitle((sale as any).terms_title || 'Terms and Conditions');
        setTermsDetail((sale as any).terms_detail || '');
        setDocumentNotes((sale as any).document_notes || sale.notes || '');
        setPaymentType((sale.payment_method || '').toUpperCase());
        setRoundOff((sale as any).round_off != null);

        // Items
        const saleItems = (sale.sale_items || []) as any[];
        setOriginalItems(saleItems.map(si => ({ product_id: si.product_id, quantity: si.quantity })));
        
        if (saleItems.length > 0) {
          // We need product data for tax_rate, stock, etc.
          const productIds = saleItems.map(si => si.product_id);
          const { data: prods } = await supabase.from('products').select('id, stock, tax_rate, unit, hsn_code').in('id', productIds);
          const prodMap = new Map((prods || []).map(p => [p.id, p]));

          setItems(saleItems.map(si => {
            const prod = prodMap.get(si.product_id);
            return {
              id: crypto.randomUUID(),
              product_id: si.product_id,
              product_name: si.product_name,
              hsn_code: prod?.hsn_code || '',
              quantity: si.quantity,
              stock: (prod?.stock || 0) + si.quantity, // add back original qty for editing
              uom: prod?.unit || 'pcs',
              price: Number(si.unit_price),
              discount: Number(si.discount || 0),
              tax_rate: Number(prod?.tax_rate || 0),
              total: Number(si.total),
            };
          }));
        }
      } catch (err: any) {
        toast.error('Failed to load invoice: ' + (err.message || ''));
      } finally {
        setIsLoadingEdit(false);
      }
    };
    loadSale();
  }, [editSaleId, currentShopId]);

  // Auto-select customer from query param
  useEffect(() => {
    if (preselectedCustomerId && customers.length > 0 && !editSaleId && !selectedCustomerId) {
      handleCustomerSelect(preselectedCustomerId);
    }
  }, [preselectedCustomerId, customers, editSaleId]);

  // Auto-fill customer details
  const handleCustomerSelect = (customerId: string) => {
    setSelectedCustomerId(customerId);
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
      setCustomerName(customer.name);
      setCustomerAddress(customer.address || '');
      setCustomerPhone(customer.phone || '');
      setCustomerGstin(customer.gst_number || '');
      setPlaceOfSupply(customer.state || '');
    }
  };

  // Item calculations
  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      
      // Auto-fill from product
      if (field === 'product_id') {
        const product = products.find(p => p.id === value);
        if (product) {
          updated[index].product_name = product.name;
          updated[index].hsn_code = product.hsn_code || '';
          updated[index].price = Number(product.price);
          updated[index].stock = product.stock;
          updated[index].uom = product.unit || 'pcs';
          updated[index].tax_rate = Number(product.tax_rate || 0);
          updated[index].quantity = 1;
        }
      }
      
      // Recalculate total
      const item = updated[index];
      const subtotal = item.price * item.quantity;
      const discountAmt = discountType === '%' ? (subtotal * item.discount / 100) : item.discount;
      const taxable = subtotal - discountAmt;
      const taxAmt = taxable * (item.tax_rate / 100);
      updated[index].total = taxable + taxAmt;
      
      return updated;
    });
  };

  const addItem = () => {
    setItems(prev => [...prev, { ...EMPTY_ITEM, id: crypto.randomUUID() }]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  // Totals
  const totals = useMemo(() => {
    const totalInvValue = items.reduce((sum, item) => sum + item.total, 0);
    const totalTaxable = items.reduce((sum, item) => {
      const subtotal = item.price * item.quantity;
      const discAmt = discountType === '%' ? (subtotal * item.discount / 100) : item.discount;
      return sum + (subtotal - discAmt);
    }, 0);
    const totalTax = items.reduce((sum, item) => {
      const subtotal = item.price * item.quantity;
      const discAmt = discountType === '%' ? (subtotal * item.discount / 100) : item.discount;
      return sum + ((subtotal - discAmt) * (item.tax_rate / 100));
    }, 0);

    // TCS
    let tcsAmount = 0;
    if (tcsValue > 0) {
      tcsAmount = tcsType === '%' ? (totalInvValue * tcsValue / 100) : tcsValue;
      if (tcsOperator === '-') tcsAmount = -tcsAmount;
    }

    // Extra discount
    let extraDiscAmt = 0;
    if (extraDiscount > 0) {
      extraDiscAmt = extraDiscountType === '%' ? (totalInvValue * extraDiscount / 100) : extraDiscount;
      if (extraDiscountOperator === '+') extraDiscAmt = -extraDiscAmt;
    }

    const beforeRound = totalInvValue + tcsAmount - extraDiscAmt;
    const roundOffVal = roundOff ? (Math.round(beforeRound) - beforeRound) : 0;
    const grandTotal = beforeRound + roundOffVal;

    return { totalInvValue, totalTaxable, totalTax, tcsAmount, extraDiscAmt, roundOffVal, grandTotal };
  }, [items, discountType, tcsValue, tcsType, tcsOperator, extraDiscount, extraDiscountType, extraDiscountOperator, roundOff]);

  const fullInvoiceNumber = `${invoicePrefix}${invoiceNumber}${invoicePostfix}`;

  const handleSave = async () => {
    if (!currentShopId || !user) {
      toast.error('No shop selected');
      return;
    }
    if (items.every(i => !i.product_id)) {
      toast.error('Add at least one product');
      return;
    }
    if (!paymentType) {
      toast.error('Select a payment type');
      return;
    }

    setIsPending(true);
    try {
      const validItems = items.filter(i => i.product_id);

      const { data, error } = await supabase.functions.invoke('process-invoice', {
        body: {
          action: editSaleId ? 'update_sale' : 'create_sale',
          shop_id: currentShopId,
          customer_id: selectedCustomerId || null,
          items: validItems.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            discount: item.discount,
            discount_type: discountType,
          })),
          discount_type: discountType,
          payment_method: paymentType.toLowerCase(),
          tcs_value: tcsValue,
          tcs_type: tcsType,
          tcs_operator: tcsOperator,
          extra_discount: extraDiscount,
          extra_discount_type: extraDiscountType,
          extra_discount_operator: extraDiscountOperator,
          round_off: roundOff,
          invoice_number: fullInvoiceNumber,
          invoice_type: invoiceType,
          invoice_prefix: invoicePrefix,
          invoice_postfix: invoicePostfix,
          notes: documentNotes || null,
          challan_no: challanNo || null,
          challan_date: challanDate || null,
          po_no: poNo || null,
          po_date: poDate || null,
          lr_no: lrNo || null,
          eway_no: ewayNo || null,
          delivery_mode: deliveryMode || null,
          due_date: dueDate || null,
          bank_name: bankName || null,
          terms_title: termsTitle || null,
          terms_detail: termsDetail || null,
          document_notes: documentNotes || null,
          ship_to_address: shipTo || null,
          place_of_supply: placeOfSupply || null,
          reverse_charge: reverseCharge,
          contact_person: contactPerson || null,
          edit_id: editSaleId || undefined,
        },
      });

      if (error) throw new Error(error.message || 'Failed to process invoice');
      if (data?.error) throw new Error(data.error);

      toast.success(editSaleId ? 'Invoice updated successfully!' : 'Invoice created successfully!');
      navigate('/sales-history');
    } catch (error: any) {
      toast.error(error.message || 'Failed to create invoice');
    } finally {
      setIsPending(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (items.every(i => !i.product_id)) {
      toast.error('Add at least one product to generate PDF');
      return;
    }
    try {
      await generateDetailedInvoicePDF({
        shopName: shopInfo?.name || 'Shop',
        shopAddress: shopInfo?.address,
        shopPhone: shopInfo?.phone,
        shopGst: shopInfo?.gst_number,
        shopLogo: shopInfo?.logo_url,
        shopState: shopInfo?.state,
        shopEmail: shopInfo?.email,
        shopPan: shopInfo?.pan_number,
        shopUpiId: shopInfo?.upi_id,
        customerName,
        customerAddress,
        contactPerson,
        customerPhone,
        customerGstin,
        reverseCharge,
        shipTo,
        placeOfSupply,
        invoiceType,
        invoiceNumber: fullInvoiceNumber,
        invoiceDate,
        challanNo,
        challanDate,
        poNo,
        poDate,
        lrNo,
        ewayNo,
        deliveryMode,
        items: items.filter(i => i.product_id).map(i => ({
          name: i.product_name,
          hsnCode: i.hsn_code,
          quantity: i.quantity,
          uom: i.uom,
          price: i.price,
          discount: i.discount,
          discountType,
          taxRate: i.tax_rate,
          total: i.total,
        })),
        totalTaxable: totals.totalTaxable,
        totalTax: totals.totalTax,
        tcsAmount: totals.tcsAmount,
        extraDiscount: totals.extraDiscAmt,
        roundOff: totals.roundOffVal,
        grandTotal: totals.grandTotal,
        totalInWords: numberToWords(Math.abs(totals.grandTotal)),
        dueDate,
        bankName,
        bankIfsc,
        bankAccount,
        bankHolderName,
        termsTitle,
        termsDetail,
        paymentType: paymentType || 'N/A',
        paymentStatus: paymentType === 'CREDIT' ? 'Due' : 'Paid',
      });
      toast.success('PDF downloaded!');
    } catch (err: any) {
      toast.error('Failed to generate PDF');
    }
  };

  const handleReset = () => {
    setSelectedCustomerId('');
    setCustomerName('');
    setCustomerAddress('');
    setContactPerson('');
    setCustomerPhone('');
    setCustomerGstin('');
    setReverseCharge(false);
    setShipTo('');
    setPlaceOfSupply('');
    // Re-fetch next invoice number
    if (currentShopId) {
      supabase
        .from('sales')
        .select('invoice_number')
        .eq('shop_id', currentShopId)
        .not('invoice_number', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .then(({ data: latestSales }) => {
          if (latestSales && latestSales.length > 0) {
            const numMatch = (latestSales[0].invoice_number || '').match(/(\d+)/);
            setInvoiceNumber(numMatch ? String(parseInt(numMatch[1], 10) + 1) : '1');
          } else {
            setInvoiceNumber('1');
          }
        });
    }
    setChallanNo('');
    setChallanDate('');
    setPoNo('');
    setPoDate('');
    setLrNo('');
    setEwayNo('');
    setDeliveryMode('');
    setItems([{ ...EMPTY_ITEM, id: crypto.randomUUID() }]);
    setDueDate('');
    setBankHolderName('');
    setBankName('');
    setTermsDetail('');
    setDocumentNotes('');
    setTcsValue(0);
    setExtraDiscount(0);
    setPaymentType('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-primary" />
          <h1 className="text-xl md:text-2xl font-bold">{editSaleId ? 'Edit Sale Invoice' : 'Create Sale Invoice'}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
            <Download className="w-4 h-4 mr-2" />
            PDF
          </Button>
          {!editSaleId && (
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={isPending || isLoadingEdit}>
            {isPending ? 'Saving...' : editSaleId ? 'Update' : 'Save Invoice'}
          </Button>
        </div>
      </div>

      {/* Customer Information + Invoice Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customer Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] items-center gap-2 sm:gap-3">
              <Label className="text-sm">M/S.*</Label>
              <Select value={selectedCustomerId} onValueChange={handleCustomerSelect}>
                <SelectTrigger><SelectValue placeholder="Select or type customer" /></SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-[120px_1fr] items-start gap-3">
              <Label className="text-sm pt-2">Address</Label>
              <Textarea value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Contact Person</Label>
              <Input value={contactPerson} onChange={e => setContactPerson(e.target.value)} placeholder="Contact Person" />
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Phone No</Label>
              <Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Phone No" />
            </div>
            {showB2BFeatures && (
              <>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">GSTIN / PAN</Label>
                  <Input value={customerGstin} onChange={e => setCustomerGstin(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Rev. Charge</Label>
                  <Select value={reverseCharge ? 'Yes' : 'No'} onValueChange={v => setReverseCharge(v === 'Yes')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No">No</SelectItem>
                      <SelectItem value="Yes">Yes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Ship To</Label>
                  <Input value={shipTo} onChange={e => setShipTo(e.target.value)} placeholder="Ship to address" />
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Place of Supply*</Label>
                  <Select value={placeOfSupply} onValueChange={setPlaceOfSupply}>
                    <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                    <SelectContent>
                      {INDIAN_STATES.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Invoice Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice Detail</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Invoice Type</Label>
              <Select value={invoiceType} onValueChange={setInvoiceType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {INVOICE_TYPES.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Invoice No.*</Label>
              <div className="flex gap-2">
                <Input value={invoicePrefix} onChange={e => setInvoicePrefix(e.target.value)} className="w-20 text-center" placeholder="Prefix" />
                <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} className="flex-1 text-center" />
                <Input value={invoicePostfix} onChange={e => setInvoicePostfix(e.target.value)} className="w-20 text-center" placeholder="Postfix" />
              </div>
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Date*</Label>
              <Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
            </div>
            {showB2BFeatures && (
              <>
                <div className="grid grid-cols-[120px_1fr_100px_1fr] items-center gap-3">
                  <Label className="text-sm">Challan No.</Label>
                  <Input value={challanNo} onChange={e => setChallanNo(e.target.value)} placeholder="Challan No." />
                  <Label className="text-sm">Challan Date</Label>
                  <Input type="date" value={challanDate} onChange={e => setChallanDate(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr_100px_1fr] items-center gap-3">
                  <Label className="text-sm">P.O. No.</Label>
                  <Input value={poNo} onChange={e => setPoNo(e.target.value)} placeholder="P.O. No." />
                  <Label className="text-sm">P.O. Date</Label>
                  <Input type="date" value={poDate} onChange={e => setPoDate(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr_100px_1fr] items-center gap-3">
                  <Label className="text-sm">L.R. No.</Label>
                  <Input value={lrNo} onChange={e => setLrNo(e.target.value)} placeholder="L.R. No." />
                  <Label className="text-sm">E-Way No.</Label>
                  <Input value={ewayNo} onChange={e => setEwayNo(e.target.value)} placeholder="E-Way No." />
                </div>
              </>
            )}
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Delivery</Label>
              <Select value={deliveryMode} onValueChange={setDeliveryMode}>
                <SelectTrigger><SelectValue placeholder="Select Delivery Mode" /></SelectTrigger>
                <SelectContent>
                  {DELIVERY_MODES.map(m => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Product Items */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Product Items</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Discount:</span>
            <div className="flex rounded-full border border-border overflow-hidden">
              <button
                className={`px-3 py-1 text-sm ${discountType === 'Rs' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
                onClick={() => setDiscountType('Rs')}
              >Rs</button>
              <button
                className={`px-3 py-1 text-sm ${discountType === '%' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
                onClick={() => setDiscountType('%')}
              >%</button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">SR.</TableHead>
                  <TableHead className="min-w-[200px]">PRODUCT / OTHER CHARGES</TableHead>
                  {showB2BFeatures && <TableHead className="w-[120px]">HSN/SAC CODE</TableHead>}
                  <TableHead className="w-[100px]">QTY. / STOCK</TableHead>
                  <TableHead className="w-[80px]">UOM</TableHead>
                  <TableHead className="w-[100px]">PRICE (RS)</TableHead>
                  <TableHead className="w-[100px]">DISCOUNT</TableHead>
                  {showB2BFeatures && <TableHead className="w-[100px]">GST</TableHead>}
                  <TableHead className="w-[100px]">TOTAL</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, index) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-center font-medium">{index + 1}</TableCell>
                    <TableCell>
                      <Select value={item.product_id} onValueChange={v => updateItem(index, 'product_id', v)}>
                        <SelectTrigger className="border-0 shadow-none h-8">
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.filter(p => p.is_active !== false).map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    {showB2BFeatures && (
                      <TableCell>
                        <Input value={item.hsn_code} onChange={e => updateItem(index, 'hsn_code', e.target.value)}
                          className="border-0 shadow-none h-8 text-center" placeholder="HSN/SAC" />
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="text-center">
                        <Input type="number" value={item.quantity || ''} onChange={e => updateItem(index, 'quantity', Number(e.target.value))}
                          className="border-0 shadow-none h-8 text-center" min="0" />
                        {item.product_id && <span className="text-[10px] text-muted-foreground">{item.stock} in stock</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input value={item.uom} onChange={e => updateItem(index, 'uom', e.target.value)}
                        className="border-0 shadow-none h-8 text-center" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" value={item.price || ''} onChange={e => updateItem(index, 'price', Number(e.target.value))}
                        className="border-0 shadow-none h-8 text-right" />
                    </TableCell>
                    <TableCell>
                      <Input type="number" value={item.discount || ''} onChange={e => updateItem(index, 'discount', Number(e.target.value))}
                        className="border-0 shadow-none h-8 text-center" min="0" />
                    </TableCell>
                    {showB2BFeatures && (
                      <TableCell>
                        <Select value={String(item.tax_rate)} onValueChange={v => updateItem(index, 'tax_rate', Number(v))}>
                          <SelectTrigger className="border-0 shadow-none h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[0, 5, 12, 18, 28].map(r => (
                              <SelectItem key={r} value={String(r)}>{r}%</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    )}
                    <TableCell className="text-right font-medium">₹{item.total.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeItem(index)}
                        disabled={items.length <= 1}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="bg-accent/30">
                  <TableCell colSpan={showB2BFeatures ? 3 : 2} className="font-bold">Total Inv. Val</TableCell>
                  <TableCell className="text-center font-bold">{items.reduce((s, i) => s + i.quantity, 0)}</TableCell>
                  <TableCell></TableCell>
                  <TableCell></TableCell>
                  <TableCell className="text-center font-bold">
                    {items.reduce((s, i) => s + (discountType === '%' ? i.price * i.quantity * i.discount / 100 : i.discount), 0).toFixed(2)}
                  </TableCell>
                  {showB2BFeatures && <TableCell className="text-center font-bold">{totals.totalTax.toFixed(2)}</TableCell>}
                  <TableCell className="text-right font-bold">₹{totals.totalInvValue.toFixed(2)}</TableCell>
                  <TableCell></TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          <div className="p-4">
            <Button variant="outline" size="sm" onClick={addItem}>
              <Plus className="w-4 h-4 mr-1" /> Add Item
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Footer Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Due Date, Bank, Terms */}
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">Due Date</Label>
                <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">A/C Holder</Label>
                <Input value={bankHolderName} onChange={e => setBankHolderName(e.target.value)} placeholder="Account holder name" />
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">Bank</Label>
                <Input value={bankName} onChange={e => setBankName(e.target.value)} placeholder="Bank name" />
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">IFSC Code</Label>
                <Input value={bankIfsc} onChange={e => setBankIfsc(e.target.value)} placeholder="e.g. SBIN0001234" />
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">Account No</Label>
                <Input value={bankAccount} onChange={e => setBankAccount(e.target.value)} placeholder="e.g. 1234567890" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Terms & Condition / Additional Note</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                <Label className="text-sm">Title</Label>
                <Input value={termsTitle} onChange={e => setTermsTitle(e.target.value)} />
              </div>
              <div className="grid grid-cols-[120px_1fr] items-start gap-3">
                <Label className="text-sm pt-2">Detail</Label>
                <Textarea value={termsDetail} onChange={e => setTermsDetail(e.target.value)} rows={3} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Document Note / Remarks</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea value={documentNotes} onChange={e => setDocumentNotes(e.target.value)} rows={3} placeholder="Not Visible on Print" />
              <p className="text-xs text-muted-foreground mt-1">Not Visible on Print</p>
            </CardContent>
          </Card>
        </div>

        {/* Right: Totals & Payment */}
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Total Taxable</span>
              <span className="font-semibold">₹{totals.totalTaxable.toFixed(2)}</span>
            </div>
            {showB2BFeatures && (
              <div className="flex justify-between text-sm">
                <span className="font-medium">Total Tax</span>
                <span className="font-semibold">₹{totals.totalTax.toFixed(2)}</span>
              </div>
            )}

            {/* TCS - B2B only */}
            {showB2BFeatures && (
              <div className="flex items-center gap-2">
                <Input value={tcsLabel} onChange={e => setTcsLabel(e.target.value)} className="w-24 h-8" />
                <Select value={tcsOperator} onValueChange={setTcsOperator}>
                  <SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="+">+</SelectItem>
                    <SelectItem value="-">-</SelectItem>
                  </SelectContent>
                </Select>
                <Input type="number" value={tcsValue || ''} onChange={e => setTcsValue(Number(e.target.value))} className="flex-1 h-8" />
                <Select value={tcsType} onValueChange={v => setTcsType(v as '%' | 'Rs')}>
                  <SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="%">%</SelectItem>
                    <SelectItem value="Rs">Rs</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Extra Discount */}
            <div className="flex items-center gap-2">
              <span className="text-sm w-24">Discount</span>
              <Select value={extraDiscountOperator} onValueChange={setExtraDiscountOperator}>
                <SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="-">-</SelectItem>
                  <SelectItem value="+">+</SelectItem>
                </SelectContent>
              </Select>
              <Input type="number" value={extraDiscount || ''} onChange={e => setExtraDiscount(Number(e.target.value))} className="flex-1 h-8" />
              <Select value={extraDiscountType} onValueChange={v => setExtraDiscountType(v as '%' | 'Rs')}>
                <SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Rs">Rs</SelectItem>
                  <SelectItem value="%">%</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Round Off */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Round Off</span>
              <div className="flex items-center gap-3">
                <Switch checked={roundOff} onCheckedChange={setRoundOff} />
                <span className="text-sm font-semibold">{totals.roundOffVal.toFixed(2)}</span>
              </div>
            </div>

            {/* Grand Total */}
            <div className="flex justify-between items-center py-3 px-4 bg-accent/30 rounded-lg">
              <span className="font-bold text-lg">Grand Total</span>
              <span className="font-bold text-lg">₹{totals.grandTotal.toFixed(2)}</span>
            </div>

            {/* Total in Words */}
            <div>
              <p className="text-sm font-medium">Total in words</p>
              <p className="text-sm text-muted-foreground">{numberToWords(Math.abs(totals.grandTotal))}</p>
            </div>

            {/* Payment Type */}
            <div>
              <Label className="text-sm font-medium">Payment Type*</Label>
              <div className="flex gap-2 mt-2 flex-wrap">
                {['CREDIT', 'CASH', 'CHEQUE', 'ONLINE'].map(type => (
                  <Button
                    key={type}
                    variant={paymentType === type ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPaymentType(type)}
                    className={paymentType === type ? '' : 'border-primary text-primary hover:bg-primary/10'}
                  >
                    {type}
                  </Button>
                ))}
              </div>
            </div>

            {/* Save Button (duplicate for convenience) */}
            <Button className="w-full" size="lg" onClick={handleSave} disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Invoice'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreateSaleInvoice;
