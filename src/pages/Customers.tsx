import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, MoreVertical, Edit, Trash2, Phone, Mail, Gift, Download, Upload, Banknote, History, Building2, FileText } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCustomers, useBulkImportCustomers, useDeleteCustomer } from '@/hooks/useShopData';
import { useBusinessType } from '@/hooks/useBusinessType';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import AddCustomerModal from '@/components/modals/AddCustomerModal';
import EditCustomerModal from '@/components/modals/EditCustomerModal';
import DeleteConfirmDialog from '@/components/modals/DeleteConfirmDialog';
import ImportModal from '@/components/modals/ImportModal';
import CollectPaymentModal from '@/components/modals/CollectPaymentModal';
import PaymentHistoryModal from '@/components/modals/PaymentHistoryModal';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';

type Customer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  loyalty_points?: number | null;
  outstanding_balance?: number | null;
};

const Customers: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { showB2BFeatures, showB2CFeatures } = useBusinessType();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  const { data: customers = [], isLoading } = useCustomers();
  const { mutateAsync: bulkImport } = useBulkImportCustomers();
  const { mutate: deleteCustomer, isPending: isDeleting } = useDeleteCustomer();

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    total: customers.length,
    totalLoyaltyPoints: customers.reduce((sum, c) => sum + (c.loyalty_points || 0), 0),
    totalOutstanding: customers.reduce((sum, c) => sum + Number(c.outstanding_balance || 0), 0),
  };

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowEditModal(true);
  };

  const handleDeleteClick = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowDeleteDialog(true);
  };

  const handleCollectPayment = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowPaymentModal(true);
  };

  const handleViewHistory = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowHistoryModal(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedCustomer) {
      deleteCustomer(selectedCustomer.id, {
        onSuccess: () => {
          setShowDeleteDialog(false);
          setSelectedCustomer(null);
        },
      });
    }
  };

  const handleExport = () => {
    if (customers.length === 0) {
      toast.error('No customers to export');
      return;
    }

    exportToCSV(customers, 'customers', [
      { key: 'name', header: 'Name' },
      { key: 'phone', header: 'Phone' },
      { key: 'email', header: 'Email' },
      { key: 'address', header: 'Address' },
      { key: 'loyalty_points', header: 'Loyalty Points' },
      { key: 'outstanding_balance', header: 'Outstanding Balance' },
    ]);
    toast.success('Customers exported successfully');
  };

  const handleImport = async (data: Record<string, string>[]): Promise<{ success: number; errors: string[] }> => {
    const errors: string[] = [];
    const validCustomers: Array<{
      name: string;
      phone?: string;
      email?: string;
      address?: string;
    }> = [];

    data.forEach((row, index) => {
      const name = row.name?.trim();

      if (!name) {
        errors.push(`Row ${index + 1}: Name is required`);
        return;
      }

      validCustomers.push({
        name,
        phone: row.phone?.trim() || undefined,
        email: row.email?.trim() || undefined,
        address: row.address?.trim() || undefined,
      });
    });

    if (validCustomers.length > 0) {
      try {
        await bulkImport(validCustomers);
      } catch (error: any) {
        errors.push(error.message || 'Failed to import customers');
      }
    }

    return { success: validCustomers.length, errors };
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t('customers')}</h1>
          <p className="text-muted-foreground">Manage your customer relationships</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowImportModal(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Import
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            {t('addCustomer')}
          </Button>
        </div>
      </div>

      {/* Modals */}
      <AddCustomerModal open={showAddModal} onOpenChange={setShowAddModal} />
      <EditCustomerModal
        open={showEditModal}
        onOpenChange={setShowEditModal}
        customer={selectedCustomer}
      />
      <DeleteConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Customer"
        description={`Are you sure you want to delete "${selectedCustomer?.name}"? This action cannot be undone.`}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
      />
      <ImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        title="Import Customers"
        description="Upload a CSV file to import customers in bulk."
        expectedColumns={['Name', 'Phone', 'Email', 'Address']}
        onImport={handleImport}
      />
      <CollectPaymentModal
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        customer={selectedCustomer}
      />
      <PaymentHistoryModal
        open={showHistoryModal}
        onOpenChange={setShowHistoryModal}
        customer={selectedCustomer}
      />

      {/* Stats */}
      <div className={`grid grid-cols-2 ${showB2CFeatures && showB2BFeatures ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{stats.total}</p>
          <p className="text-sm text-muted-foreground">Total Customers</p>
        </div>
        {showB2CFeatures && (
          <>
            <div className="bg-card rounded-xl p-4 border border-border/50">
              <p className="text-2xl font-bold">{customers.filter(c => c.loyalty_points && c.loyalty_points > 0).length}</p>
              <p className="text-sm text-muted-foreground">Loyalty Members</p>
            </div>
            <div className="bg-card rounded-xl p-4 border border-border/50">
              <p className="text-2xl font-bold">{stats.totalLoyaltyPoints.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground">Total Loyalty Points</p>
            </div>
          </>
        )}
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-destructive">₹{(stats.totalOutstanding / 1000).toFixed(1)}k</p>
          <p className="text-sm text-muted-foreground">Outstanding Balance</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search customers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Empty State */}
      {customers.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Plus className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No customers yet</h3>
          <p className="text-muted-foreground mb-4">Add your first customer to get started</p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Customer
          </Button>
        </div>
      )}

      {/* Customers Grid */}
      {customers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map((customer) => (
            <div key={customer.id} className="bg-card rounded-xl p-5 border border-border/50 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-lg font-semibold text-primary">
                    {customer.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                   <div>
                    <h3 className="font-semibold">{customer.name}</h3>
                    {(customer.address || customer.state) && (
                      <p className="text-sm text-muted-foreground">
                        {[customer.address, customer.state].filter(Boolean).join(', ')}
                      </p>
                    )}
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => navigate(`/create-invoice?customerId=${customer.id}`)}>
                      <FileText className="w-4 h-4 mr-2" />
                      Generate Invoice
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleEdit(customer)}>
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    {Number(customer.outstanding_balance) > 0 && (
                      <DropdownMenuItem onClick={() => handleCollectPayment(customer)}>
                        <Banknote className="w-4 h-4 mr-2" />
                        Collect Payment
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => handleViewHistory(customer)}>
                      <History className="w-4 h-4 mr-2" />
                      Payment History
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      className="text-destructive"
                      onClick={() => handleDeleteClick(customer)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-2 mb-4">
                {customer.phone && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="w-4 h-4" />
                    <span>{customer.phone}</span>
                  </div>
                )}
                {customer.email && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="w-4 h-4" />
                    <span>{customer.email}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-border">
                {showB2CFeatures && (
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">{customer.loyalty_points || 0} points</span>
                  </div>
                )}
                {showB2BFeatures && (customer as any).gst_number && (
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-muted-foreground" />
                    <span className="text-xs font-mono text-muted-foreground">{(customer as any).gst_number}</span>
                  </div>
                )}
                {!showB2CFeatures && !((customer as any).gst_number) && <div />}
                {Number(customer.outstanding_balance) > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-auto py-1 px-2"
                    onClick={() => handleCollectPayment(customer)}
                  >
                    ₹{Number(customer.outstanding_balance).toLocaleString()} due
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">No dues</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* No Results */}
      {customers.length > 0 && filteredCustomers.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <p className="text-muted-foreground">No customers match your search</p>
        </div>
      )}
    </div>
  );
};

export default Customers;
