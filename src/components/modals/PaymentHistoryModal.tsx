import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePaymentHistory } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Banknote, CreditCard, Smartphone, ArrowDownRight, Calendar } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

type Customer = {
  id: string;
  name: string;
  outstanding_balance?: number | null;
};

interface PaymentHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
}

const PaymentMethodIcon = ({ method }: { method: string }) => {
  switch (method) {
    case 'cash':
      return <Banknote className="w-4 h-4" />;
    case 'upi':
      return <Smartphone className="w-4 h-4" />;
    case 'card':
      return <CreditCard className="w-4 h-4" />;
    default:
      return <Banknote className="w-4 h-4" />;
  }
};

const PaymentHistoryModal: React.FC<PaymentHistoryModalProps> = ({
  open,
  onOpenChange,
  customer,
}) => {
  const { data: payments = [], isLoading } = usePaymentHistory(customer?.id);

  const outstandingBalance = Number(customer?.outstanding_balance || 0);
  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payment History</DialogTitle>
          <DialogDescription>
            Payment records for {customer?.name}
          </DialogDescription>
        </DialogHeader>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-primary/10 rounded-lg p-3 text-center">
            <p className="text-xs text-muted-foreground mb-1">Total Collected</p>
            <p className="text-xl font-bold text-primary">
              ₹{totalCollected.toLocaleString()}
            </p>
          </div>
          <div className={`rounded-lg p-3 text-center ${outstandingBalance > 0 ? 'bg-destructive/10' : 'bg-primary/10'}`}>
            <p className="text-xs text-muted-foreground mb-1">Current Due</p>
            <p className={`text-xl font-bold ${outstandingBalance > 0 ? 'text-destructive' : 'text-primary'}`}>
              ₹{outstandingBalance.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Payment History List */}
        <ScrollArea className="h-[300px] pr-4">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-lg" />
              ))}
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
                <Banknote className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">No payment history yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="bg-card border border-border rounded-lg p-4"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <PaymentMethodIcon method={payment.payment_method} />
                      </div>
                      <div>
                        <p className="font-semibold text-primary">
                          +₹{Number(payment.amount).toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground capitalize">
                          {payment.payment_method}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(payment.created_at), 'dd MMM yyyy')}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(payment.created_at), 'hh:mm a')}
                      </p>
                    </div>
                  </div>
                  
                  {/* Balance Change */}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1">
                    <ArrowDownRight className="w-3 h-3" />
                    <span>
                      ₹{Number(payment.balance_before).toLocaleString()} → ₹{Number(payment.balance_after).toLocaleString()}
                    </span>
                  </div>
                  
                  {payment.notes && (
                    <p className="text-sm text-muted-foreground mt-2 italic">
                      "{payment.notes}"
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentHistoryModal;
