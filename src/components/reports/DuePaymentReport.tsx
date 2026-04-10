import React, { useMemo, useState } from 'react';
import { AlertCircle, TrendingDown, Users, Clock, Calendar, Phone, Banknote } from 'lucide-react';
import { useCustomers, useSales } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { exportToCSV } from '@/lib/csv-utils';
import { differenceInDays } from 'date-fns';
import CollectPaymentModal from '@/components/modals/CollectPaymentModal';

type Customer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  outstanding_balance?: number | null;
};

interface AgingBucket {
  label: string;
  range: string;
  count: number;
  amount: number;
  color: string;
  bgColor: string;
}

const DuePaymentReport: React.FC = () => {
  const { data: customers = [], isLoading: customersLoading } = useCustomers();
  const { data: sales = [], isLoading: salesLoading } = useSales();
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const isLoading = customersLoading || salesLoading;

  const handleCustomerClick = (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowPaymentModal(true);
  };

  const reportData = useMemo(() => {
    // Filter customers with outstanding balance
    const customersWithDue = customers.filter(
      (c) => Number(c.outstanding_balance || 0) > 0
    );

    // Calculate total outstanding
    const totalOutstanding = customersWithDue.reduce(
      (sum, c) => sum + Number(c.outstanding_balance || 0),
      0
    );

    // Get oldest unpaid sale date for each customer for aging
    const customerAging: Record<string, { oldestDueDate: Date; totalDue: number }> = {};

    sales.forEach((sale) => {
      if (
        sale.customer_id &&
        (sale.payment_status === 'partial' || sale.payment_status === 'due')
      ) {
        const saleDate = new Date(sale.created_at);
        if (
          !customerAging[sale.customer_id] ||
          saleDate < customerAging[sale.customer_id].oldestDueDate
        ) {
          customerAging[sale.customer_id] = {
            oldestDueDate: saleDate,
            totalDue: Number(sale.total_amount) - Number(sale.discount_amount || 0),
          };
        }
      }
    });

    // Calculate aging buckets
    const today = new Date();
    const agingBuckets: AgingBucket[] = [
      { label: '0-30 Days', range: '0-30', count: 0, amount: 0, color: 'text-primary', bgColor: 'bg-primary/10' },
      { label: '31-60 Days', range: '31-60', count: 0, amount: 0, color: 'text-amber-600', bgColor: 'bg-amber-500/10' },
      { label: '61-90 Days', range: '61-90', count: 0, amount: 0, color: 'text-orange-600', bgColor: 'bg-orange-500/10' },
      { label: '90+ Days', range: '90+', count: 0, amount: 0, color: 'text-destructive', bgColor: 'bg-destructive/10' },
    ];

    const customerDetails = customersWithDue.map((customer) => {
      const aging = customerAging[customer.id];
      const daysOverdue = aging
        ? differenceInDays(today, aging.oldestDueDate)
        : 0;
      const outstandingBalance = Number(customer.outstanding_balance || 0);

      // Assign to bucket
      let bucketIndex = 0;
      if (daysOverdue > 90) bucketIndex = 3;
      else if (daysOverdue > 60) bucketIndex = 2;
      else if (daysOverdue > 30) bucketIndex = 1;

      agingBuckets[bucketIndex].count += 1;
      agingBuckets[bucketIndex].amount += outstandingBalance;

      return {
        ...customer,
        daysOverdue,
        outstandingBalance,
        bucketLabel: agingBuckets[bucketIndex].label,
        bucketColor: agingBuckets[bucketIndex].color,
        bucketBgColor: agingBuckets[bucketIndex].bgColor,
      };
    });

    // Sort by amount (highest first)
    customerDetails.sort((a, b) => b.outstandingBalance - a.outstandingBalance);

    return {
      customersWithDue: customerDetails,
      totalOutstanding,
      totalCustomers: customersWithDue.length,
      agingBuckets,
    };
  }, [customers, sales]);

  const handleExport = () => {
    exportToCSV(
      reportData.customersWithDue.map((c) => ({
        name: c.name,
        phone: c.phone || '',
        email: c.email || '',
        outstanding_balance: c.outstandingBalance,
        days_overdue: c.daysOverdue,
        aging_bucket: c.bucketLabel,
      })),
      'due_payment_report',
      [
        { key: 'name', header: 'Customer Name' },
        { key: 'phone', header: 'Phone' },
        { key: 'email', header: 'Email' },
        { key: 'outstanding_balance', header: 'Outstanding Balance (₹)' },
        { key: 'days_overdue', header: 'Days Overdue' },
        { key: 'aging_bucket', header: 'Aging Bucket' },
      ]
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[300px] rounded-xl" />
      </div>
    );
  }

  const maxBucketAmount = Math.max(...reportData.agingBuckets.map((b) => b.amount), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-destructive" />
            Due Payment Report
          </h3>
          <p className="text-sm text-muted-foreground">
            Customers with outstanding balances and aging analysis
          </p>
        </div>
        {reportData.customersWithDue.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleExport}>
            Export Report
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-destructive" />
            </div>
          </div>
          <p className="text-2xl font-bold text-destructive">
            ₹{reportData.totalOutstanding.toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground">Total Outstanding</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
          </div>
          <p className="text-2xl font-bold">{reportData.totalCustomers}</p>
          <p className="text-sm text-muted-foreground">Customers with Due</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-bold">
            {reportData.agingBuckets[2].count + reportData.agingBuckets[3].count}
          </p>
          <p className="text-sm text-muted-foreground">Overdue 60+ Days</p>
        </div>
        <div className="bg-card rounded-xl p-4 border border-border/50">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-destructive" />
            </div>
          </div>
          <p className="text-2xl font-bold text-destructive">
            ₹{reportData.agingBuckets[3].amount.toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground">Critical (90+ Days)</p>
        </div>
      </div>

      {/* Aging Analysis */}
      <div className="bg-card rounded-xl p-6 border border-border/50">
        <h4 className="font-semibold mb-4">Aging Analysis</h4>
        <div className="space-y-4">
          {reportData.agingBuckets.map((bucket) => (
            <div key={bucket.range} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={`font-medium ${bucket.color}`}>{bucket.label}</span>
                  <Badge variant="secondary" className="text-xs">
                    {bucket.count} customers
                  </Badge>
                </div>
                <span className="font-semibold">₹{bucket.amount.toLocaleString()}</span>
              </div>
              <Progress
                value={(bucket.amount / maxBucketAmount) * 100}
                className="h-2"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Customer List */}
      <div className="bg-card rounded-xl border border-border/50">
        <div className="p-4 border-b border-border/50">
          <h4 className="font-semibold">Customers with Outstanding Balance</h4>
        </div>
        {reportData.customersWithDue.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="w-6 h-6 text-primary" />
            </div>
            <p className="text-muted-foreground">No customers with outstanding balance</p>
            <p className="text-sm text-muted-foreground mt-1">
              All payments are up to date!
            </p>
          </div>
        ) : (
          <ScrollArea className="h-[400px]">
            <div className="divide-y divide-border/50">
              {reportData.customersWithDue.map((customer) => (
                <div
                  key={customer.id}
                  className="p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h5 className="font-medium truncate">{customer.name}</h5>
                        <Badge
                          variant="outline"
                          className={`text-xs ${customer.bucketColor} ${customer.bucketBgColor} border-0`}
                        >
                          {customer.bucketLabel}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        {customer.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {customer.phone}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {customer.daysOverdue} days overdue
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex items-center gap-2">
                      <div>
                        <p className="font-bold text-destructive">
                          ₹{customer.outstandingBalance.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">Outstanding</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-primary"
                        onClick={() => handleCustomerClick({
                          id: customer.id,
                          name: customer.name,
                          phone: customer.phone,
                          email: customer.email,
                          outstanding_balance: customer.outstandingBalance,
                        })}
                      >
                        <Banknote className="w-4 h-4 mr-1" />
                        Collect
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      <CollectPaymentModal
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        customer={selectedCustomer}
      />
    </div>
  );
};

export default DuePaymentReport;
