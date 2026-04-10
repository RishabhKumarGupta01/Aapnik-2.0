import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUpdateProduct, useCategories } from '@/hooks/useShopData';
import HsnCodeInput from '@/components/inventory/HsnCodeInput';
import { Loader2 } from 'lucide-react';

const productSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  price: z.number().min(0, 'Price must be positive'),
  stock: z.number().int().min(0, 'Stock must be 0 or more'),
  cost_price: z.number().min(0).optional(),
  sku: z.string().trim().max(50).optional(),
  barcode: z.string().trim().max(50).optional(),
  min_stock: z.number().int().min(0).optional(),
  unit: z.string().trim().max(20).optional(),
  tax_rate: z.number().min(0).max(100).optional(),
  hsn_code: z.string().trim().max(8, 'HSN code max 8 digits').optional().or(z.literal('')),
  category_id: z.string().uuid().optional().or(z.literal('')),
  description: z.string().trim().max(500).optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

interface Product {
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
  hsn_code?: string | null;
}

interface EditProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
}

const EditProductModal: React.FC<EditProductModalProps> = ({ open, onOpenChange, product }) => {
  const { mutate: updateProduct, isPending } = useUpdateProduct();
  const { data: categories = [] } = useCategories();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
  });

  useEffect(() => {
    if (product && open) {
      reset({
        name: product.name,
        price: Number(product.price),
        stock: product.stock,
        cost_price: product.cost_price ? Number(product.cost_price) : 0,
        sku: product.sku || '',
        barcode: product.barcode || '',
        min_stock: product.min_stock || 5,
        unit: product.unit || 'pcs',
        tax_rate: product.tax_rate ? Number(product.tax_rate) : 0,
        category_id: product.category_id || '',
        description: product.description || '',
        hsn_code: (product as any).hsn_code || '',
      });
    }
  }, [product, open, reset]);

  const onSubmit = (data: ProductFormData) => {
    if (!product) return;
    
    updateProduct(
      {
        id: product.id,
        name: data.name,
        price: data.price,
        stock: data.stock,
        cost_price: data.cost_price,
        sku: data.sku || undefined,
        barcode: data.barcode || undefined,
        min_stock: data.min_stock,
        unit: data.unit || 'pcs',
        tax_rate: data.tax_rate,
        hsn_code: data.hsn_code || undefined,
        category_id: data.category_id || undefined,
        description: data.description || undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Product</DialogTitle>
          <DialogDescription>
            Update the product details below.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                placeholder="Enter product name"
                {...register('name')}
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">Selling Price (₹) *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                placeholder="0.00"
                {...register('price', { valueAsNumber: true })}
              />
              {errors.price && (
                <p className="text-sm text-destructive">{errors.price.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cost_price">Cost Price (₹)</Label>
              <Input
                id="cost_price"
                type="number"
                step="0.01"
                placeholder="0.00"
                {...register('cost_price', { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stock">Current Stock *</Label>
              <Input
                id="stock"
                type="number"
                placeholder="0"
                {...register('stock', { valueAsNumber: true })}
              />
              {errors.stock && (
                <p className="text-sm text-destructive">{errors.stock.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="min_stock">Min Stock Alert</Label>
              <Input
                id="min_stock"
                type="number"
                placeholder="5"
                {...register('min_stock', { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" placeholder="SKU-001" {...register('sku')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="barcode">Barcode</Label>
              <Input id="barcode" placeholder="Barcode" {...register('barcode')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="unit">Unit</Label>
              <Select
                value={product?.unit || 'pcs'}
                onValueChange={(value) => setValue('unit', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pcs">Pieces</SelectItem>
                  <SelectItem value="kg">Kilogram</SelectItem>
                  <SelectItem value="g">Gram</SelectItem>
                  <SelectItem value="l">Liter</SelectItem>
                  <SelectItem value="ml">Milliliter</SelectItem>
                  <SelectItem value="box">Box</SelectItem>
                  <SelectItem value="pack">Pack</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tax_rate">GST Rate (%)</Label>
              <Select
                value={String(product?.tax_rate || 0)}
                onValueChange={(value) => setValue('tax_rate', parseFloat(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select GST" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">0%</SelectItem>
                  <SelectItem value="5">5%</SelectItem>
                  <SelectItem value="12">12%</SelectItem>
                  <SelectItem value="18">18%</SelectItem>
                  <SelectItem value="28">28%</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="hsn_code">HSN/SAC Code</Label>
              <HsnCodeInput
                value={watch('hsn_code') || ''}
                onChange={(v) => setValue('hsn_code', v)}
                onGstRateHint={(rate) => setValue('tax_rate', rate)}
                categoryName={categories.find(c => c.id === watch('category_id'))?.name}
              />
              <p className="text-xs text-muted-foreground">Search or type an HSN/SAC code — selecting one will auto-fill GST rate</p>
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select 
                value={product?.category_id || ''}
                onValueChange={(value) => setValue('category_id', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Product description..."
                {...register('description')}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditProductModal;
