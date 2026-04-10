import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

// Products
export const useProducts = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['products', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          categories:category_id (
            id,
            name
          )
        `)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

export const useCreateProduct = () => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (product: {
      name: string;
      price: number;
      stock: number;
      category_id?: string;
      sku?: string;
      barcode?: string;
      cost_price?: number;
      min_stock?: number;
      unit?: string;
      tax_rate?: number;
      hsn_code?: string;
      description?: string;
    }) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      // Server-side subscription limit check
      const { data: limitCheck, error: limitError } = await supabase.rpc('check_subscription_limit', {
        _shop_id: currentShopId,
        _feature_key: 'maxProducts',
      });
      
      if (limitError) {
        console.warn('Subscription check failed, proceeding:', limitError.message);
      } else if (limitCheck) {
        const check = limitCheck as unknown as { allowed: boolean; reason?: string };
        if (!check.allowed) {
          throw new Error(check.reason || 'Product limit reached. Please upgrade your plan.');
        }
      }
      
      const { data, error } = await supabase
        .from('products')
        .insert({
          ...product,
          shop_id: currentShopId,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', currentShopId] });
      toast.success('Product added successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useUpdateProduct = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (product: {
      id: string;
      name?: string;
      price?: number;
      stock?: number;
      category_id?: string;
      sku?: string;
      barcode?: string;
      cost_price?: number;
      min_stock?: number;
      unit?: string;
      tax_rate?: number;
      hsn_code?: string;
      description?: string;
    }) => {
      const { id, ...updateData } = product;
      
      const { data, error } = await supabase
        .from('products')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', currentShopId] });
      toast.success('Product updated successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteProduct = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', currentShopId] });
      toast.success('Product deleted successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Customers
export const useCustomers = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['customers', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

export const useCreateCustomer = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (customer: {
      name: string;
      phone?: string;
      email?: string;
      address?: string;
      state?: string;
      gst_number?: string;
      loyalty_points?: number;
    }) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      const { data, error } = await supabase
        .from('customers')
        .insert({
          ...customer,
          shop_id: currentShopId,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      toast.success('Customer added successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useUpdateCustomer = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (customer: {
      id: string;
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      state?: string;
      gst_number?: string;
      loyalty_points?: number;
    }) => {
      const { id, ...updateData } = customer;
      
      const { data, error } = await supabase
        .from('customers')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      // Only show toast if not a silent balance update
      if (!('_silent' in variables)) {
        toast.success('Customer updated successfully');
      }
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteCustomer = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      toast.success('Customer deleted successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Collect Due Payment - via backend edge function (atomic, tamper-proof)
export const useCollectPayment = () => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payment: {
      customerId: string;
      amount: number;
      paymentMethod: string;
      notes?: string;
    }) => {
      if (!currentShopId || !user) throw new Error('No shop or user');
      
      const { data, error } = await supabase.functions.invoke('collect-payment', {
        body: {
          action: 'collect_customer_payment',
          shop_id: currentShopId,
          entity_id: payment.customerId,
          amount: payment.amount,
          payment_method: payment.paymentMethod,
          notes: payment.notes,
        },
      });

      if (error) throw new Error(error.message || 'Payment failed');
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      queryClient.invalidateQueries({ queryKey: ['payment-history', currentShopId] });
      toast.success(`₹${data.amount_collected?.toLocaleString() || ''} collected successfully`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Payment History
export const usePaymentHistory = (customerId?: string) => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['payment-history', currentShopId, customerId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      let query = supabase
        .from('payment_history')
        .select(`
          *,
          customers:customer_id (
            id,
            name
          )
        `)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (customerId) {
        query = query.eq('customer_id', customerId);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};
export const useSales = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['sales', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('sales')
        .select(`
          *,
          customers:customer_id (
            id,
            name,
            phone,
            address,
            gst_number,
            state
          ),
          sale_items (
            id,
            product_id,
            product_name,
            quantity,
            unit_price,
            discount,
            tax_amount,
            total
          )
        `)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

export const useCreateSale = () => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sale: {
      customer_id?: string;
      items: Array<{
        product_id: string;
        product_name: string;
        quantity: number;
        unit_price: number;
        discount?: number;
        tax_amount?: number;
        total: number;
      }>;
      subtotal: number;
      discount_amount?: number;
      tax_amount?: number;
      total_amount: number;
      paid_amount?: number;
      due_amount?: number;
      payment_method: string;
      payment_status?: string;
      notes?: string;
    }) => {
      if (!currentShopId || !user) throw new Error('No shop or user');
      
      const { data, error } = await supabase.functions.invoke('process-invoice', {
        body: {
          action: 'create_pos_sale',
          shop_id: currentShopId,
          customer_id: sale.customer_id || null,
          items: sale.items.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            discount: 0,
            discount_type: '%',
          })),
          discount_type: '%',
          payment_method: sale.payment_method,
          payment_status: sale.payment_status || 'paid',
          round_off: true,
          pos_discount_percent: sale.discount_amount && sale.subtotal > 0
            ? (sale.discount_amount / sale.subtotal) * 100
            : 0,
          paid_amount: sale.paid_amount,
          due_amount: sale.due_amount,
          notes: sale.notes,
        },
      });

      if (error) throw new Error(error.message || 'Failed to process sale');
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', currentShopId] });
      queryClient.invalidateQueries({ queryKey: ['products', currentShopId] });
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      toast.success('Sale completed successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Purchases
export const usePurchases = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['purchases', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('purchases')
        .select(`
          *,
          suppliers:supplier_id (
            id,
            name,
            phone
          ),
          purchase_items (
            id,
            product_id,
            product_name,
            quantity,
            unit_price,
            discount,
            total
          )
        `)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

// Categories
export const useCategories = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['categories', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('name');
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

// Suppliers
export const useSuppliers = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['suppliers', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

export const useCreateSupplier = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (supplier: {
      name: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
      notes?: string;
      outstanding_balance?: number;
    }) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      const { data, error } = await supabase
        .from('suppliers')
        .insert({
          ...supplier,
          shop_id: currentShopId,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', currentShopId] });
      toast.success('Supplier added successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useUpdateSupplier = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (supplier: {
      id: string;
      name?: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
      notes?: string;
      outstanding_balance?: number;
    }) => {
      const { id, ...updateData } = supplier;
      
      const { data, error } = await supabase
        .from('suppliers')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', currentShopId] });
      toast.success('Supplier updated successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteSupplier = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('suppliers')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', currentShopId] });
      toast.success('Supplier deleted successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Supplier Payment - via backend edge function (atomic, tamper-proof)
export const useCollectSupplierPayment = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payment: {
      supplierId: string;
      amount: number;
      paymentMethod: string;
      notes?: string;
    }) => {
      if (!currentShopId) throw new Error('No shop selected');

      const { data, error } = await supabase.functions.invoke('collect-payment', {
        body: {
          action: 'collect_supplier_payment',
          shop_id: currentShopId,
          entity_id: payment.supplierId,
          amount: payment.amount,
          payment_method: payment.paymentMethod,
          notes: payment.notes,
        },
      });

      if (error) throw new Error(error.message || 'Payment failed');
      if (data?.error) throw new Error(data.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', currentShopId] });
      toast.success('Payment recorded successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Expenses
export const useExpenses = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['expenses', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('expense_date', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

export const useCreateExpense = () => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expense: {
      amount: number;
      category: string;
      description?: string;
      expense_date?: string;
    }) => {
      if (!currentShopId || !user) throw new Error('No shop or user');
      
      const { data, error } = await supabase
        .from('expenses')
        .insert({
          ...expense,
          shop_id: currentShopId,
          user_id: user.id,
          expense_date: expense.expense_date || new Date().toISOString().split('T')[0],
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', currentShopId] });
      toast.success('Expense added successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useUpdateExpense = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expense: {
      id: string;
      amount?: number;
      category?: string;
      description?: string;
      expense_date?: string;
    }) => {
      const { id, ...updateData } = expense;
      
      const { data, error } = await supabase
        .from('expenses')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', currentShopId] });
      toast.success('Expense updated successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteExpense = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', currentShopId] });
      toast.success('Expense deleted successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Bulk Import Mutations
export const useBulkImportProducts = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (products: Array<{
      name: string;
      price: number;
      stock: number;
      sku?: string;
      barcode?: string;
      cost_price?: number;
      min_stock?: number;
      unit?: string;
      description?: string;
    }>) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      const productsWithShop = products.map(p => ({
        ...p,
        shop_id: currentShopId,
      }));
      
      const { data, error } = await supabase
        .from('products')
        .insert(productsWithShop)
        .select();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products', currentShopId] });
      toast.success(`${data.length} products imported successfully`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkImportCustomers = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (customers: Array<{
      name: string;
      phone?: string;
      email?: string;
      address?: string;
    }>) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      const customersWithShop = customers.map(c => ({
        ...c,
        shop_id: currentShopId,
      }));
      
      const { data, error } = await supabase
        .from('customers')
        .insert(customersWithShop)
        .select();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['customers', currentShopId] });
      toast.success(`${data.length} customers imported successfully`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkImportSuppliers = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (suppliers: Array<{
      name: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
    }>) => {
      if (!currentShopId) throw new Error('No shop selected');
      
      const suppliersWithShop = suppliers.map(s => ({
        ...s,
        shop_id: currentShopId,
      }));
      
      const { data, error } = await supabase
        .from('suppliers')
        .insert(suppliersWithShop)
        .select();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['suppliers', currentShopId] });
      toast.success(`${data.length} suppliers imported successfully`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkImportExpenses = () => {
  const { currentShopId, user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenses: Array<{
      amount: number;
      category: string;
      description?: string;
      expense_date?: string;
    }>) => {
      if (!currentShopId || !user) throw new Error('No shop or user');
      
      const expensesWithShop = expenses.map(e => ({
        ...e,
        shop_id: currentShopId,
        user_id: user.id,
        expense_date: e.expense_date || new Date().toISOString().split('T')[0],
      }));
      
      const { data, error } = await supabase
        .from('expenses')
        .insert(expensesWithShop)
        .select();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['expenses', currentShopId] });
      toast.success(`${data.length} expenses imported successfully`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};

// Dashboard Stats
export const useDashboardStats = () => {
  const { currentShopId } = useAuth();
  
  return useQuery({
    queryKey: ['dashboard-stats', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return null;
      
      const today = new Date().toISOString().split('T')[0];
      const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      
      // Get today's sales
      const { data: todaySales } = await supabase
        .from('sales')
        .select('total_amount')
        .eq('shop_id', currentShopId)
        .gte('created_at', today);
      
      // Get this month's sales
      const { data: monthSales } = await supabase
        .from('sales')
        .select('total_amount')
        .eq('shop_id', currentShopId)
        .gte('created_at', startOfMonth);
      
      // Get customer count
      const { count: customerCount } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .eq('shop_id', currentShopId);
      
      // Get low stock products
      const { data: lowStock } = await supabase
        .from('products')
        .select('*')
        .eq('shop_id', currentShopId)
        .lt('stock', 10);
      
      const todayTotal = todaySales?.reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      const monthTotal = monthSales?.reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      
      return {
        todaySales: todayTotal,
        monthSales: monthTotal,
        customerCount: customerCount || 0,
        lowStockCount: lowStock?.length || 0,
        transactionCount: todaySales?.length || 0,
      };
    },
    enabled: !!currentShopId,
  });
};

// Sales Returns
export const useSalesReturns = () => {
  const { currentShopId } = useAuth();
  return useQuery({
    queryKey: ['sales-returns', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      const { data, error } = await supabase
        .from('sales_returns')
        .select(`*, customers:customer_id (id, name), sales_return_items (id, product_name, quantity, unit_price, total)`)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};

// Purchase Returns
export const usePurchaseReturns = () => {
  const { currentShopId } = useAuth();
  return useQuery({
    queryKey: ['purchase-returns', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      const { data, error } = await supabase
        .from('purchase_returns')
        .select(`*, suppliers:supplier_id (id, name), purchase_return_items (id, product_name, quantity, unit_price, total)`)
        .eq('shop_id', currentShopId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentShopId,
  });
};
