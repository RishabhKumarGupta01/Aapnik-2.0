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
  X,
  LogOut
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

const MobileNav: React.FC<MobileNavProps> = ({ open, onClose }) => {
  const location = useLocation();
  const { t } = useLanguage();
  const { currentRole, signOut } = useAuth();

  const navItems = [
    { path: '/', icon: LayoutDashboard, label: 'dashboard' },
    { path: '/billing', icon: Receipt, label: 'billing' },
    { path: '/inventory', icon: Package, label: 'inventory', roles: ['owner', 'manager'] },
    { path: '/customers', icon: Users, label: 'customers' },
    { path: '/suppliers', icon: Truck, label: 'suppliers', roles: ['owner', 'manager'] },
    { path: '/expenses', icon: Wallet, label: 'expenses' },
    { path: '/reports', icon: BarChart3, label: 'reports', roles: ['owner', 'manager'] },
    { path: '/settings', icon: Settings, label: 'settings', roles: ['owner'] },
  ];

  const filteredNavItems = navItems.filter(item => {
    if (!item.roles) return true;
    return currentRole && item.roles.includes(currentRole);
  });

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed left-0 top-0 z-50 h-full w-72 bg-sidebar text-sidebar-foreground lg:hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <Store className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Aapnik</h1>
              <p className="text-xs text-sidebar-foreground/60">Shop Automation</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {filteredNavItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={cn(
                  isActive ? 'nav-item-active' : 'nav-item'
                )}
              >
                <Icon className="w-5 h-5" />
                <span>{t(item.label)}</span>
              </Link>
            );
          })}
          <button 
            onClick={() => { signOut(); onClose(); }}
            className="nav-item w-full text-left"
          >
            <LogOut className="w-5 h-5" />
            <span>Sign Out</span>
          </button>
        </nav>
      </div>
    </>
  );
};

export default MobileNav;
