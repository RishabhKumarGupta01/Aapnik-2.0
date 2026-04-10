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
  supplier_id: string | null;
  total_amount: number;
  subtotal: number;
  tax_amount: number | null;
  suppliers: { id: string; name: string } | null;
  purchase_items: PurchaseItem[];
}

interface ReturnItem {
  purchase_item_id: string;
  product_id: string;
  product_name: string;
  max_quantity: number;
  return_quantity: number;
  unit_price: number;
  selected: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchase: Purchase | null;
}

const PurchaseReturnModal: React.FC<Props> = ({ open, onOpenChange, purchase }) => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [refundMethod, setRefundMethod] = useState('credit');
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);

  React.useEffect(() => {
    if (purchase) {
      setReturnItems(purchase.purchase_items.map(item => ({
        purchase_item_id: item.id,
        product_id: item.product_id,
        product_name: item.product_name,
        max_quantity: item.quantity,
        return_quantity: item.quantity,
        unit_price: Number(item.unit_price),
        selected: true,
      })));
      setReason('');
      setNotes('');
      setRefundMethod('credit');
    }
  }, [purchase]);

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
    return { subtotal, total: subtotal };
  }, [selectedItems]);

  const handleSubmit = async () => {
    if (!purchase || !currentShopId || !user) return;
    if (selectedItems.length === 0) { toast.error('Select at least one item to return'); return; }

    setIsPending(true);
    try {
      const { data: lastReturn } = await supabase
        .from('purchase_returns')
        .select('debit_note_number')
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false })
        .limit(1);

      const lastNum = lastReturn?.[0]?.debit_note_number?.match(/(\d+)/);
      const nextNum = lastNum ? parseInt(lastNum[1], 10) + 1 : 1;
      const debitNoteNumber = `DN-${nextNum}`;

      const { data: returnData, error: returnError } = await supabase
        .from('purchase_returns')
        .insert({
          shop_id: currentShopId,
          purchase_id: purchase.id,
          supplier_id: purchase.supplier_id,
          user_id: user.id,
          debit_note_number: debitNoteNumber,
          subtotal: totals.subtotal,
          tax_amount: 0,
          total_amount: totals.total,
          refund_method: refundMethod,
          reason,
          notes,
        })
        .select()
        .single();

      if (returnError) throw returnError;

      const returnItemsPayload = selectedItems.map(item => ({
        return_id: returnData.id,
        purchase_item_id: item.purchase_item_id,
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.return_quantity,
        unit_price: item.unit_price,
        tax_amount: 0,
        total: item.unit_price * item.return_quantity,
      }));

      const { error: itemsError } = await supabase
        .from('purchase_return_items')
        .insert(returnItemsPayload);
      if (itemsError) throw itemsError;

      // Reduce stock for returned items
      for (const item of selectedItems) {
        const { data: product } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
        if (product) {
          await supabase.from('products').update({ stock: Math.max(0, product.stock - item.return_quantity) }).eq('id', item.product_id);
        }
      }

      // Adjust supplier balance
      if (purchase.supplier_id && refundMethod === 'credit') {
        const { data: supplier } = await supabase
          .from('suppliers')
          .select('outstanding_balance')
          .eq('id', purchase.supplier_id)
          .single();
        if (supplier) {
          const newBalance = Number(supplier.outstanding_balance || 0) - totals.total;
          await supabase.from('suppliers').update({ outstanding_balance: newBalance }).eq('id', purchase.supplier_id);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-returns'] });

      toast.success(`Debit note ${debitNoteNumber} created — ₹${totals.total.toLocaleString()} refunded`);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to process return');
    } finally {
      setIsPending(false);
    }
  };

  if (!purchase) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Purchase Return — {purchase.invoice_number || `#${purchase.id.slice(0, 8)}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {purchase.suppliers && (
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Supplier</p>
              <p className="font-medium">{purchase.suppliers.name}</p>
            </div>
          )}

          <div>
            <Label className="text-sm font-medium">Select Items to Return</Label>
            <div className="mt-2 border rounded-lg divide-y">
              {returnItems.map((item, idx) => (
                <div key={item.purchase_item_id} className="flex items-center gap-3 p-3">
                  <Checkbox checked={item.selected} onCheckedChange={() => toggleItem(idx)} />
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
                    ₹{(item.selected ? item.unit_price * item.return_quantity : 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-sm">Refund Method</Label>
            <Select value={refundMethod} onValueChange={setRefundMethod}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="credit">Adjust Supplier Balance</SelectItem>
                <SelectItem value="cash">Cash Refund</SelectItem>
                <SelectItem value="upi">UPI Refund</SelectItem>
                <SelectItem value="card">Card Refund</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-sm">Reason for Return</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Defective goods, wrong items..." rows={2} className="mt-1" />
          </div>

          <div>
            <Label className="text-sm">Additional Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" className="mt-1" />
          </div>

          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between font-semibold text-base">
              <span>Refund Total</span>
              <span className="text-destructive">₹{totals.total.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isPending || selectedItems.length === 0}>
            {isPending ? 'Processing...' : 'Create Debit Note'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PurchaseReturnModal;
