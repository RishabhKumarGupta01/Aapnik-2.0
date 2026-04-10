import React, { useMemo } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSales } from '@/hooks/useShopData';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';

const TopProducts: React.FC = () => {
  const { t } = useLanguage();
  const { data: sales = [], isLoading } = useSales();

  const topProducts = useMemo(() => {
    // Aggregate sales by product
    const productSales: Record<string, { name: string; sold: number; revenue: number }> = {};
    
    sales.forEach(sale => {
      (sale.sale_items as any[])?.forEach(item => {
        if (!productSales[item.product_id]) {
          productSales[item.product_id] = { name: item.product_name, sold: 0, revenue: 0 };
        }
        productSales[item.product_id].sold += item.quantity;
        productSales[item.product_id].revenue += Number(item.total);
      });
    });

    // Sort by revenue and take top 5
    const sorted = Object.values(productSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Calculate percentage relative to top product
    const maxRevenue = sorted[0]?.revenue || 1;
    return sorted.map(product => ({
      ...product,
      percentage: (product.revenue / maxRevenue) * 100,
    }));
  }, [sales]);

  if (isLoading) {
    return (
      <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
        <Skeleton className="h-6 w-32 mb-4" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-6 h-6 rounded-full" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <div className="text-right">
                  <Skeleton className="h-4 w-16 mb-1" />
                  <Skeleton className="h-3 w-12" />
                </div>
              </div>
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
      <h3 className="text-lg font-semibold mb-4">{t('topProducts')}</h3>
      
      {topProducts.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p>No product sales yet</p>
          <p className="text-sm">Top selling products will appear here</p>
        </div>
      ) : (
        <div className="space-y-4">
          {topProducts.map((product, index) => (
            <div key={product.name} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center">
                    {index + 1}
                  </span>
                  <span className="font-medium">{product.name}</span>
                </div>
                <div className="text-right">
                  <p className="font-semibold">₹{product.revenue.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">{product.sold} sold</p>
                </div>
              </div>
              <Progress value={product.percentage} className="h-2" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TopProducts;
