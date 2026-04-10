import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Plus, Trash2, RotateCcw, Download, ShoppingCart } from 'lucide-react';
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
import { useProducts, useSuppliers } from '@/hooks/useShopData';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { INDIAN_STATES } from '@/lib/indian-states';
import { useBusinessType } from '@/hooks/useBusinessType';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface InvoiceItem {
  id: string;
  product_id: string;
  product_name: string;
  hsn_code: string;
  quantity: number;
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
  uom: 'pcs',
  price: 0,
  discount: 0,
  tax_rate: 0,
  total: 0,
};

const DELIVERY_MODES = ['Door Delivery', 'Pickup', 'Courier', 'Transport', 'By Hand'];
const INVOICE_TYPES = ['Tax Invoice', 'Bill of Supply', 'Credit Note', 'Debit Note'];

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

const CreatePurchaseInvoice: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editPurchaseId = searchParams.get('edit');
  const { currentShopId, user } = useAuth();
  const { data: products = [] } = useProducts();
  const { data: suppliers = [] } = useSuppliers();
  const { showB2BFeatures } = useBusinessType();

  const [shopInfo, setShopInfo] = useState<any>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(!!editPurchaseId);
  const [originalItems, setOriginalItems] = useState<Array<{ product_id: string; quantity: number }>>([]);

  useEffect(() => {
    if (!currentShopId) return;
    supabase.from('shops').select('name, address, phone, gst_number, logo_url, state, email, pan_number, upi_id, invoice_settings').eq('id', currentShopId).single()
      .then(({ data }) => {
        setShopInfo(data);
        // Apply saved invoice settings as defaults for new invoices
        if (!editPurchaseId && data) {
          const remoteRaw = (data as any)?.invoice_settings;
          const hasRemote = remoteRaw && typeof remoteRaw === 'object' && Object.keys(remoteRaw).length > 0;
          const savedSettings = hasRemote
            ? { ...getInvoiceSettings(currentShopId), ...remoteRaw }
            : getInvoiceSettings(currentShopId);
          if (savedSettings.defaultInvoiceType) setInvoiceType(savedSettings.defaultInvoiceType);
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

    if (!editPurchaseId) {
      supabase.from('purchases').select('invoice_number').eq('shop_id', currentShopId)
        .not('invoice_number', 'is', null).order('created_at', { ascending: false }).limit(1)
        .then(({ data: latest }) => {
          if (latest && latest.length > 0) {
            const numMatch = (latest[0].invoice_number || '').match(/(\d+)/);
            if (numMatch) {
              setInvoiceNumber(String(parseInt(numMatch[1], 10) + 1));
              const inv = latest[0].invoice_number || '';
              const prefixEnd = inv.indexOf(numMatch[1]);
              if (prefixEnd > 0) setInvoicePrefix(inv.slice(0, prefixEnd));
            }
          } else {
            setInvoiceNumber('1');
          }
        });
    }
  }, [currentShopId, editPurchaseId]);

  // Supplier Information
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierAddress, setSupplierAddress] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierGstin, setSupplierGstin] = useState('');
  const [reverseCharge, setReverseCharge] = useState(false);
  const [shipTo, setShipTo] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');

  // Invoice Details
  const [invoiceType, setInvoiceType] = useState('Tax Invoice');
  const [invoicePrefix, setInvoicePrefix] = useState('PUR');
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

  // Load edit data
  useEffect(() => {
    if (!editPurchaseId || !currentShopId) return;
    setIsLoadingEdit(true);
    const load = async () => {
      try {
        const { data: purchase, error } = await supabase
          .from('purchases')
          .select(`*, suppliers:supplier_id (id, name, phone, address, gst_number), purchase_items:purchase_items (id, product_id, product_name, quantity, unit_price, discount, tax_amount, total)`)
          .eq('id', editPurchaseId)
          .single();
        if (error || !purchase) throw error || new Error('Not found');

        if (purchase.supplier_id) {
          setSelectedSupplierId(purchase.supplier_id);
          const s = purchase.suppliers as any;
          if (s) {
            setSupplierName(s.name || '');
            setSupplierAddress(s.address || '');
            setSupplierPhone(s.phone || '');
            setSupplierGstin(s.gst_number || '');
          }
        }
        setContactPerson((purchase as any).contact_person || '');
        setReverseCharge((purchase as any).reverse_charge || false);
        setShipTo((purchase as any).ship_to_address || '');
        setPlaceOfSupply((purchase as any).place_of_supply || '');
        setInvoiceType((purchase as any).invoice_type || 'Tax Invoice');
        const invNum = purchase.invoice_number || '';
        setInvoicePrefix((purchase as any).invoice_prefix || '');
        setInvoicePostfix((purchase as any).invoice_postfix || '');
        const prefix = (purchase as any).invoice_prefix || '';
        const postfix = (purchase as any).invoice_postfix || '';
        let numPart = invNum;
        if (prefix && numPart.startsWith(prefix)) numPart = numPart.slice(prefix.length);
        if (postfix && numPart.endsWith(postfix)) numPart = numPart.slice(0, -postfix.length);
        setInvoiceNumber(numPart || invNum);
        setInvoiceDate(purchase.created_at ? format(new Date(purchase.created_at), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
        setChallanNo((purchase as any).challan_no || '');
        setChallanDate((purchase as any).challan_date || '');
        setPoNo((purchase as any).po_no || '');
        setPoDate((purchase as any).po_date || '');
        setLrNo((purchase as any).lr_no || '');
        setEwayNo((purchase as any).eway_no || '');
        setDeliveryMode((purchase as any).delivery_mode || '');
        setDueDate((purchase as any).due_date || '');
        setBankName((purchase as any).bank_name || '');
        setTermsTitle((purchase as any).terms_title || 'Terms and Conditions');
        setTermsDetail((purchase as any).terms_detail || '');
        setDocumentNotes((purchase as any).document_notes || purchase.notes || '');
        setPaymentType(((purchase as any).payment_method || '').toUpperCase());

        const purchaseItems = (purchase.purchase_items || []) as any[];
        setOriginalItems(purchaseItems.map(pi => ({ product_id: pi.product_id, quantity: pi.quantity })));

        if (purchaseItems.length > 0) {
          const productIds = purchaseItems.map(pi => pi.product_id);
          const { data: prods } = await supabase.from('products').select('id, stock, tax_rate, unit, hsn_code, cost_price').in('id', productIds);
          const prodMap = new Map((prods || []).map(p => [p.id, p]));
          setItems(purchaseItems.map(pi => {
            const prod = prodMap.get(pi.product_id);
            return {
              id: crypto.randomUUID(),
              product_id: pi.product_id,
              product_name: pi.product_name,
              hsn_code: prod?.hsn_code || '',
              quantity: pi.quantity,
              uom: prod?.unit || 'pcs',
              price: Number(pi.unit_price),
              discount: Number(pi.discount || 0),
              tax_rate: Number(prod?.tax_rate || 0),
              total: Number(pi.total),
            };
          }));
        }
      } catch (err: any) {
        toast.error('Failed to load purchase: ' + (err.message || ''));
      } finally {
        setIsLoadingEdit(false);
      }
    };
    load();
  }, [editPurchaseId, currentShopId]);

  const handleSupplierSelect = (supplierId: string) => {
    setSelectedSupplierId(supplierId);
    const supplier = suppliers.find(s => s.id === supplierId);
    if (supplier) {
      setSupplierName(supplier.name);
      setSupplierAddress(supplier.address || '');
      setSupplierPhone(supplier.phone || '');
      setSupplierGstin(supplier.gst_number || '');
    }
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'product_id') {
        const product = products.find(p => p.id === value);
        if (product) {
          updated[index].product_name = product.name;
          updated[index].hsn_code = product.hsn_code || '';
          updated[index].price = Number(product.cost_price || product.price);
          updated[index].uom = product.unit || 'pcs';
          updated[index].tax_rate = Number(product.tax_rate || 0);
          updated[index].quantity = 1;
        }
      }
      const item = updated[index];
      const subtotal = item.price * item.quantity;
      const discountAmt = discountType === '%' ? (subtotal * item.discount / 100) : item.discount;
      const taxable = subtotal - discountAmt;
      const taxAmt = taxable * (item.tax_rate / 100);
      updated[index].total = taxable + taxAmt;
      return updated;
    });
  };

  const addItem = () => setItems(prev => [...prev, { ...EMPTY_ITEM, id: crypto.randomUUID() }]);
  const removeItem = (index: number) => { if (items.length > 1) setItems(prev => prev.filter((_, i) => i !== index)); };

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
    let tcsAmount = 0;
    if (tcsValue > 0) {
      tcsAmount = tcsType === '%' ? (totalInvValue * tcsValue / 100) : tcsValue;
      if (tcsOperator === '-') tcsAmount = -tcsAmount;
    }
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
    if (!currentShopId || !user) { toast.error('No shop selected'); return; }
    if (items.every(i => !i.product_id)) { toast.error('Add at least one product'); return; }
    if (!paymentType) { toast.error('Select a payment type'); return; }

    setIsPending(true);
    try {
      const validItems = items.filter(i => i.product_id);

      const { data, error } = await supabase.functions.invoke('process-invoice', {
        body: {
          action: editPurchaseId ? 'update_purchase' : 'create_purchase',
          shop_id: currentShopId,
          supplier_id: selectedSupplierId || null,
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
          edit_id: editPurchaseId || undefined,
        },
      });

      if (error) throw new Error(error.message || 'Failed to process invoice');
      if (data?.error) throw new Error(data.error);

      toast.success(editPurchaseId ? 'Purchase updated!' : 'Purchase invoice created!');
      navigate('/purchase-history');
    } catch (error: any) {
      toast.error(error.message || 'Failed to save purchase');
    } finally {
      setIsPending(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (items.every(i => !i.product_id)) { toast.error('Add at least one product'); return; }
    try {
      await generateDetailedInvoicePDF({
        shopName: shopInfo?.name || 'Shop',
        shopAddress: shopInfo?.address, shopPhone: shopInfo?.phone, shopGst: shopInfo?.gst_number,
        shopLogo: shopInfo?.logo_url, shopState: shopInfo?.state,
        shopEmail: shopInfo?.email, shopPan: shopInfo?.pan_number, shopUpiId: shopInfo?.upi_id,
        customerName: supplierName, customerAddress: supplierAddress, contactPerson,
        customerPhone: supplierPhone, customerGstin: supplierGstin, reverseCharge, shipTo, placeOfSupply,
        invoiceType: `PURCHASE - ${invoiceType}`, invoiceNumber: fullInvoiceNumber, invoiceDate,
        challanNo, challanDate, poNo, poDate, lrNo, ewayNo, deliveryMode,
        items: items.filter(i => i.product_id).map(i => ({
          name: i.product_name, hsnCode: i.hsn_code, quantity: i.quantity, uom: i.uom,
          price: i.price, discount: i.discount, discountType, taxRate: i.tax_rate, total: i.total,
        })),
        totalTaxable: totals.totalTaxable, totalTax: totals.totalTax, tcsAmount: totals.tcsAmount,
        extraDiscount: totals.extraDiscAmt, roundOff: totals.roundOffVal, grandTotal: totals.grandTotal,
        totalInWords: numberToWords(Math.abs(totals.grandTotal)),
        dueDate, bankName, bankIfsc, bankAccount, bankHolderName, termsTitle, termsDetail,
        paymentType: paymentType || 'N/A', paymentStatus: paymentType === 'CREDIT' ? 'Pending' : 'Paid',
      });
      toast.success('PDF downloaded!');
    } catch { toast.error('Failed to generate PDF'); }
  };

  const handleReset = () => {
    setSelectedSupplierId(''); setSupplierName(''); setSupplierAddress(''); setContactPerson('');
    setSupplierPhone(''); setSupplierGstin(''); setReverseCharge(false); setShipTo(''); setPlaceOfSupply('');
    setChallanNo(''); setChallanDate(''); setPoNo(''); setPoDate(''); setLrNo(''); setEwayNo('');
    setDeliveryMode(''); setItems([{ ...EMPTY_ITEM, id: crypto.randomUUID() }]);
    setDueDate(''); setBankHolderName(''); setBankName(''); setTermsDetail(''); setDocumentNotes(''); setTcsValue(0);
    setExtraDiscount(0); setPaymentType('');
    if (currentShopId) {
      supabase.from('purchases').select('invoice_number').eq('shop_id', currentShopId)
        .not('invoice_number', 'is', null).order('created_at', { ascending: false }).limit(1)
        .then(({ data: latest }) => {
          const numMatch = (latest?.[0]?.invoice_number || '').match(/(\d+)/);
          setInvoiceNumber(numMatch ? String(parseInt(numMatch[1], 10) + 1) : '1');
        });
    }
  };

  const existingDue = Number(suppliers.find(s => s.id === selectedSupplierId)?.outstanding_balance || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShoppingCart className="w-6 h-6 text-primary" />
          <h1 className="text-xl md:text-2xl font-bold">{editPurchaseId ? 'Edit Purchase Invoice' : 'Create Purchase Invoice'}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadPDF}><Download className="w-4 h-4 mr-2" />PDF</Button>
          {!editPurchaseId && (
            <Button variant="outline" size="sm" onClick={handleReset}><RotateCcw className="w-4 h-4 mr-2" />Reset</Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={isPending || isLoadingEdit}>
            {isPending ? 'Saving...' : editPurchaseId ? 'Update' : 'Save Purchase'}
          </Button>
        </div>
      </div>

      {/* Supplier Information + Invoice Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Supplier Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Supplier*</Label>
              <Select value={selectedSupplierId} onValueChange={handleSupplierSelect}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>
                  {suppliers.map(s => (<SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            {existingDue > 0 && (
              <div className="p-2 bg-destructive/10 rounded-lg text-sm text-destructive">
                Existing outstanding: ₹{existingDue.toLocaleString()}
              </div>
            )}
            <div className="grid grid-cols-[120px_1fr] items-start gap-3">
              <Label className="text-sm pt-2">Address</Label>
              <Textarea value={supplierAddress} onChange={e => setSupplierAddress(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Contact Person</Label>
              <Input value={contactPerson} onChange={e => setContactPerson(e.target.value)} placeholder="Contact Person" />
            </div>
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Phone No</Label>
              <Input value={supplierPhone} onChange={e => setSupplierPhone(e.target.value)} placeholder="Phone No" />
            </div>
            {showB2BFeatures && (
              <>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">GSTIN / PAN</Label>
                  <Input value={supplierGstin} onChange={e => setSupplierGstin(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Rev. Charge</Label>
                  <Select value={reverseCharge ? 'Yes' : 'No'} onValueChange={v => setReverseCharge(v === 'Yes')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="No">No</SelectItem><SelectItem value="Yes">Yes</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Ship To</Label>
                  <Input value={shipTo} onChange={e => setShipTo(e.target.value)} placeholder="Delivery address" />
                </div>
                <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                  <Label className="text-sm">Place of Supply*</Label>
                  <Select value={placeOfSupply} onValueChange={setPlaceOfSupply}>
                    <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                    <SelectContent>{INDIAN_STATES.map(s => (<SelectItem key={s} value={s}>{s}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Invoice Detail</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Invoice Type</Label>
              <Select value={invoiceType} onValueChange={setInvoiceType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{INVOICE_TYPES.map(t => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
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
                  <Input value={challanNo} onChange={e => setChallanNo(e.target.value)} />
                  <Label className="text-sm">Challan Date</Label>
                  <Input type="date" value={challanDate} onChange={e => setChallanDate(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr_100px_1fr] items-center gap-3">
                  <Label className="text-sm">P.O. No.</Label>
                  <Input value={poNo} onChange={e => setPoNo(e.target.value)} />
                  <Label className="text-sm">P.O. Date</Label>
                  <Input type="date" value={poDate} onChange={e => setPoDate(e.target.value)} />
                </div>
                <div className="grid grid-cols-[120px_1fr_100px_1fr] items-center gap-3">
                  <Label className="text-sm">L.R. No.</Label>
                  <Input value={lrNo} onChange={e => setLrNo(e.target.value)} />
                  <Label className="text-sm">E-Way No.</Label>
                  <Input value={ewayNo} onChange={e => setEwayNo(e.target.value)} />
                </div>
              </>
            )}
            <div className="grid grid-cols-[120px_1fr] items-center gap-3">
              <Label className="text-sm">Delivery</Label>
              <Select value={deliveryMode} onValueChange={setDeliveryMode}>
                <SelectTrigger><SelectValue placeholder="Select Delivery Mode" /></SelectTrigger>
                <SelectContent>{DELIVERY_MODES.map(m => (<SelectItem key={m} value={m}>{m}</SelectItem>))}</SelectContent>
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
              <button className={`px-3 py-1 text-sm ${discountType === 'Rs' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} onClick={() => setDiscountType('Rs')}>Rs</button>
              <button className={`px-3 py-1 text-sm ${discountType === '%' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} onClick={() => setDiscountType('%')}>%</button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">SR.</TableHead>
                  <TableHead className="min-w-[200px]">PRODUCT</TableHead>
                  {showB2BFeatures && <TableHead className="w-[120px]">HSN/SAC</TableHead>}
                  <TableHead className="w-[80px]">QTY</TableHead>
                  <TableHead className="w-[80px]">UOM</TableHead>
                  <TableHead className="w-[100px]">COST PRICE</TableHead>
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
                        <SelectTrigger className="border-0 shadow-none h-8"><SelectValue placeholder="Select product" /></SelectTrigger>
                        <SelectContent>{products.filter(p => p.is_active !== false).map(p => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}</SelectContent>
                      </Select>
                    </TableCell>
                    {showB2BFeatures && <TableCell><Input value={item.hsn_code} onChange={e => updateItem(index, 'hsn_code', e.target.value)} className="border-0 shadow-none h-8 text-center" /></TableCell>}
                    <TableCell><Input type="number" value={item.quantity || ''} onChange={e => updateItem(index, 'quantity', Number(e.target.value))} className="border-0 shadow-none h-8 text-center" min="0" /></TableCell>
                    <TableCell><Input value={item.uom} onChange={e => updateItem(index, 'uom', e.target.value)} className="border-0 shadow-none h-8 text-center" /></TableCell>
                    <TableCell><Input type="number" value={item.price || ''} onChange={e => updateItem(index, 'price', Number(e.target.value))} className="border-0 shadow-none h-8 text-right" /></TableCell>
                    <TableCell><Input type="number" value={item.discount || ''} onChange={e => updateItem(index, 'discount', Number(e.target.value))} className="border-0 shadow-none h-8 text-center" min="0" /></TableCell>
                    {showB2BFeatures && (
                      <TableCell>
                        <Select value={String(item.tax_rate)} onValueChange={v => updateItem(index, 'tax_rate', Number(v))}>
                          <SelectTrigger className="border-0 shadow-none h-8"><SelectValue /></SelectTrigger>
                          <SelectContent>{[0, 5, 12, 18, 28].map(r => (<SelectItem key={r} value={String(r)}>{r}%</SelectItem>))}</SelectContent>
                        </Select>
                      </TableCell>
                    )}
                    <TableCell className="text-right font-medium">₹{item.total.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeItem(index)} disabled={items.length <= 1}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="bg-accent/30">
                  <TableCell colSpan={showB2BFeatures ? 3 : 2} className="font-bold">Total</TableCell>
                  <TableCell className="text-center font-bold">{items.reduce((s, i) => s + i.quantity, 0)}</TableCell>
                  <TableCell></TableCell>
                  <TableCell></TableCell>
                  <TableCell className="text-center font-bold">{items.reduce((s, i) => s + (discountType === '%' ? i.price * i.quantity * i.discount / 100 : i.discount), 0).toFixed(2)}</TableCell>
                  {showB2BFeatures && <TableCell className="text-center font-bold">{totals.totalTax.toFixed(2)}</TableCell>}
                  <TableCell className="text-right font-bold">₹{totals.totalInvValue.toFixed(2)}</TableCell>
                  <TableCell></TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          <div className="p-4">
            <Button variant="outline" size="sm" onClick={addItem}><Plus className="w-4 h-4 mr-1" /> Add Item</Button>
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
            <CardHeader><CardTitle className="text-base">Terms & Condition / Additional Note</CardTitle></CardHeader>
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
            <CardHeader><CardTitle className="text-base">Document Note / Remarks</CardTitle></CardHeader>
            <CardContent>
              <Textarea value={documentNotes} onChange={e => setDocumentNotes(e.target.value)} rows={3} placeholder="Not Visible on Print" />
              <p className="text-xs text-muted-foreground mt-1">Not Visible on Print</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex justify-between text-sm"><span className="font-medium">Total Taxable</span><span className="font-semibold">₹{totals.totalTaxable.toFixed(2)}</span></div>
            {showB2BFeatures && (
              <>
                <div className="flex justify-between text-sm"><span className="font-medium">Total Tax</span><span className="font-semibold">₹{totals.totalTax.toFixed(2)}</span></div>
                <div className="flex items-center gap-2">
                  <Input value={tcsLabel} onChange={e => setTcsLabel(e.target.value)} className="w-24 h-8" />
                  <Select value={tcsOperator} onValueChange={setTcsOperator}><SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="+">+</SelectItem><SelectItem value="-">-</SelectItem></SelectContent></Select>
                  <Input type="number" value={tcsValue || ''} onChange={e => setTcsValue(Number(e.target.value))} className="flex-1 h-8" />
                  <Select value={tcsType} onValueChange={v => setTcsType(v as '%' | 'Rs')}><SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="%">%</SelectItem><SelectItem value="Rs">Rs</SelectItem></SelectContent></Select>
                </div>
              </>
            )}

            <div className="flex items-center gap-2">
              <span className="text-sm w-24">Discount</span>
              <Select value={extraDiscountOperator} onValueChange={setExtraDiscountOperator}><SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="-">-</SelectItem><SelectItem value="+">+</SelectItem></SelectContent></Select>
              <Input type="number" value={extraDiscount || ''} onChange={e => setExtraDiscount(Number(e.target.value))} className="flex-1 h-8" />
              <Select value={extraDiscountType} onValueChange={v => setExtraDiscountType(v as '%' | 'Rs')}><SelectTrigger className="w-16 h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Rs">Rs</SelectItem><SelectItem value="%">%</SelectItem></SelectContent></Select>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Round Off</span>
              <div className="flex items-center gap-3"><Switch checked={roundOff} onCheckedChange={setRoundOff} /><span className="text-sm font-semibold">{totals.roundOffVal.toFixed(2)}</span></div>
            </div>

            <div className="flex justify-between items-center py-3 px-4 bg-accent/30 rounded-lg">
              <span className="font-bold text-lg">Grand Total</span>
              <span className="font-bold text-lg">₹{totals.grandTotal.toFixed(2)}</span>
            </div>

            <div><p className="text-sm font-medium">Total in words</p><p className="text-sm text-muted-foreground">{numberToWords(Math.abs(totals.grandTotal))}</p></div>

            <div>
              <Label className="text-sm font-medium">Payment Type*</Label>
              <div className="flex gap-2 mt-2 flex-wrap">
                {['CREDIT', 'CASH', 'CHEQUE', 'ONLINE'].map(type => (
                  <Button key={type} variant={paymentType === type ? 'default' : 'outline'} size="sm" onClick={() => setPaymentType(type)}
                    className={paymentType === type ? '' : 'border-primary text-primary hover:bg-primary/10'}>{type}</Button>
                ))}
              </div>
            </div>

            <Button className="w-full" size="lg" onClick={handleSave} disabled={isPending}>
              {isPending ? 'Saving...' : editPurchaseId ? 'Update Purchase' : 'Save Purchase'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreatePurchaseInvoice;
