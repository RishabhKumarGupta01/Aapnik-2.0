import React, { useState } from 'react';
import { Search, Plus, Download, Upload, MoreVertical, Edit, Trash2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useProducts, useBulkImportProducts, useDeleteProduct, useCategories } from '@/hooks/useShopData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import AddProductModal from '@/components/modals/AddProductModal';
import EditProductModal from '@/components/modals/EditProductModal';
import DeleteConfirmDialog from '@/components/modals/DeleteConfirmDialog';
import ImportModal from '@/components/modals/ImportModal';
import PriceOptimizer from '@/components/inventory/PriceOptimizer';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';

const statusConfig: Record<string, { label: string; class: string }> = {
  'in-stock': { label: 'In Stock', class: 'bg-emerald-500/10 text-emerald-600' },
  'low-stock': { label: 'Low Stock', class: 'bg-amber-500/10 text-amber-600' },
  'out-of-stock': { label: 'Out of Stock', class: 'bg-destructive/10 text-destructive' },
};

const getProductStatus = (stock: number, minStock: number = 5) => {
  if (stock === 0) return 'out-of-stock';
  if (stock <= minStock) return 'low-stock';
  return 'in-stock';
};

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  cost_price?: number | null;
  sku?: string | null;
  barcode?: string | null;
  min_stock?: number | null;
  unit?: string | null;
  tax_rate?: number | null;
  category_id?: string | null;
  description?: string | null;
  categories?: { id: string; name: string } | null;
};

