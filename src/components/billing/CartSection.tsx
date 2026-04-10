import React, { useState, useEffect } from 'react';
import { Plus, Minus, Trash2, Banknote, Smartphone, CreditCard, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import CustomerSelector from './CustomerSelector';
import UpiPaymentModal from './UpiPaymentModal';
import CardPaymentModal from './CardPaymentModal';

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
  tax_rate: number;
}

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  outstanding_balance?: number | null;
}

interface ShopInfo {
  name: string;
  upi_id?: string | null;
}

interface CartSectionProps {
  cart: CartItem[];
  discount: number;
  selectedCustomer: Customer | null;
  isPending: boolean;
  shop: ShopInfo | null;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveFromCart: (id: string) => void;
  onDiscountChange: (discount: number) => void;
  onSelectCustomer: (customer: Customer | null) => void;
  onCheckout: (paymentMethod: string, paidAmount: number, dueAmount: number) => void;
  t: (key: string) => string;
  showB2BFeatures?: boolean;
  showB2CFeatures?: boolean;
}

const CartSection: React.FC<CartSectionProps> = ({
  cart,
  discount,
  selectedCustomer,
  isPending,
  shop,
  onUpdateQuantity,
  onRemoveFromCart,
  onDiscountChange,
  onSelectCustomer,
  onCheckout,
  t,
  showB2BFeatures = true,
  showB2CFeatures = true,
}) => {
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discountAmount = (subtotal * discount) / 100;
  const tax = cart.reduce((sum, item) => {
    const itemSubtotal = item.price * item.quantity;
    const itemDiscountShare = subtotal > 0 ? (itemSubtotal / subtotal) * discountAmount : 0;
    return sum + (itemSubtotal - itemDiscountShare) * (item.tax_rate / 100);
  }, 0);
  const total = subtotal - discountAmount + tax;

  // Check if mixed GST rates
  const uniqueRates = [...new Set(cart.map(item => item.tax_rate))];
  const hasMixedRates = uniqueRates.length > 1;

  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [showUpiModal, setShowUpiModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const dueAmount = Math.max(0, total - paidAmount);

  // Reset paid amount when cart changes
  useEffect(() => {
    setPaidAmount(total);
  }, [total]);

  const canCheckout = cart.length > 0 && !isPending && !(dueAmount > 0 && !selectedCustomer);

  const handleCheckout = (paymentMethod: string) => {
    onCheckout(paymentMethod, paidAmount, dueAmount);
  };

  const handleUpiClick = () => {
    if (!canCheckout) return;
    setShowUpiModal(true);
  };

  const handleCardClick = () => {
    if (!canCheckout) return;
    setShowCardModal(true);
  };

  const handleUpiConfirm = () => {
    setShowUpiModal(false);
    handleCheckout('upi');
  };

  const handleCardConfirm = (referenceNumber: string) => {
    setShowCardModal(false);
    handleCheckout('card');
  };

  const existingDue = Number(selectedCustomer?.outstanding_balance || 0);

  return (
    <div className="bg-card rounded-xl border border-border/50 flex flex-col h-full">
      {/* Cart Header */}
      <div className="p-4 border-b border-border/50">
        <h2 className="font-semibold text-lg mb-3">{t('currentSale')}</h2>
        <CustomerSelector
          selectedCustomer={selectedCustomer}
          onSelectCustomer={onSelectCustomer}
        />
        {selectedCustomer && existingDue > 0 && (
          <div className="mt-2 p-2 bg-destructive/10 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-destructive" />
            <span className="text-sm text-destructive">
              Existing due: ₹{existingDue.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-auto p-4 space-y-3">
        {cart.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>Cart is empty</p>
            <p className="text-sm">Add products to start billing</p>
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <div className="flex-1">
                <p className="font-medium text-sm">{item.name}</p>
                <p className="text-sm text-muted-foreground">
                  ₹{item.price} × {item.quantity}
                  {showB2BFeatures && item.tax_rate > 0 && <span className="ml-1 text-xs opacity-70">(GST {item.tax_rate}%)</span>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onUpdateQuantity(item.id, -1)}
                >
                  <Minus className="w-3 h-3" />
                </Button>
                <span className="w-8 text-center font-medium">{item.quantity}</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onUpdateQuantity(item.id, 1)}
                >
                  <Plus className="w-3 h-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive"
                  onClick={() => onRemoveFromCart(item.id)}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Cart Footer */}
      <div className="p-4 border-t border-border/50 space-y-4">
        {/* Discount */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Discount %</span>
          <Input
            type="number"
            value={discount}
            onChange={(e) => onDiscountChange(Math.min(100, Math.max(0, Number(e.target.value))))}
            className="w-20 h-8 text-center"
            min="0"
            max="100"
          />
        </div>

        {/* Totals */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>₹{subtotal.toLocaleString()}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount ({discount}%)</span>
              <span>-₹{discountAmount.toLocaleString()}</span>
            </div>
          )}
          {showB2BFeatures && (
            <>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  GST {!hasMixedRates && cart.length > 0 ? `(${uniqueRates[0]}%)` : '(Mixed rates)'}
                </span>
                <span>₹{tax.toFixed(2)}</span>
              </div>
              {hasMixedRates && (
                <div className="pl-2 space-y-1">
                  {uniqueRates.map(rate => {
                    const rateTax = cart
                      .filter(item => item.tax_rate === rate)
                      .reduce((sum, item) => {
                        const itemSub = item.price * item.quantity;
                        const itemDisc = subtotal > 0 ? (itemSub / subtotal) * discountAmount : 0;
                        return sum + (itemSub - itemDisc) * (rate / 100);
                      }, 0);
                    return (
                      <div key={rate} className="flex justify-between text-xs text-muted-foreground">
                        <span>GST {rate}%</span>
                        <span>₹{rateTax.toFixed(2)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          {!showB2BFeatures && tax > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span>₹{tax.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-lg pt-2 border-t border-border">
            <span>Total</span>
            <span>₹{total.toFixed(2)}</span>
          </div>
        </div>

        {/* Paid Amount Input */}
        <div className="space-y-2 pt-2 border-t border-border">
          <div className="flex items-center justify-between">
            <Label htmlFor="paid-amount" className="text-sm">Paid Amount</Label>
            <Input
              id="paid-amount"
              type="number"
              value={paidAmount}
              onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value)))}
              className="w-32 h-8 text-right"
              min="0"
              max={total}
            />
          </div>
          {dueAmount > 0 && (
            <div className="flex justify-between text-destructive font-medium">
              <span>Due Amount</span>
              <span>₹{dueAmount.toFixed(2)}</span>
            </div>
          )}
          {dueAmount > 0 && !selectedCustomer && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              Select a customer to record due amount
            </p>
          )}
        </div>

        {/* Payment Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="outline"
            className="flex-col h-auto py-3"
            onClick={() => handleCheckout('cash')}
            disabled={!canCheckout}
          >
            <Banknote className="w-5 h-5 mb-1" />
            <span className="text-xs">Cash</span>
          </Button>
          <Button
            variant="outline"
            className="flex-col h-auto py-3"
            onClick={handleUpiClick}
            disabled={!canCheckout}
          >
            <Smartphone className="w-5 h-5 mb-1" />
            <span className="text-xs">UPI</span>
          </Button>
          <Button
            variant="outline"
            className="flex-col h-auto py-3"
            onClick={handleCardClick}
            disabled={!canCheckout}
          >
            <CreditCard className="w-5 h-5 mb-1" />
            <span className="text-xs">Card</span>
          </Button>
        </div>

        <Button 
          className="w-full" 
          size="lg"
          onClick={() => handleCheckout('cash')}
          disabled={!canCheckout}
        >
          {isPending ? 'Processing...' : dueAmount > 0 
            ? `Checkout (Due: ₹${dueAmount.toFixed(2)})` 
            : `Checkout ₹${total.toFixed(2)}`}
        </Button>
      </div>

      {/* Payment Modals */}
      <UpiPaymentModal
        open={showUpiModal}
        onOpenChange={setShowUpiModal}
        amount={paidAmount}
        shopName={shop?.name || 'Shop'}
        upiId={shop?.upi_id || null}
        onConfirmPayment={handleUpiConfirm}
        isPending={isPending}
      />
      <CardPaymentModal
        open={showCardModal}
        onOpenChange={setShowCardModal}
        amount={paidAmount}
        onConfirmPayment={handleCardConfirm}
        isPending={isPending}
      />
    </div>
  );
};

export default CartSection;
