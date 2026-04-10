import React, { useState } from 'react';
import { Search, Plus, MoreVertical, Edit, Trash2, Phone, Mail, MapPin, Download, Upload, IndianRupee } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSuppliers, useBulkImportSuppliers, useDeleteSupplier } from '@/hooks/useShopData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import AddSupplierModal from '@/components/modals/AddSupplierModal';
import EditSupplierModal from '@/components/modals/EditSupplierModal';
import DeleteConfirmDialog from '@/components/modals/DeleteConfirmDialog';
import ImportModal from '@/components/modals/ImportModal';
import CollectSupplierPaymentModal from '@/components/modals/CollectSupplierPaymentModal';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';

type Supplier = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gst_number?: string | null;
  notes?: string | null;
  outstanding_balance?: number | null;
};

const Suppliers: React.FC = () => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  
  const { data: suppliers = [], isLoading } = useSuppliers();
  const { mutateAsync: bulkImport } = useBulkImportSuppliers();
  const { mutate: deleteSupplier, isPending: isDeleting } = useDeleteSupplier();

  const filteredSuppliers = suppliers.filter(supplier =>
    supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    supplier.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalOutstanding = suppliers.reduce((sum, s) => sum + Number(s.outstanding_balance || 0), 0);

  const handleEdit = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setShowEditModal(true);
  };

  const handleDeleteClick = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setShowDeleteDialog(true);
  };

  const handlePayClick = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setShowPaymentModal(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedSupplier) {
      deleteSupplier(selectedSupplier.id, {
        onSuccess: () => {
          setShowDeleteDialog(false);
          setSelectedSupplier(null);
        },
      });
    }
  };

  const handleExport = () => {
    if (suppliers.length === 0) {
      toast.error('No suppliers to export');
      return;
    }

    exportToCSV(suppliers, 'suppliers', [
      { key: 'name', header: 'Name' },
      { key: 'phone', header: 'Phone' },
      { key: 'email', header: 'Email' },
      { key: 'address', header: 'Address' },
      { key: 'gst_number', header: 'GST Number' },
      { key: 'outstanding_balance', header: 'Outstanding Balance' },
    ]);
    toast.success('Suppliers exported successfully');
  };

  const handleImport = async (data: Record<string, string>[]): Promise<{ success: number; errors: string[] }> => {
    const errors: string[] = [];
    const validSuppliers: Array<{
      name: string;
      phone?: string;
      email?: string;
      address?: string;
      gst_number?: string;
    }> = [];

    data.forEach((row, index) => {
      const name = row.name?.trim();

      if (!name) {
        errors.push(`Row ${index + 1}: Name is required`);
        return;
      }

      validSuppliers.push({
        name,
        phone: row.phone?.trim() || undefined,
        email: row.email?.trim() || undefined,
        address: row.address?.trim() || undefined,
        gst_number: row.gst_number?.trim() || undefined,
      });
    });

    if (validSuppliers.length > 0) {
      try {
        await bulkImport(validSuppliers);
      } catch (error: any) {
        errors.push(error.message || 'Failed to import suppliers');
      }
    }

    return { success: validSuppliers.length, errors };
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
          <h1 className="text-2xl md:text-3xl font-bold">{t('suppliers')}</h1>
          <p className="text-muted-foreground">Manage your suppliers and purchases</p>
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
            Add Supplier
          </Button>
        </div>
      </div>

      {/* Modals */}
      <AddSupplierModal open={showAddModal} onOpenChange={setShowAddModal} />
      <EditSupplierModal
        open={showEditModal}
        onOpenChange={setShowEditModal}
        supplier={selectedSupplier}
      />
      <DeleteConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Supplier"
        description={`Are you sure you want to delete "${selectedSupplier?.name}"? This action cannot be undone.`}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
      />
      <ImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        title="Import Suppliers"
        description="Upload a CSV file to import suppliers in bulk."
        expectedColumns={['Name', 'Phone', 'Email', 'Address', 'GST Number']}
        onImport={handleImport}
      />
      <CollectSupplierPaymentModal
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        supplier={selectedSupplier}
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{suppliers.length}</p>
          <p className="text-sm text-muted-foreground">Total Suppliers</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{suppliers.filter(s => s.gst_number).length}</p>
          <p className="text-sm text-muted-foreground">GST Registered</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-destructive">₹{(totalOutstanding / 1000).toFixed(1)}k</p>
          <p className="text-sm text-muted-foreground">{t('pendingPayments')}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{suppliers.filter(s => Number(s.outstanding_balance) === 0).length}</p>
          <p className="text-sm text-muted-foreground">Clear Balance</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search suppliers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Empty State */}
      {suppliers.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Plus className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No suppliers yet</h3>
          <p className="text-muted-foreground mb-4">Add your first supplier to get started</p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Supplier
          </Button>
        </div>
      )}

      {/* Suppliers Grid */}
      {suppliers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map((supplier) => (
            <div key={supplier.id} className="bg-card rounded-xl p-5 border border-border/50 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-lg font-semibold text-primary">
                    {supplier.name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold">{supplier.name}</h3>
                    {supplier.gst_number && (
                      <p className="text-xs text-muted-foreground">GST: {supplier.gst_number}</p>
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
                    <DropdownMenuItem onClick={() => handleEdit(supplier)}>
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    {Number(supplier.outstanding_balance) > 0 && (
                      <DropdownMenuItem onClick={() => handlePayClick(supplier)}>
                        <IndianRupee className="w-4 h-4 mr-2" />
                        Pay
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem 
                      className="text-destructive"
                      onClick={() => handleDeleteClick(supplier)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-2 mb-4">
                {supplier.phone && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{supplier.phone}</span>
                  </div>
                )}
                {supplier.email && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground min-w-0">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span className="truncate">{supplier.email}</span>
                  </div>
                )}
                {supplier.address && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground min-w-0">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="truncate">{supplier.address}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-border">
                <span className="text-sm text-muted-foreground">Supplier</span>
                {Number(supplier.outstanding_balance) > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-auto py-1 px-2"
                    onClick={() => handlePayClick(supplier)}
                  >
                    ₹{Number(supplier.outstanding_balance).toLocaleString()} due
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
      {suppliers.length > 0 && filteredSuppliers.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <p className="text-muted-foreground">No suppliers match your search</p>
        </div>
      )}
    </div>
  );
};

export default Suppliers;