const Inventory: React.FC = () => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [filter, setFilter] = useState('all');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  const { data: products = [], isLoading } = useProducts();
  const { data: categories = [] } = useCategories();
  const { mutateAsync: bulkImport } = useBulkImportProducts();
  const { mutate: deleteProduct, isPending: isDeleting } = useDeleteProduct();

  const filteredProducts = products.filter(product => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = product.name.toLowerCase().includes(term) ||
      product.sku?.toLowerCase().includes(term) ||
      (product as any).hsn_code?.toLowerCase().includes(term);
    
    const matchesCategory = categoryFilter === 'all' || (product.categories as any)?.name === categoryFilter;
    
    if (filter === 'all') return matchesSearch && matchesCategory;
    
    const status = getProductStatus(product.stock, product.min_stock || 5);
    return matchesSearch && matchesCategory && status === filter;
  });

  const stats = {
    total: products.length,
    inStock: products.filter(p => getProductStatus(p.stock, p.min_stock || 5) === 'in-stock').length,
    lowStock: products.filter(p => getProductStatus(p.stock, p.min_stock || 5) === 'low-stock').length,
    outOfStock: products.filter(p => getProductStatus(p.stock, p.min_stock || 5) === 'out-of-stock').length,
  };

  const handleEdit = (product: Product) => {
    setSelectedProduct(product);
    setShowEditModal(true);
  };

  const handleDeleteClick = (product: Product) => {
    setSelectedProduct(product);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedProduct) {
      deleteProduct(selectedProduct.id, {
        onSuccess: () => {
          setShowDeleteDialog(false);
          setSelectedProduct(null);
        },
      });
    }
  };

  const handleExport = () => {
    if (products.length === 0) {
      toast.error('No products to export');
      return;
    }

    const exportData = products.map(p => ({
      ...p,
      category_name: (p.categories as any)?.name || '',
      gst_rate: p.tax_rate || 0,
      hsn: (p as any).hsn_code || '',
    }));
    exportToCSV(exportData, 'products', [
      { key: 'name', header: 'Name' },
      { key: 'sku', header: 'SKU' },
      { key: 'barcode', header: 'Barcode' },
      { key: 'category_name', header: 'Category' },
      { key: 'hsn', header: 'HSN/SAC' },
      { key: 'price', header: 'Price' },
      { key: 'cost_price', header: 'Cost Price' },
      { key: 'gst_rate', header: 'GST Rate (%)' },
      { key: 'stock', header: 'Stock' },
      { key: 'min_stock', header: 'Min Stock' },
      { key: 'unit', header: 'Unit' },
      { key: 'description', header: 'Description' },
    ]);
    toast.success('Products exported successfully');
  };

  const handleImport = async (data: Record<string, string>[]): Promise<{ success: number; errors: string[] }> => {
    const errors: string[] = [];
    const validProducts: Array<{
      name: string;
      price: number;
      stock: number;
      sku?: string;
      barcode?: string;
      cost_price?: number;
      min_stock?: number;
      unit?: string;
      description?: string;
    }> = [];

    data.forEach((row, index) => {
      const name = row.name?.trim();
      const price = parseFloat(row.price) || 0;
      const stock = parseInt(row.stock) || 0;

      if (!name) {
        errors.push(`Row ${index + 1}: Name is required`);
        return;
      }

      validProducts.push({
        name,
        price,
        stock,
        sku: row.sku?.trim() || undefined,
        barcode: row.barcode?.trim() || undefined,
        cost_price: parseFloat(row.cost_price) || undefined,
        min_stock: parseInt(row.min_stock) || undefined,
        unit: row.unit?.trim() || undefined,
        description: row.description?.trim() || undefined,
      });
    });

    if (validProducts.length > 0) {
      try {
        await bulkImport(validProducts);
      } catch (error: any) {
        errors.push(error.message || 'Failed to import products');
      }
    }

    return { success: validProducts.length, errors };
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t('inventory')}</h1>
          <p className="text-muted-foreground">Manage your products and stock levels</p>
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
            {t('addProduct')}
          </Button>
        </div>
      </div>

      {/* Modals */}
      <AddProductModal open={showAddModal} onOpenChange={setShowAddModal} />
      <EditProductModal 
        open={showEditModal} 
        onOpenChange={setShowEditModal} 
        product={selectedProduct} 
      />
      <DeleteConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Product"
        description={`Are you sure you want to delete "${selectedProduct?.name}"? This action cannot be undone.`}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
      />
      <ImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        title="Import Products"
        description="Upload a CSV file to import products in bulk."
        expectedColumns={['Name', 'Price', 'Stock', 'SKU', 'Barcode', 'Cost Price', 'Min Stock', 'Unit', 'Description']}
        onImport={handleImport}
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold">{stats.total}</p>
          <p className="text-sm text-muted-foreground">Total Products</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-emerald-600">{stats.inStock}</p>
          <p className="text-sm text-muted-foreground">{t('inStock')}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-amber-600">{stats.lowStock}</p>
          <p className="text-sm text-muted-foreground">{t('lowStock')}</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <p className="text-2xl font-bold text-destructive">{stats.outOfStock}</p>
          <p className="text-sm text-muted-foreground">{t('outOfStock')}</p>
        </div>
      </div>

      {/* AI Price Optimizer */}
      <PriceOptimizer />

      {/* Search and Filter */}
      <div className="flex flex-col gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by name, SKU, or HSN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'in-stock', 'low-stock', 'out-of-stock'].map((status) => (
            <Button
              key={status}
              variant={filter === status ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(status)}
            >
              {status === 'all' ? 'All' : statusConfig[status]?.label}
            </Button>
          ))}

          {/* Category Filter */}
          {categories.length > 0 && (
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Empty State */}
      {products.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Plus className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No products yet</h3>
          <p className="text-muted-foreground mb-4">Add your first product to get started</p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Product
          </Button>
        </div>
      )}

      {/* Products - Mobile Cards */}
      {products.length > 0 && (
        <div className="md:hidden space-y-3">
          {filteredProducts.map((product) => {
            const status = getProductStatus(product.stock, product.min_stock || 5);
            return (
              <div key={product.id} className="bg-card rounded-xl border border-border/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 shrink-0 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-sm font-semibold">
                      {product.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.sku || 'No SKU'}</p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(product)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteClick(product)}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-border/50">
                  <div>
                    <p className="text-xs text-muted-foreground">Price</p>
                    <p className="font-medium">₹{Number(product.price).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Stock</p>
                    <p className="font-medium">{product.stock} {product.unit || 'pcs'}</p>
                  </div>
                  <div className="flex flex-col items-end">
                    <p className="text-xs text-muted-foreground">Status</p>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig[status]?.class}`}>
                      {statusConfig[status]?.label}
                    </span>
                  </div>
                </div>
                {((product.categories as any)?.name || product.tax_rate) && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(product.categories as any)?.name && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        {(product.categories as any).name}
                      </span>
                    )}
                    {product.tax_rate ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        GST {product.tax_rate}%
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Products - Desktop Table */}
      {products.length > 0 && (
        <div className="hidden md:block bg-card rounded-xl border border-border/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left p-4 font-medium text-muted-foreground">Product</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">SKU</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Category</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Price</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">GST</th>
                  <th className="text-left p-4 font-medium text-muted-foreground hidden lg:table-cell">HSN</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Stock</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const status = getProductStatus(product.stock, product.min_stock || 5);
                  return (
                    <tr key={product.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-sm font-semibold">
                            {product.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-medium">{product.name}</p>
                            {product.barcode && (
                              <p className="text-xs text-muted-foreground">{product.barcode}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-muted-foreground">{product.sku || '-'}</td>
                      <td className="p-4 text-muted-foreground">
                        {(product.categories as any)?.name || '-'}
                      </td>
                      <td className="p-4 text-right font-medium">₹{Number(product.price).toLocaleString()}</td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-muted">
                          {product.tax_rate ? `${product.tax_rate}%` : '0%'}
                        </span>
                      </td>
                      <td className="p-4 hidden lg:table-cell">
                        {(product as any).hsn_code ? (
                          <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {(product as any).hsn_code}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="p-4 text-right">{product.stock} {product.unit || 'pcs'}</td>
                      <td className="p-4">
                        <div className="flex justify-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusConfig[status]?.class}`}>
                            {statusConfig[status]?.label}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEdit(product)}>
                                <Edit className="w-4 h-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => handleDeleteClick(product)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* No Results */}
      {products.length > 0 && filteredProducts.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <p className="text-muted-foreground">No products match your search</p>
        </div>
      )}
    </div>
  );
};

export default Inventory;
