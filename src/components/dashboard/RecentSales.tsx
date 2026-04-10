import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSales } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';

const paymentBadgeColors: Record<string, string> = {
  upi: 'bg-emerald-500/10 text-emerald-600',
  cash: 'bg-amber-500/10 text-amber-600',
  card: 'bg-primary/10 text-primary',
};

const RecentSales: React.FC = () => {
  const { t } = useLanguage();
  const { data: sales = [], isLoading } = useSales();

  const recentSales = sales.slice(0, 5);

  if (isLoading) {
    return (
      <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
        <Skeleton className="h-6 w-32 mb-4" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div>
                  <Skeleton className="h-4 w-24 mb-1" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <div className="text-right">
                <Skeleton className="h-4 w-16 mb-1" />
                <Skeleton className="h-5 w-12" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
      <h3 className="text-lg font-semibold mb-4">{t('recentSales')}</h3>
      
      {recentSales.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p>No sales yet</p>
          <p className="text-sm">Sales will appear here once you start billing</p>
        </div>
      ) : (
        <div className="space-y-4">
          {recentSales.map((sale) => {
            const customer = sale.customers as any;
            const itemCount = (sale.sale_items as any[])?.length || 0;
            const timeAgo = formatDistanceToNow(new Date(sale.created_at), { addSuffix: true });
            
            return (
              <div key={sale.id} className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-sm font-semibold text-primary">
                    {customer?.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2) || 'WI'}
                  </div>
                  <div>
                    <p className="font-medium">{customer?.name || 'Walk-in Customer'}</p>
                    <p className="text-sm text-muted-foreground">{itemCount} items • {timeAgo}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold">₹{Number(sale.total_amount).toLocaleString()}</p>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${paymentBadgeColors[sale.payment_method || 'cash'] || paymentBadgeColors.cash}`}>
                    {sale.payment_method?.toUpperCase() || 'CASH'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RecentSales;
