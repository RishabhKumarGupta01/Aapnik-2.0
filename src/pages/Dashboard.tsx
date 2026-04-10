import React from 'react';
import { IndianRupee, ShoppingCart, Users, PackageX, Clock } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDashboardStats } from '@/hooks/useShopData';
import StatCard from '@/components/dashboard/StatCard';
import QuickActions from '@/components/dashboard/QuickActions';
import SalesChart from '@/components/dashboard/SalesChart';
import RecentSales from '@/components/dashboard/RecentSales';
import TopProducts from '@/components/dashboard/TopProducts';
import StateSalesMap from '@/components/dashboard/StateSalesMap';
import NewVsExistingChart from '@/components/dashboard/NewVsExistingChart';
import ProfitMarginChart from '@/components/dashboard/ProfitMarginChart';
import InventoryValuation from '@/components/dashboard/InventoryValuation';
import ProfitLossSummary from '@/components/dashboard/ProfitLossSummary';
import StockMovement from '@/components/dashboard/StockMovement';
import CashFlowForecast from '@/components/dashboard/CashFlowForecast';
import ReceivablesPayables from '@/components/dashboard/ReceivablesPayables';
import { Skeleton } from '@/components/ui/skeleton';

const Dashboard: React.FC = () => {
  const { t } = useLanguage();
  const { data: stats, isLoading } = useDashboardStats();

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t('welcome')}</h1>
          <p className="text-muted-foreground">Here's what's happening with your store today.</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="w-4 h-4" />
          <span>{new Date().toLocaleDateString('en-IN', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}</span>
        </div>
      </div>

      {/* Stats Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title={t('todaySales')}
            value={`₹${(stats?.todaySales || 0).toLocaleString()}`}
            icon={IndianRupee}
            variant="primary"
          />
          <StatCard
            title={t('totalRevenue')}
            value={`₹${(stats?.monthSales || 0).toLocaleString()}`}
            icon={ShoppingCart}
          />
          <StatCard
            title={t('totalCustomers')}
            value={(stats?.customerCount || 0).toString()}
            icon={Users}
          />
          <StatCard
            title={t('lowStock')}
            value={(stats?.lowStockCount || 0).toString()}
            icon={PackageX}
            variant="warning"
          />
        </div>
      )}

      {/* Quick Actions */}
      <QuickActions />

      {/* Charts & Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SalesChart />
        <RecentSales />
      </div>

      {/* State Sales Map & New vs Existing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StateSalesMap />
        <NewVsExistingChart />
      </div>

      {/* Profit & Loss Summary */}
      <ProfitLossSummary />

      {/* Cash Flow Forecast */}
      <CashFlowForecast />

      {/* Receivables vs Payables */}
      <ReceivablesPayables />

      {/* Inventory Valuation */}
      <InventoryValuation />

      {/* Profit Margin Analysis */}
      <ProfitMarginChart />

      {/* Stock Movement Tracking */}
      <StockMovement />

      {/* Top Products */}
      <TopProducts />
    </div>
  );
};

export default Dashboard;
