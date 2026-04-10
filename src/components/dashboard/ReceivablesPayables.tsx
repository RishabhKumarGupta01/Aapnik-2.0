import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Users, Truck, AlertTriangle, Banknote, Phone, ChevronRight } from 'lucide-react';
import { useCustomers, useSuppliers, useSales, usePurchases } from '@/hooks/useShopData';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { differenceInDays, parseISO } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell,
} from 'recharts';
import CollectPaymentModal from '@/components/modals/CollectPaymentModal';
import CollectSupplierPaymentModal from '@/components/modals/CollectSupplierPaymentModal';

type BucketKey = 'current' | 'd30' | 'd60' | 'd90' | 'd90plus';
type DrilldownType = 'receivables' | 'payables';

interface EntityWithAging {
  id: string;
  name: string;
  phone?: string | null;
  outstanding_balance: number;
  agingDays: number;
  bucket: BucketKey;
}

const BUCKET_LABELS: Record<BucketKey, string> = {
  current: 'Current',
  d30: '1-30 Days',
  d60: '31-60 Days',
  d90: '61-90 Days',
  d90plus: '90+ Days',
};

const BUCKET_COLORS: Record<BucketKey, string> = {
  current: 'bg-emerald-500/10 text-emerald-600',
  d30: 'bg-primary/10 text-primary',
  d60: 'bg-amber-500/10 text-amber-600',
  d90: 'bg-orange-500/10 text-orange-600',
  d90plus: 'bg-destructive/10 text-destructive',
};

function getBucket(days: number): BucketKey {
  if (days <= 0) return 'current';
  if (days <= 30) return 'd30';
  if (days <= 60) return 'd60';
  if (days <= 90) return 'd90';
  return 'd90plus';
}

