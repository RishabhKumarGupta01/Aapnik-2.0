import React from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Package, Users, BarChart3 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

const QuickActions: React.FC = () => {
  const { t } = useLanguage();

  const actions = [
    { 
      icon: Receipt, 
      label: 'newSale', 
      path: '/billing',
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    },
    { 
      icon: Package, 
      label: 'addProduct', 
      path: '/inventory',
      color: 'text-success',
      bgColor: 'bg-success/10'
    },
    { 
      icon: Users, 
      label: 'addCustomer', 
      path: '/customers',
      color: 'text-accent',
      bgColor: 'bg-accent/10'
    },
    { 
      icon: BarChart3, 
      label: 'viewReports', 
      path: '/reports',
      color: 'text-warning',
      bgColor: 'bg-warning/10'
    },
  ];

  return (
    <div className="bg-card rounded-xl p-6 shadow-sm border border-border/50">
      <h3 className="text-lg font-semibold mb-4">{t('quickActions')}</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              to={action.path}
              className="quick-action-btn group"
            >
              <div className={`w-12 h-12 rounded-xl ${action.bgColor} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                <Icon className={`w-6 h-6 ${action.color}`} />
              </div>
              <span className="text-sm font-medium text-center">{t(action.label)}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default QuickActions;
