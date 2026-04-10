import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Receipt, 
  Package, 
  Users, 
  Truck, 
  Wallet,
  BarChart3,
  Settings,
  Store,
  ChevronDown,
  LogOut,
  History,
  Sparkles,
  FileText,
  ShoppingCart,
  RotateCcw
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const Sidebar: React.FC = () => {
  const location = useLocation();
  const { t } = useLanguage();
  const { user, userRoles, currentShopId, currentRole, setCurrentShopId, signOut } = useAuth();

  const currentShop = userRoles.find(r => r.shop_id === currentShopId)?.shop;

  const navItems = [
    { path: '/', icon: LayoutDashboard, label: 'dashboard' },
    { path: '/ai-assistant', icon: Sparkles, label: 'aiAssistant', highlight: true },
    { path: '/billing', icon: Receipt, label: 'billing' },
    { path: '/create-invoice', icon: FileText, label: 'createInvoice' },
    { path: '/sales-history', icon: History, label: 'salesHistory' },
    { path: '/inventory', icon: Package, label: 'inventory', roles: ['owner', 'manager'] },
    { path: '/customers', icon: Users, label: 'customers' },
    { path: '/suppliers', icon: Truck, label: 'suppliers', roles: ['owner', 'manager'] },
    { path: '/create-purchase', icon: ShoppingCart, label: 'purchaseInvoice', roles: ['owner', 'manager'] },
    { path: '/purchase-history', icon: History, label: 'purchaseHistory', roles: ['owner', 'manager'] },
    { path: '/returns', icon: RotateCcw, label: 'returns', roles: ['owner', 'manager'] },
    { path: '/expenses', icon: Wallet, label: 'expenses' },
    { path: '/reports', icon: BarChart3, label: 'reports', roles: ['owner', 'manager'] },
    { path: '/settings', icon: Settings, label: 'settings', roles: ['owner'] },
  ];

  // Filter nav items based on role
  const filteredNavItems = navItems.filter(item => {
    if (!item.roles) return true;
    return currentRole && item.roles.includes(currentRole);
  });

  const getUserInitials = () => {
    if (!user?.email) return 'U';
    return user.email.charAt(0).toUpperCase();
  };

  const getRoleLabel = (role: string | null) => {
    switch (role) {
      case 'owner': return 'Owner';
      case 'manager': return 'Manager';
      case 'staff': return 'Staff';
      default: return 'User';
    }
  };

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 bg-sidebar text-sidebar-foreground flex flex-col">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-sidebar-border">
        {(currentShop as any)?.logo_url ? (
          <img 
            src={(currentShop as any).logo_url} 
            alt={currentShop.name || 'Shop'} 
            className="w-10 h-10 rounded-xl object-cover"
          />
        ) : (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <Store className="w-5 h-5 text-primary-foreground" />
          </div>
        )}
        <div>
          <h1 className="text-lg font-bold truncate max-w-[150px]">{currentShop?.name || 'Aapnik'}</h1>
          <p className="text-xs text-sidebar-foreground/60">Shop Automation</p>
        </div>
      </div>

      {/* Shop Selector */}
      <div className="px-4 py-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-sidebar-accent hover:bg-sidebar-accent/80 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                  <Store className="w-4 h-4 text-primary" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-medium truncate max-w-[120px]">
                    {currentShop?.name || 'Select Shop'}
                  </p>
                  <p className="text-xs text-sidebar-foreground/60 capitalize">
                    {currentShop?.shop_type || 'No shop'}
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-sidebar-foreground/60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {userRoles.map((role) => (
              <DropdownMenuItem 
                key={role.shop_id}
                onClick={() => setCurrentShopId(role.shop_id)}
                className={role.shop_id === currentShopId ? 'bg-secondary' : ''}
              >
                <Store className="w-4 h-4 mr-2" />
                <div className="flex-1">
                  <p className="text-sm">{role.shop?.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{role.role}</p>
                </div>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto scrollbar-thin">
        {filteredNavItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                isActive ? 'nav-item-active' : 'nav-item',
                (item as any).highlight && !isActive && 'bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20'
              )}
            >
              <Icon className={cn("w-5 h-5", (item as any).highlight && "text-primary")} />
              <span>{t(item.label)}</span>
              {(item as any).highlight && (
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-primary/20 text-primary font-medium">NEW</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Section */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-sm font-semibold text-primary-foreground">
            {getUserInitials()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.email}</p>
            <p className="text-xs text-sidebar-foreground/60">{getRoleLabel(currentRole)}</p>
          </div>
          <button 
            onClick={signOut}
            className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4 text-sidebar-foreground/60" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
