import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Smartphone, Timer } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface UpiPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  shopName: string;
  upiId: string | null;
  onConfirmPayment: () => void;
  isPending: boolean;
}

const UpiPaymentModal: React.FC<UpiPaymentModalProps> = ({
  open,
  onOpenChange,
  amount,
  shopName,
  upiId,
  onConfirmPayment,
  isPending,
}) => {
  const [countdown, setCountdown] = useState(300); // 5 minutes

  useEffect(() => {
    if (!open) {
      setCountdown(300);
      return;
    }
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open]);

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;

  const upiUrl = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shopName)}&am=${amount.toFixed(2)}&cu=INR`
    : '';

  const copyUpiId = () => {
    if (upiId) {
      navigator.clipboard.writeText(upiId);
      toast.success('UPI ID copied!');
    }
  };

  if (!upiId) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              UPI Payment
            </DialogTitle>
          </DialogHeader>
          <div className="text-center py-8 space-y-4">
            <p className="text-muted-foreground">
              No UPI ID configured. Please add your UPI ID in Settings → Store Profile to enable UPI payments.
            </p>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-primary" />
            UPI Payment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Amount Display */}
          <div className="text-center bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">Amount to Pay</p>
            <p className="text-3xl font-bold text-primary">₹{amount.toFixed(2)}</p>
          </div>

          {/* QR Code */}
          <div className="flex justify-center">
            <div className="bg-white p-4 rounded-xl shadow-sm border">
              <QRCodeSVG
                value={upiUrl}
                size={200}
                level="H"
                includeMargin
              />
            </div>
          </div>

          {/* UPI ID */}
          <div className="flex items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">UPI ID:</span>
            <code className="text-sm font-mono bg-muted px-2 py-1 rounded">{upiId}</code>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={copyUpiId}>
              <Copy className="w-3 h-3" />
            </Button>
          </div>

          {/* Timer */}
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Timer className="w-4 h-4" />
            <span className="text-sm">
              {countdown > 0
                ? `Expires in ${minutes}:${seconds.toString().padStart(2, '0')}`
                : 'QR expired – close and retry'}
            </span>
          </div>

          {/* Instructions */}
          <p className="text-xs text-center text-muted-foreground">
            Ask the customer to scan this QR code with any UPI app. Confirm once payment is received.
          </p>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={onConfirmPayment}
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

export default UpiPaymentModal;
