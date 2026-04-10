import React, { useState } from 'react';
import { CreditCard, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CardPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  onConfirmPayment: (referenceNumber: string) => void;
  isPending: boolean;
}

const CardPaymentModal: React.FC<CardPaymentModalProps> = ({
  open,
  onOpenChange,
  amount,
  onConfirmPayment,
  isPending,
}) => {
  const [referenceNumber, setReferenceNumber] = useState('');

  const handleConfirm = () => {
    onConfirmPayment(referenceNumber);
    setReferenceNumber('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            Card Payment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Amount Display */}
          <div className="text-center bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">Amount to Charge</p>
            <p className="text-3xl font-bold text-primary">₹{amount.toFixed(2)}</p>
          </div>

          {/* Instructions */}
          <div className="bg-muted/30 rounded-lg p-4 space-y-2">
            <p className="text-sm font-medium">Steps:</p>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Swipe/tap/insert the customer's card on your POS terminal</li>
              <li>Enter the amount ₹{amount.toFixed(2)} on the terminal</li>
              <li>Wait for approval confirmation</li>
              <li>Enter the reference number below (optional)</li>
              <li>Click "Payment Received" to complete the sale</li>
            </ol>
          </div>

          {/* Reference Number */}
          <div className="space-y-2">
            <Label htmlFor="ref-number" className="text-sm">
              Reference / Approval Number (optional)
            </Label>
            <Input
              id="ref-number"
              placeholder="e.g. 123456"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
            />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isPending}
              className="gap-2"
            >
              <Check className="w-4 h-4" />
              {isPending ? 'Processing...' : 'Payment Received'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CardPaymentModal;
