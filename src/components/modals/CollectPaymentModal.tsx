import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCollectPayment } from '@/hooks/useShopData';
import { toast } from 'sonner';
import { Banknote, CreditCard, Smartphone } from 'lucide-react';

type Customer = {
  id: string;
  name: string;
  outstanding_balance?: number | null;
};

interface CollectPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
}

const CollectPaymentModal: React.FC<CollectPaymentModalProps> = ({
  open,
  onOpenChange,
  customer,
}) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  
  const { mutate: collectPayment, isPending } = useCollectPayment();

  const outstandingBalance = Number(customer?.outstanding_balance || 0);

  useEffect(() => {
    if (open) {
      setAmount('');
      setPaymentMethod('cash');
      setNotes('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const paymentAmount = parseFloat(amount);
    
    if (!paymentAmount || paymentAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    
    if (paymentAmount > outstandingBalance) {
      toast.error('Payment amount cannot exceed outstanding balance');
      return;
    }
    
    if (!customer) return;
    
    collectPayment(
      {
        customerId: customer.id,
        amount: paymentAmount,
        paymentMethod,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  const handlePayFull = () => {
    setAmount(outstandingBalance.toString());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Collect Payment</DialogTitle>
          <DialogDescription>
            Collect due payment from {customer?.name}
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Outstanding Balance Display */}
          <div className="bg-destructive/10 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground mb-1">Outstanding Balance</p>
            <p className="text-2xl font-bold text-destructive">
              ₹{outstandingBalance.toLocaleString()}
            </p>
          </div>

          {/* Amount Input */}
          <div className="space-y-2">
            <Label htmlFor="amount">Payment Amount *</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  max={outstandingBalance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="pl-8"
                  placeholder="0.00"
                  required
                />
              </div>
              <Button 
                type="button" 
                variant="outline" 
                onClick={handlePayFull}
                className="whitespace-nowrap"
              >
                Pay Full
              </Button>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <Label>Payment Method</Label>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant={paymentMethod === 'cash' ? 'default' : 'outline'}
                className="flex flex-col gap-1 h-auto py-3"
                onClick={() => setPaymentMethod('cash')}
              >
                <Banknote className="w-5 h-5" />
                <span className="text-xs">Cash</span>
              </Button>
              <Button
                type="button"
                variant={paymentMethod === 'upi' ? 'default' : 'outline'}
                className="flex flex-col gap-1 h-auto py-3"
                onClick={() => setPaymentMethod('upi')}
              >
                <Smartphone className="w-5 h-5" />
                <span className="text-xs">UPI</span>
              </Button>
              <Button
                type="button"
                variant={paymentMethod === 'card' ? 'default' : 'outline'}
                className="flex flex-col gap-1 h-auto py-3"
                onClick={() => setPaymentMethod('card')}
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-xs">Card</span>
              </Button>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this payment..."
              rows={2}
            />
          </div>

          {/* Remaining Balance Preview */}
          {amount && parseFloat(amount) > 0 && (
            <div className="bg-muted/50 rounded-lg p-3 text-center">
              <p className="text-sm text-muted-foreground">After Payment</p>
              <p className="text-lg font-semibold">
                {outstandingBalance - parseFloat(amount) <= 0 ? (
                  <span className="text-primary">Fully Paid</span>
                ) : (
                  <span>₹{(outstandingBalance - parseFloat(amount)).toLocaleString()} remaining</span>
                )}
              </p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Processing...' : 'Collect Payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CollectPaymentModal;
