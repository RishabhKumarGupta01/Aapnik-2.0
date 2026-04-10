import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { Bell, Package, AlertTriangle, IndianRupee, TrendingUp, Check, Trash2, Volume2, VolumeX, BellRing, Clock } from 'lucide-react';
import { useProducts, useCustomers, useSuppliers } from '@/hooks/useShopData';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { useLanguage } from '@/contexts/LanguageContext';
import { fmtCurrencyUI } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { toast } from 'sonner';

interface Notification {
  id: string;
  type: 'low_stock' | 'out_of_stock' | 'payment_due' | 'supplier_due' | 'trial_expiry';
  title: string;
  description: string;
  icon: React.ElementType;
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
}

// Generate a short alert beep using Web Audio API
const playAlertSound = () => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.frequency.value = 880;
    oscillator.type = 'sine';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.3);
    // Second beep
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.frequency.value = 1100;
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.35);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.65);
    osc2.start(ctx.currentTime + 0.35);
    osc2.stop(ctx.currentTime + 0.65);
  } catch {
    // Audio not supported
  }
};

const sendBrowserNotification = (title: string, body: string) => {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: 'aapnik-alert',
    });
  }
};

const NotificationDropdown: React.FC = () => {
  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const { data: suppliers = [] } = useSuppliers();
  const { currentShopId } = useAuth();
  const { isTrial, trialDaysLeft, isTrialExpired } = useSubscription(currentShopId);
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem('aapnik-notif-sound') !== 'false';
  });
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState(() => {
    return 'Notification' in window && Notification.permission === 'granted';
  });
  const prevCriticalIdsRef = useRef<Set<string>>(new Set());

  const notifications = useMemo<Notification[]>(() => {
    const notifs: Notification[] = [];

    // Out of stock products
    products
      .filter((p: any) => p.stock === 0 && p.is_active !== false)
      .forEach((p: any) => {
        notifs.push({
          id: `oos-${p.id}`,
          type: 'out_of_stock',
          title: 'Out of Stock',
          description: `${p.name} is out of stock`,
          icon: Package,
          severity: 'critical',
          timestamp: p.updated_at,
        });
      });

    // Low stock products
    products
      .filter((p: any) => p.stock > 0 && p.min_stock && p.stock <= p.min_stock && p.is_active !== false)
      .forEach((p: any) => {
        notifs.push({
          id: `low-${p.id}`,
          type: 'low_stock',
          title: 'Low Stock Alert',
          description: `${p.name} has only ${p.stock} ${p.unit || 'units'} left`,
          icon: AlertTriangle,
          severity: 'warning',
          timestamp: p.updated_at,
        });
      });

    // Customers with outstanding balance
    customers
      .filter((c: any) => (c.outstanding_balance || 0) > 0)
      .sort((a: any, b: any) => (b.outstanding_balance || 0) - (a.outstanding_balance || 0))
      .slice(0, 10)
      .forEach((c: any) => {
        notifs.push({
          id: `cust-${c.id}`,
          type: 'payment_due',
          title: 'Payment Pending',
          description: `${c.name} owes ${fmtCurrencyUI(c.outstanding_balance)}`,
          icon: IndianRupee,
          severity: c.outstanding_balance > 10000 ? 'critical' : 'warning',
          timestamp: c.updated_at,
        });
      });

    // Suppliers with outstanding balance
    suppliers
      .filter((s: any) => (s.outstanding_balance || 0) > 0)
      .sort((a: any, b: any) => (b.outstanding_balance || 0) - (a.outstanding_balance || 0))
      .slice(0, 5)
      .forEach((s: any) => {
        notifs.push({
          id: `sup-${s.id}`,
          type: 'supplier_due',
          title: 'Supplier Payment Due',
          description: `You owe ${fmtCurrencyUI(s.outstanding_balance)} to ${s.name}`,
          icon: TrendingUp,
          severity: s.outstanding_balance > 10000 ? 'critical' : 'info',
          timestamp: s.updated_at,
        });
      });

    // Trial expiry warning
    if (isTrial && !isTrialExpired && trialDaysLeft <= 3) {
      notifs.push({
        id: 'trial-expiring',
        type: 'trial_expiry',
        title: 'Pro Trial Ending Soon',
        description: trialDaysLeft === 0
          ? 'Your Pro trial expires today! Upgrade now to keep premium features.'
          : `Your Pro trial expires in ${trialDaysLeft} day${trialDaysLeft !== 1 ? 's' : ''}. Upgrade to keep your features.`,
        icon: Clock,
        severity: trialDaysLeft <= 1 ? 'critical' : 'warning',
        timestamp: new Date().toISOString(),
      });
    }

    if (isTrialExpired) {
      notifs.push({
        id: 'trial-expired',
        type: 'trial_expiry',
        title: 'Pro Trial Expired',
        description: 'Your Pro trial has ended. Upgrade to Pro to continue using premium features.',
        icon: Clock,
        severity: 'critical',
        timestamp: new Date().toISOString(),
      });
    }

    const severityOrder = { critical: 0, warning: 1, info: 2 };
    notifs.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    return notifs;
  }, [products, customers, suppliers, isTrial, trialDaysLeft, isTrialExpired]);

  // Detect new critical notifications and fire alerts
  useEffect(() => {
    const criticalIds = new Set(
      notifications.filter(n => n.severity === 'critical' && !dismissed.has(n.id)).map(n => n.id)
    );
    const newCritical = [...criticalIds].filter(id => !prevCriticalIdsRef.current.has(id));

    if (newCritical.length > 0 && prevCriticalIdsRef.current.size > 0) {
      // Play sound for new critical alerts
      if (soundEnabled) {
        playAlertSound();
      }
      // Send browser notification
      const firstNew = notifications.find(n => n.id === newCritical[0]);
      if (firstNew) {
        sendBrowserNotification(
          `⚠️ ${firstNew.title}`,
          newCritical.length > 1
            ? `${firstNew.description} and ${newCritical.length - 1} more alert(s)`
            : firstNew.description
        );
      }
    }
    prevCriticalIdsRef.current = criticalIds;
  }, [notifications, dismissed, soundEnabled]);

  const requestBrowserPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      toast.error('Browser notifications are not supported');
      return;
    }
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      setBrowserNotifEnabled(true);
      toast.success('Browser notifications enabled!');
      sendBrowserNotification('Aapnik Alerts', 'You will now receive critical alerts here.');
    } else {
      toast.error('Notification permission denied');
    }
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      localStorage.setItem('aapnik-notif-sound', String(next));
      if (next) playAlertSound(); // preview the sound
      return next;
    });
  }, []);

  const activeNotifications = notifications.filter(n => !dismissed.has(n.id));
  const unreadCount = activeNotifications.length;

  const handleDismiss = (id: string) => {
    setDismissed(prev => new Set(prev).add(id));
  };

  const handleDismissAll = () => {
    setDismissed(new Set(notifications.map(n => n.id)));
  };

  const severityColors = {
    critical: 'text-destructive bg-destructive/10 border-destructive/20',
    warning: 'text-amber-600 bg-amber-500/10 border-amber-500/20 dark:text-amber-400',
    info: 'text-blue-600 bg-blue-500/10 border-blue-500/20 dark:text-blue-400',
  };

  const severityBadge = {
    critical: 'destructive' as const,
    warning: 'secondary' as const,
    info: 'outline' as const,
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-destructive text-destructive-foreground rounded-full">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm">Notifications</h3>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs h-5">
                {unreadCount}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={toggleSound}
              title={soundEnabled ? 'Mute alert sounds' : 'Enable alert sounds'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-muted-foreground" />}
            </Button>
            {!browserNotifEnabled && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={requestBrowserPermission}
                title="Enable browser notifications"
              >
                <BellRing className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            )}
            {activeNotifications.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-7 text-muted-foreground hover:text-foreground"
                onClick={handleDismissAll}
              >
                <Check className="w-3 h-3 mr-1" />
                Clear all
              </Button>
            )}
          </div>
        </div>

        {/* Notification List */}
        <ScrollArea className="max-h-[400px]">
          {activeNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <Bell className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm font-medium">All caught up!</p>
              <p className="text-xs mt-1">No new notifications</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {activeNotifications.map((notification) => {
                const Icon = notification.icon;
                return (
                  <div
                    key={notification.id}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-muted/50 transition-colors group"
                  >
                    <div className={`mt-0.5 p-1.5 rounded-lg border ${severityColors[notification.severity]}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{notification.title}</p>
                        <Badge variant={severityBadge[notification.severity]} className="text-[10px] h-4 px-1.5 shrink-0">
                          {notification.severity === 'critical' ? 'Urgent' : notification.severity === 'warning' ? 'Alert' : 'Info'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {notification.description}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5"
                      onClick={() => handleDismiss(notification.id)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {/* Summary Footer */}
        {activeNotifications.length > 0 && (
          <div className="px-4 py-2.5 border-t border-border bg-muted/30">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {activeNotifications.filter(n => n.severity === 'critical').length} urgent • {activeNotifications.filter(n => n.severity === 'warning').length} alerts
              </span>
              <span>{activeNotifications.filter(n => n.type === 'low_stock' || n.type === 'out_of_stock').length} stock issues</span>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default NotificationDropdown;
