import React, { useState } from 'react';
import { Search, ScanBarcode } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import BarcodeScannerModal from './BarcodeScannerModal';

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  is_active: boolean | null;
  categories?: { name: string } | null;
}

interface ProductGridProps {
  products: Product[];
  searchTerm: string;
  selectedCategory: string;
  categories: string[];
  onSearchChange: (term: string) => void;
  onCategoryChange: (category: string) => void;
  onAddToCart: (product: Product) => void;
  onBarcodeScan?: (barcode: string) => void;
}

const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  searchTerm,
  selectedCategory,
  categories,
  onSearchChange,
  onCategoryChange,
  onAddToCart,
  onBarcodeScan,
}) => {
  const [showScanner, setShowScanner] = useState(false);

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || (product.categories as any)?.name === selectedCategory;
    return matchesSearch && matchesCategory && product.is_active !== false;
  });

  const handleCameraScan = (barcode: string) => {
    setShowScanner(false);
    onBarcodeScan?.(barcode);
  };

  return (
    <div className="lg:col-span-2 space-y-4 overflow-auto">
      {/* Search + Scan */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setShowScanner(true)}
          title="Scan barcode with camera"
        >
          <ScanBarcode className="w-5 h-5" />
        </Button>
      </div>

      {/* Scan hint */}
      <p className="text-xs text-muted-foreground -mt-2">
        💡 Use the camera button to scan, or use a USB/Bluetooth scanner anytime
      </p>

      {/* Categories */}
      <div className="flex gap-2 flex-wrap">
        {categories.map((category) => (
          <Button
            key={category}
            variant={selectedCategory === category ? 'default' : 'outline'}
            size="sm"
            onClick={() => onCategoryChange(category)}
          >
            {category === 'all' ? 'All' : category}
          </Button>
        ))}
      </div>

      {/* Empty State */}
      {products.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <p className="text-muted-foreground">No products available. Add products in Inventory first.</p>
        </div>
      )}

      {/* Products Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {filteredProducts.map((product) => (
          <button
            key={product.id}
            onClick={() => onAddToCart(product)}
            disabled={product.stock <= 0}
            className="bg-card rounded-xl p-4 border border-border/50 hover:border-primary/50 hover:shadow-md transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="w-full aspect-square rounded-lg bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mb-3">
              <span className="text-2xl font-bold text-primary/60">{product.name.charAt(0)}</span>
            </div>
            <h3 className="font-medium text-sm truncate">{product.name}</h3>
            <p className="text-primary font-semibold">₹{Number(product.price).toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">
              {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
            </p>
          </button>
        ))}
      </div>

      {/* Camera Scanner Modal */}
      <BarcodeScannerModal
        open={showScanner}
        onOpenChange={setShowScanner}
        onScanned={handleCameraScan}
      />
    </div>
  );
};

export default ProductGrid;