const ReceivablesPayables: React.FC = () => {
  const { data: customers = [], isLoading: cL } = useCustomers();
  const { data: suppliers = [], isLoading: sL } = useSuppliers();
  const { data: sales = [], isLoading: saL } = useSales();
  const { data: purchases = [], isLoading: pL } = usePurchases();

  const [drilldown, setDrilldown] = useState<{ type: DrilldownType; bucket: BucketKey | 'all' } | null>(null);
  const [payCustomer, setPayCustomer] = useState<{ id: string; name: string; outstanding_balance?: number | null } | null>(null);
  const [paySupplier, setPaySupplier] = useState<{ id: string; name: string; outstanding_balance?: number | null } | null>(null);

  const isLoading = cL || sL || saL || pL;

  const { analysis, customerAging, supplierAging } = useMemo(() => {
    const now = new Date();

    // --- Receivables ---
    const customersWithDue = customers.filter(c => Number(c.outstanding_balance || 0) > 0);
    const totalReceivables = customersWithDue.reduce((s, c) => s + Number(c.outstanding_balance || 0), 0);

    const customerOldestDue = new Map<string, Date>();
    sales.forEach(sale => {
      if (sale.customer_id && sale.payment_status === 'due') {
        const saleDate = parseISO(sale.created_at);
        const existing = customerOldestDue.get(sale.customer_id);
        if (!existing || saleDate < existing) customerOldestDue.set(sale.customer_id, saleDate);
      }
    });

    const recBuckets = { current: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    const recCounts = { current: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    const custAging: EntityWithAging[] = [];

    customersWithDue.forEach(c => {
      const amt = Number(c.outstanding_balance || 0);
      const oldest = customerOldestDue.get(c.id);
      const days = oldest ? differenceInDays(now, oldest) : 0;
      const bucket = getBucket(days);
      recBuckets[bucket] += amt;
      recCounts[bucket]++;
      custAging.push({ id: c.id, name: c.name, phone: c.phone, outstanding_balance: amt, agingDays: days, bucket });
    });

    // --- Payables ---
    const suppliersWithDue = suppliers.filter(s => Number(s.outstanding_balance || 0) > 0);
    const totalPayables = suppliersWithDue.reduce((s, sup) => s + Number(sup.outstanding_balance || 0), 0);

    const supplierOldestDue = new Map<string, Date>();
    (purchases as any[]).forEach(p => {
      if (p.supplier_id && (p.payment_status === 'pending' || p.payment_status === 'due')) {
        const pDate = parseISO(p.created_at);
        const existing = supplierOldestDue.get(p.supplier_id);
        if (!existing || pDate < existing) supplierOldestDue.set(p.supplier_id, pDate);
      }
    });

    const payBuckets = { current: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    const payCounts = { current: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    const supAging: EntityWithAging[] = [];

    suppliersWithDue.forEach(s => {
      const amt = Number(s.outstanding_balance || 0);
      const oldest = supplierOldestDue.get(s.id);
      const days = oldest ? differenceInDays(now, oldest) : 0;
      const bucket = getBucket(days);
      payBuckets[bucket] += amt;
      payCounts[bucket]++;
      supAging.push({ id: s.id, name: s.name, phone: s.phone, outstanding_balance: amt, agingDays: days, bucket });
    });

    const chartData = [
      { bucket: 'Current', key: 'current' as BucketKey, receivables: recBuckets.current, payables: payBuckets.current, receivableCount: recCounts.current, payableCount: payCounts.current },
      { bucket: '1-30 Days', key: 'd30' as BucketKey, receivables: recBuckets.d30, payables: payBuckets.d30, receivableCount: recCounts.d30, payableCount: payCounts.d30 },
      { bucket: '31-60 Days', key: 'd60' as BucketKey, receivables: recBuckets.d60, payables: payBuckets.d60, receivableCount: recCounts.d60, payableCount: payCounts.d60 },
      { bucket: '61-90 Days', key: 'd90' as BucketKey, receivables: recBuckets.d90, payables: payBuckets.d90, receivableCount: recCounts.d90, payableCount: payCounts.d90 },
      { bucket: '90+ Days', key: 'd90plus' as BucketKey, receivables: recBuckets.d90plus, payables: payBuckets.d90plus, receivableCount: recCounts.d90plus, payableCount: payCounts.d90plus },
    ];

    const netPosition = totalReceivables - totalPayables;

    return {
      analysis: {
        totalReceivables, totalPayables, netPosition,
        receivableCustomers: customersWithDue.length,
        payableSuppliers: suppliersWithDue.length,
        chartData,
        overdueReceivables: recBuckets.d60 + recBuckets.d90 + recBuckets.d90plus,
        overduePayables: payBuckets.d60 + payBuckets.d90 + payBuckets.d90plus,
      },
      customerAging: custAging.sort((a, b) => b.outstanding_balance - a.outstanding_balance),
      supplierAging: supAging.sort((a, b) => b.outstanding_balance - a.outstanding_balance),
    };
  }, [customers, suppliers, sales, purchases]);

  const drilldownEntities = useMemo(() => {
    if (!drilldown) return [];
    const list = drilldown.type === 'receivables' ? customerAging : supplierAging;
    if (drilldown.bucket === 'all') return list;
    return list.filter(e => e.bucket === drilldown.bucket);
  }, [drilldown, customerAging, supplierAging]);

  const handleBarClick = (data: any) => {
    if (!data?.activePayload?.[0]) return;
    const entry = data.activePayload[0].payload;
    const bucketKey = entry.key as BucketKey;
    if (entry.receivables > 0 && entry.payables > 0) {
      setDrilldown({ type: 'receivables', bucket: bucketKey });
    } else if (entry.receivables > 0) {
      setDrilldown({ type: 'receivables', bucket: bucketKey });
    } else if (entry.payables > 0) {
      setDrilldown({ type: 'payables', bucket: bucketKey });
    }
  };

  if (isLoading) return <Skeleton className="h-[400px] rounded-xl" />;

  return (
    <div className="bg-card rounded-xl border border-border/50 p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Receivables vs Payables</h2>
        <p className="text-sm text-muted-foreground">Click any bucket or row to drill down</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button onClick={() => setDrilldown({ type: 'receivables', bucket: 'all' })} className="text-left">
          <MiniCard label="Total Receivables" value={analysis.totalReceivables} icon={ArrowDownLeft}
            color="text-emerald-600" bg="bg-emerald-500/10" sub={`${analysis.receivableCustomers} customers`} clickable />
        </button>
        <button onClick={() => setDrilldown({ type: 'payables', bucket: 'all' })} className="text-left">
          <MiniCard label="Total Payables" value={analysis.totalPayables} icon={ArrowUpRight}
            color="text-amber-600" bg="bg-amber-500/10" sub={`${analysis.payableSuppliers} suppliers`} clickable />
        </button>
        <MiniCard label="Net Position" value={analysis.netPosition}
          icon={analysis.netPosition >= 0 ? Users : Truck}
          color={analysis.netPosition >= 0 ? 'text-primary' : 'text-destructive'}
          bg={analysis.netPosition >= 0 ? 'bg-primary/10' : 'bg-destructive/10'}
          sub={analysis.netPosition >= 0 ? 'Net receivable' : 'Net payable'} />
        <MiniCard label="Overdue (60+ days)" value={analysis.overdueReceivables + analysis.overduePayables}
          icon={AlertTriangle} color="text-destructive" bg="bg-destructive/10" sub="Needs attention" />
      </div>

      {/* Aging Chart */}
      {analysis.chartData.some(d => d.receivables > 0 || d.payables > 0) ? (
        <div className="h-[280px] cursor-pointer">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analysis.chartData} barGap={4} onClick={handleBarClick}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value: number, name: string) => [`₹${value.toLocaleString('en-IN')}`, name]}
                contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
              />
              <Legend />
              <Bar dataKey="receivables" name="Receivables" fill="hsl(142, 76%, 36%)" radius={[4, 4, 0, 0]} className="cursor-pointer" />
              <Bar dataKey="payables" name="Payables" fill="hsl(45, 93%, 47%)" radius={[4, 4, 0, 0]} className="cursor-pointer" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[200px] flex items-center justify-center text-muted-foreground">
          No outstanding receivables or payables
        </div>
      )}

      {/* Aging Table with clickable rows */}
      {(analysis.totalReceivables > 0 || analysis.totalPayables > 0) && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 font-medium text-muted-foreground">Aging Bucket</th>
                <th className="text-right py-2 font-medium text-emerald-600">Receivables</th>
                <th className="text-right py-2 font-medium text-muted-foreground">Count</th>
                <th className="text-right py-2 font-medium text-amber-600">Payables</th>
                <th className="text-right py-2 font-medium text-muted-foreground">Count</th>
                <th className="text-right py-2 font-medium text-primary">Net</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {analysis.chartData.map((row) => {
                const net = row.receivables - row.payables;
                const hasData = row.receivables > 0 || row.payables > 0;
                return (
                  <tr
                    key={row.bucket}
                    className={cn('border-b border-border/50', hasData && 'cursor-pointer hover:bg-muted/50 transition-colors')}
                    onClick={() => {
                      if (!hasData) return;
                      setDrilldown({
                        type: row.receivables >= row.payables ? 'receivables' : 'payables',
                        bucket: row.key,
                      });
                    }}
                  >
                    <td className="py-2 font-medium">{row.bucket}</td>
                    <td className="py-2 text-right font-mono text-emerald-600">₹{row.receivables.toLocaleString('en-IN')}</td>
                    <td className="py-2 text-right text-muted-foreground">{row.receivableCount}</td>
                    <td className="py-2 text-right font-mono text-amber-600">₹{row.payables.toLocaleString('en-IN')}</td>
                    <td className="py-2 text-right text-muted-foreground">{row.payableCount}</td>
                    <td className={cn('py-2 text-right font-mono font-medium', net >= 0 ? 'text-emerald-600' : 'text-destructive')}>
                      {net >= 0 ? '+' : '−'}₹{Math.abs(net).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 text-right">
                      {hasData && <ChevronRight className="w-4 h-4 text-muted-foreground inline" />}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-border font-semibold">
                <td className="py-2">Total</td>
                <td className="py-2 text-right font-mono text-emerald-600">₹{analysis.totalReceivables.toLocaleString('en-IN')}</td>
                <td className="py-2 text-right text-muted-foreground">{analysis.receivableCustomers}</td>
                <td className="py-2 text-right font-mono text-amber-600">₹{analysis.totalPayables.toLocaleString('en-IN')}</td>
                <td className="py-2 text-right text-muted-foreground">{analysis.payableSuppliers}</td>
                <td className={cn('py-2 text-right font-mono', analysis.netPosition >= 0 ? 'text-emerald-600' : 'text-destructive')}>
                  {analysis.netPosition >= 0 ? '+' : '−'}₹{Math.abs(analysis.netPosition).toLocaleString('en-IN')}
                </td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Drilldown Sheet */}
      <Sheet open={!!drilldown} onOpenChange={(open) => !open && setDrilldown(null)}>
        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              {drilldown?.type === 'receivables' ? (
                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
              ) : (
                <ArrowUpRight className="w-5 h-5 text-amber-600" />
              )}
              {drilldown?.type === 'receivables' ? 'Receivables' : 'Payables'}
              {drilldown?.bucket !== 'all' && (
                <Badge variant="outline" className="ml-1">
                  {BUCKET_LABELS[drilldown?.bucket as BucketKey]}
                </Badge>
              )}
            </SheetTitle>
          </SheetHeader>

          <div className="mt-4 flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant={drilldown?.bucket === 'all' ? 'default' : 'outline'}
              onClick={() => drilldown && setDrilldown({ ...drilldown, bucket: 'all' })}
            >
              All
            </Button>
            {(['current', 'd30', 'd60', 'd90', 'd90plus'] as BucketKey[]).map(b => (
              <Button
                key={b}
                size="sm"
                variant={drilldown?.bucket === b ? 'default' : 'outline'}
                onClick={() => drilldown && setDrilldown({ ...drilldown, bucket: b })}
              >
                {BUCKET_LABELS[b]}
              </Button>
            ))}
            {/* Toggle receivables/payables */}
            <div className="ml-auto flex gap-1">
              <Button
                size="sm"
                variant={drilldown?.type === 'receivables' ? 'default' : 'ghost'}
                onClick={() => drilldown && setDrilldown({ ...drilldown, type: 'receivables' })}
              >
                Receivables
              </Button>
              <Button
                size="sm"
                variant={drilldown?.type === 'payables' ? 'default' : 'ghost'}
                onClick={() => drilldown && setDrilldown({ ...drilldown, type: 'payables' })}
              >
                Payables
              </Button>
            </div>
          </div>

          <ScrollArea className="mt-4 h-[calc(100vh-200px)]">
            <div className="space-y-2 pr-4">
              {drilldownEntities.length === 0 ? (
                <div className="text-center text-muted-foreground py-12">
                  No {drilldown?.type} in this bucket
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground mb-3">
                    {drilldownEntities.length} {drilldown?.type === 'receivables' ? 'customers' : 'suppliers'} •
                    Total: ₹{drilldownEntities.reduce((s, e) => s + e.outstanding_balance, 0).toLocaleString('en-IN')}
                  </p>
                  {drilldownEntities.map(entity => (
                    <div key={entity.id} className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{entity.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {entity.phone && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {entity.phone}
                            </span>
                          )}
                          <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0', BUCKET_COLORS[entity.bucket])}>
                            {entity.agingDays > 0 ? `${entity.agingDays}d overdue` : 'Current'}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-semibold text-sm">₹{entity.outstanding_balance.toLocaleString('en-IN')}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0"
                        onClick={() => {
                          if (drilldown?.type === 'receivables') {
                            setPayCustomer({ id: entity.id, name: entity.name, outstanding_balance: entity.outstanding_balance });
                          } else {
                            setPaySupplier({ id: entity.id, name: entity.name, outstanding_balance: entity.outstanding_balance });
                          }
                        }}
                      >
                        <Banknote className="w-4 h-4 mr-1" />
                        {drilldown?.type === 'receivables' ? 'Collect' : 'Pay'}
                      </Button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Payment Modals */}
      <CollectPaymentModal
        open={!!payCustomer}
        onOpenChange={(open) => !open && setPayCustomer(null)}
        customer={payCustomer}
      />
      <CollectSupplierPaymentModal
        open={!!paySupplier}
        onOpenChange={(open) => !open && setPaySupplier(null)}
        supplier={paySupplier}
      />
    </div>
  );
};

const MiniCard: React.FC<{
  label: string; value: number; icon: React.ElementType; color: string; bg: string; sub: string; clickable?: boolean;
}> = ({ label, value, icon: Icon, color, bg, sub, clickable }) => (
  <div className={cn('rounded-lg border border-border/50 p-3', clickable && 'hover:bg-muted/50 transition-colors')}>
    <div className="flex items-center gap-2 mb-1">
      <div className={cn('w-7 h-7 rounded-md flex items-center justify-center', bg)}>
        <Icon className={cn('w-3.5 h-3.5', color)} />
      </div>
      {clickable && <ChevronRight className="w-3.5 h-3.5 text-muted-foreground ml-auto" />}
    </div>
    <p className="text-lg font-bold font-mono">₹{Math.abs(value).toLocaleString('en-IN')}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="text-xs text-muted-foreground/60">{sub}</p>
  </div>
);

export default ReceivablesPayables;
