import React, { useState, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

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
  customer_id: string | null;
  total_amount: number;
  subtotal: number;
  tax_amount: number | null;
  customers: { id: string; name: string } | null;
  sale_items: SaleItem[];
}

interface ReturnItem {
  sale_item_id: string;
  product_id: string;
  product_name: string;
  max_quantity: number;
  return_quantity: number;
  unit_price: number;
  tax_per_unit: number;
  selected: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sale: Sale | null;
}

const SalesReturnModal: React.FC<Props> = ({ open, onOpenChange, sale }) => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [refundMethod, setRefundMethod] = useState('credit');

  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);

  // Initialize items when sale changes
  React.useEffect(() => {
    if (sale) {
      setReturnItems(sale.sale_items.map(item => ({
        sale_item_id: item.id,
        product_id: item.product_id,
        product_name: item.product_name,
        max_quantity: item.quantity,
        return_quantity: item.quantity,
        unit_price: Number(item.unit_price),
        tax_per_unit: item.quantity > 0 ? Number(item.tax_amount || 0) / item.quantity : 0,
        selected: true,
      })));
      setReason('');
      setNotes('');
      setRefundMethod('credit');
    }
  }, [sale]);

  const toggleItem = (idx: number) => {
    setReturnItems(prev => prev.map((item, i) => i === idx ? { ...item, selected: !item.selected } : item));
  };

  const updateQuantity = (idx: number, qty: number) => {
    setReturnItems(prev => prev.map((item, i) =>
      i === idx ? { ...item, return_quantity: Math.min(Math.max(1, qty), item.max_quantity) } : item
    ));
  };

  const selectedItems = returnItems.filter(i => i.selected && i.return_quantity > 0);

  const totals = useMemo(() => {
    const subtotal = selectedItems.reduce((sum, i) => sum + i.unit_price * i.return_quantity, 0);
    const tax = selectedItems.reduce((sum, i) => sum + i.tax_per_unit * i.return_quantity, 0);
    return { subtotal, tax, total: subtotal + tax };
  }, [selectedItems]);

  const handleSubmit = async () => {
    if (!sale || !currentShopId || !user) return;
    if (selectedItems.length === 0) { toast.error('Select at least one item to return'); return; }

    setIsPending(true);
    try {
      // Generate credit note number
      const { data: lastReturn } = await supabase
        .from('sales_returns')
        .select('credit_note_number')
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false })
        .limit(1);

      const lastNum = lastReturn?.[0]?.credit_note_number?.match(/(\d+)/);
      const nextNum = lastNum ? parseInt(lastNum[1], 10) + 1 : 1;
      const creditNoteNumber = `CN-${nextNum}`;

      // Insert sales return
      const { data: returnData, error: returnError } = await supabase
        .from('sales_returns')
        .insert({
          shop_id: currentShopId,
          sale_id: sale.id,
          customer_id: sale.customer_id,
          user_id: user.id,
          credit_note_number: creditNoteNumber,
          subtotal: totals.subtotal,
          tax_amount: totals.tax,
          total_amount: totals.total,
          refund_method: refundMethod,
          reason,
          notes,
        })
        .select()
        .single();

      if (returnError) throw returnError;

      // Insert return items
      const returnItemsPayload = selectedItems.map(item => ({
        return_id: returnData.id,
        sale_item_id: item.sale_item_id,
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.return_quantity,
        unit_price: item.unit_price,
        tax_amount: item.tax_per_unit * item.return_quantity,
        total: item.unit_price * item.return_quantity + item.tax_per_unit * item.return_quantity,
      }));

      const { error: itemsError } = await supabase
        .from('sales_return_items')
        .insert(returnItemsPayload);
      if (itemsError) throw itemsError;

      // Restore stock for returned items
      for (const item of selectedItems) {
        const { data: product } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock: product.stock + item.return_quantity }).eq('id', item.product_id);
        }
      }

      // Adjust customer balance based on refund method
      if (sale.customer_id && refundMethod === 'credit') {
        const { data: customer } = await supabase
          .from('customers')
          .select('outstanding_balance')
          .eq('id', sale.customer_id)
          .single();
        if (customer) {
          const newBalance = Number(customer.outstanding_balance || 0) - totals.total;
          await supabase.from('customers').update({ outstanding_balance: newBalance }).eq('id', sale.customer_id);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['sales-returns'] });

      toast.success(`Credit note ${creditNoteNumber} created — ₹${totals.total.toLocaleString()} refunded`);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to process return');
    } finally {
      setIsPending(false);
    }
  };

  if (!sale) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Sales Return — {sale.invoice_number || `#${sale.id.slice(0, 8)}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {sale.customers && (
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Customer</p>
              <p className="font-medium">{sale.customers.name}</p>
            </div>
          )}

          {/* Item Selection */}
          <div>
            <Label className="text-sm font-medium">Select Items to Return</Label>
            <div className="mt-2 border rounded-lg divide-y">
              {returnItems.map((item, idx) => (
                <div key={item.sale_item_id} className="flex items-center gap-3 p-3">
                  <Checkbox
                    checked={item.selected}
                    onCheckedChange={() => toggleItem(idx)}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.product_name}</p>
                    <p className="text-xs text-muted-foreground">₹{item.unit_price.toLocaleString()} × max {item.max_quantity}</p>
                  </div>
                  <Input
                    type="number"
                    min={1}
                    max={item.max_quantity}
                    value={item.return_quantity}
                    onChange={(e) => updateQuantity(idx, parseInt(e.target.value) || 1)}
                    className="w-20 text-center"
                    disabled={!item.selected}
                  />
                  <span className="text-sm font-medium w-24 text-right">
                    ₹{(item.selected ? (item.unit_price * item.return_quantity + item.tax_per_unit * item.return_quantity) : 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Refund Method */}
          <div>
            <Label className="text-sm">Refund Method</Label>
            <Select value={refundMethod} onValueChange={setRefundMethod}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="credit">Adjust Customer Balance</SelectItem>
                <SelectItem value="cash">Cash Refund</SelectItem>
                <SelectItem value="upi">UPI Refund</SelectItem>
                <SelectItem value="card">Card Refund</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Reason */}
          <div>
            <Label className="text-sm">Reason for Return</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Defective product, wrong item..."
              rows={2}
              className="mt-1"
            />
          </div>

          {/* Notes */}
          <div>
            <Label className="text-sm">Additional Notes</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="mt-1"
            />
          </div>

          {/* Totals */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>₹{totals.subtotal.toLocaleString()}</span>
            </div>
            {totals.tax > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax</span>
                <span>₹{totals.tax.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
              <span>Refund Total</span>
              <span className="text-destructive">₹{totals.total.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isPending || selectedItems.length === 0}>
            {isPending ? 'Processing...' : 'Create Credit Note'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SalesReturnModal;
