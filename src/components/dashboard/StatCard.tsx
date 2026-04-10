import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  variant?: 'default' | 'primary' | 'success' | 'warning';
}

const StatCard: React.FC<StatCardProps> = ({ 
  title, 
  value, 
  icon: Icon, 
  trend,
  variant = 'default' 
}) => {
  const cardClasses = {
    default: 'stat-card',
    primary: 'stat-card-gradient',
    success: 'stat-card-success',
    warning: 'stat-card-warning',
  };

  const iconBgClasses = {
    default: 'bg-primary/10',
    primary: 'bg-primary-foreground/20',
    success: 'bg-success-foreground/20',
    warning: 'bg-warning-foreground/20',
  };

  const iconColorClasses = {
    default: 'text-primary',
    primary: 'text-primary-foreground',
    success: 'text-success-foreground',
    warning: 'text-warning-foreground',
  };

  return (
    <div className={cn(cardClasses[variant], 'animate-scale-in')}>
      <div className="flex items-start justify-between">
        <div>
          <p className={cn(
            'text-sm font-medium mb-1',
            variant === 'default' ? 'text-muted-foreground' : 'opacity-80'
          )}>
            {title}
          </p>
          <p className="text-2xl md:text-3xl font-bold">{value}</p>
          
          {trend && (
            <div className={cn(
              'flex items-center gap-1 mt-2 text-sm font-medium',
              variant === 'default' 
                ? (trend.isPositive ? 'text-success' : 'text-destructive')
                : 'opacity-90'
            )}>
              {trend.isPositive ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              <span>{trend.isPositive ? '+' : ''}{trend.value}%</span>
            </div>
          )}
        </div>
        
        <div className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center',
          iconBgClasses[variant]
        )}>
          <Icon className={cn('w-6 h-6', iconColorClasses[variant])} />
        </div>
      </div>
    </div>
  );
};

export default StatCard;
