import React, { useState, useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useProducts, useCreateSale } from '@/hooks/useShopData';
import { useBusinessType } from '@/hooks/useBusinessType';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import ProductGrid from '@/components/billing/ProductGrid';
import CartSection from '@/components/billing/CartSection';
import InvoiceConfirmationModal from '@/components/billing/InvoiceConfirmationModal';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';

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

const Billing: React.FC = () => {
  const { t } = useLanguage();
  const { userRoles, currentShopId } = useAuth();
  const { showB2BFeatures, showB2CFeatures } = useBusinessType();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  // Invoice modal state
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [lastSaleData, setLastSaleData] = useState<any>(null);
  const [lastCartItems, setLastCartItems] = useState<CartItem[]>([]);
  const [lastPaidAmount, setLastPaidAmount] = useState(0);
  const [lastDueAmount, setLastDueAmount] = useState(0);
  const [lastCustomer, setLastCustomer] = useState<Customer | null>(null);
  
  const { data: products = [], isLoading } = useProducts();
  const createSale = useCreateSale();
  
  const currentShop = userRoles.find(r => r.shop_id === currentShopId)?.shop;

  // Get unique categories from products
  const categories = ['all', ...new Set(products.map(p => (p.categories as any)?.name).filter(Boolean))];

  const addToCart = (product: typeof products[0]) => {
    if (product.stock <= 0) {
      toast.error('Product is out of stock');
      return;
    }
    
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error('Not enough stock');
          return prev;
        }
        return prev.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { 
        id: product.id, 
        name: product.name, 
        price: Number(product.price), 
        quantity: 1,
        stock: product.stock,
        tax_rate: Number(product.tax_rate || 0),
      }];
    });
  };

  // Barcode scan handler — find product by barcode or SKU and add to cart
  const handleBarcodeScan = useCallback((barcode: string) => {
    const product = products.find(
      p => p.barcode === barcode || p.sku === barcode
    );
    if (product) {
      addToCart(product);
      toast.success(`Added: ${product.name}`);
    } else {
      toast.error(`No product found for barcode: ${barcode}`);
    }
  }, [products]);

  // USB/Bluetooth scanner hook — listens for rapid keyboard input
  useBarcodeScanner(handleBarcodeScan, !isLoading);

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQuantity = item.quantity + delta;
        if (newQuantity <= 0) return item;
        if (newQuantity > item.stock) {
          toast.error('Not enough stock');
          return item;
        }
        return { ...item, quantity: newQuantity };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discountAmount = (subtotal * discount) / 100;
  const tax = cart.reduce((sum, item) => {
    const itemSubtotal = item.price * item.quantity;
    const itemDiscountShare = subtotal > 0 ? (itemSubtotal / subtotal) * discountAmount : 0;
    return sum + (itemSubtotal - itemDiscountShare) * (item.tax_rate / 100);
  }, 0);
  const total = subtotal - discountAmount + tax;

  const handleCheckout = async (paymentMethod: string, paidAmount: number, dueAmount: number) => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    if (dueAmount > 0 && !selectedCustomer) {
      toast.error('Please select a customer to record due amount');
      return;
    }

    try {
      // Save cart items before clearing for the invoice modal
      const cartItemsSnapshot = [...cart];
      const customerSnapshot = selectedCustomer;
      
      const saleResult = await createSale.mutateAsync({
        customer_id: selectedCustomer?.id,
        items: cart.map(item => {
          const itemSubtotal = item.price * item.quantity;
          const itemDiscountShare = subtotal > 0 ? (itemSubtotal / subtotal) * discountAmount : 0;
          const itemTax = (itemSubtotal - itemDiscountShare) * (item.tax_rate / 100);
          return {
            product_id: item.id,
            product_name: item.name,
            quantity: item.quantity,
            unit_price: item.price,
            discount: 0,
            tax_amount: itemTax,
            total: itemSubtotal,
          };
        }),
        subtotal,
        discount_amount: discountAmount,
        tax_amount: tax,
        total_amount: total,
        paid_amount: paidAmount,
        due_amount: dueAmount,
        payment_method: paymentMethod,
        payment_status: dueAmount > 0 ? 'partial' : 'paid',
      });
      
      // Set invoice modal data
      setLastSaleData(saleResult);
      setLastCartItems(cartItemsSnapshot);
      setLastPaidAmount(paidAmount);
      setLastDueAmount(dueAmount);
      setLastCustomer(customerSnapshot);
      setShowInvoiceModal(true);
      
      // Clear cart state
      setCart([]);
      setDiscount(0);
      setSelectedCustomer(null);
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-12rem)]">
        <div className="lg:col-span-2 space-y-4 overflow-y-auto">
          <Skeleton className="h-10 w-full max-w-md" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        </div>
        <Skeleton className="h-full rounded-xl" />
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-[calc(100vh-12rem)]">
        <ProductGrid
          products={products}
          searchTerm={searchTerm}
          selectedCategory={selectedCategory}
          categories={categories}
          onSearchChange={setSearchTerm}
          onCategoryChange={setSelectedCategory}
          onAddToCart={addToCart}
          onBarcodeScan={handleBarcodeScan}
        />

        <CartSection
          cart={cart}
          discount={discount}
          selectedCustomer={selectedCustomer}
          isPending={createSale.isPending}
          shop={currentShop ? { name: currentShop.name, upi_id: (currentShop as any).upi_id } : null}
          onUpdateQuantity={updateQuantity}
          onRemoveFromCart={removeFromCart}
          onDiscountChange={setDiscount}
          onSelectCustomer={setSelectedCustomer}
          onCheckout={handleCheckout}
          t={t}
          showB2BFeatures={showB2BFeatures}
          showB2CFeatures={showB2CFeatures}
        />
      </div>

      <InvoiceConfirmationModal
        open={showInvoiceModal}
        onOpenChange={setShowInvoiceModal}
        saleData={lastSaleData}
        cartItems={lastCartItems}
        customer={lastCustomer}
        shop={currentShop || null}
        paidAmount={lastPaidAmount}
        dueAmount={lastDueAmount}
        showB2BFeatures={showB2BFeatures}
      />
    </>
  );
};

export default Billing;
