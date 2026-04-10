import React, { useMemo, useState } from 'react';
import { useSales, useCustomers } from '@/hooks/useShopData';
import IndiaMapSVG from './IndiaMapSVG';
import StateDrilldownSheet from './StateDrilldownSheet';

interface StateSalesData {
  state: string;
  amount: number;
  count: number;
}

const formatAmount = (n: number) => {
  if (n >= 100000) return (n / 100000).toFixed(2) + ' L';
  if (n >= 1000) return (n / 1000).toFixed(2) + ' K';
  return n.toString();
};

const PALETTE = [
  'hsl(168, 60%, 40%)',  // teal/green
  'hsl(25, 85%, 55%)',   // orange
  'hsl(43, 85%, 55%)',   // amber/yellow
  'hsl(217, 70%, 55%)',  // blue
];

const StateSalesMap: React.FC = () => {
  const { data: sales = [] } = useSales();
  const { data: customers = [] } = useCustomers();
  const [selectedState, setSelectedState] = useState<string | null>(null);

  const stateData = useMemo(() => {
    const customerStateMap: Record<string, string> = {};
    customers.forEach(c => {
      if ((c as any).state) {
        customerStateMap[c.id] = (c as any).state;
      }
    });

    const stateMap: Record<string, { amount: number; count: number }> = {};
    (sales as any[]).forEach(sale => {
      const state = sale.customer_id ? customerStateMap[sale.customer_id] : null;
      if (state) {
        if (!stateMap[state]) stateMap[state] = { amount: 0, count: 0 };
        stateMap[state].amount += Number(sale.total_amount);
        stateMap[state].count += 1;
      }
    });

    return Object.entries(stateMap)
      .map(([state, data]) => ({ state, ...data }))
      .sort((a, b) => b.amount - a.amount);
  }, [sales, customers]);

  // Build dynamic color ranges from actual data
  const colorRanges = useMemo(() => {
    if (stateData.length === 0) return [];
    const amounts = stateData.map(d => d.amount).filter(a => a > 0);
    if (amounts.length === 0) return [];

    const max = Math.max(...amounts);
    const min = Math.min(...amounts);

    if (amounts.length <= 4) {
      // Few states — one color per state
      const sorted = [...amounts].sort((a, b) => b - a);
      return sorted.map((amt, i) => ({
        min: amt,
        max: amt,
        color: PALETTE[i % PALETTE.length],
        label: formatAmount(amt),
      }));
    }

    // 4 buckets
    const step = (max - min) / 4;
    return [
      { min: min + step * 3, max: max, color: PALETTE[0], label: `${formatAmount(min + step * 3)} - ${formatAmount(max)}` },
      { min: min + step * 2, max: min + step * 3, color: PALETTE[1], label: `${formatAmount(min + step * 2)} - ${formatAmount(min + step * 3)}` },
      { min: min + step, max: min + step * 2, color: PALETTE[2], label: `${formatAmount(min + step)} - ${formatAmount(min + step * 2)}` },
      { min: 0, max: min + step, color: PALETTE[3], label: `0 - ${formatAmount(min + step)}` },
    ];
  }, [stateData]);

  const getColor = (amount: number) => {
    if (amount === 0) return 'hsl(var(--muted))';
    for (const range of colorRanges) {
      if (amount >= range.min && amount <= range.max) return range.color;
    }
    // Fallback: find closest
    if (colorRanges.length > 0) return colorRanges[colorRanges.length - 1].color;
    return 'hsl(var(--muted))';
  };

  const topStates = stateData.slice(0, 5);

  const stateAmounts = useMemo(() => {
    const map: Record<string, number> = {};
    stateData.forEach(d => { map[d.state] = d.amount; });
    return map;
  }, [stateData]);

  return (
    <div className="bg-card rounded-xl p-6 border border-border/50">
      <h3 className="text-lg font-semibold mb-4">Total Sale</h3>

      {stateData.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p className="text-sm">No state-wise sales data yet.</p>
          <p className="text-xs mt-1">Add a state to your customers to see sales distribution.</p>
        </div>
      ) : (
        <div className="relative">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4">
            {/* India Map */}
            <IndiaMapSVG stateAmounts={stateAmounts} getColor={getColor} onStateClick={(name) => setSelectedState(name)} />

            {/* Legend + Top States */}
            <div className="space-y-4 self-center">
              {/* Color Legend */}
              <div className="border border-dashed border-border rounded-lg p-3">
                <p className="text-sm font-semibold mb-2">Sale</p>
                <div className="space-y-1.5">
                  {colorRanges.map((range, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <div
                        className="w-3 h-3 rounded-sm flex-shrink-0"
                        style={{ backgroundColor: range.color }}
                      />
                      <span className="text-muted-foreground">{range.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top States */}
              {topStates.length > 0 && (
                <div className="border border-dashed border-border rounded-lg p-3">
                  <p className="text-sm font-semibold mb-2">Top Sale State list</p>
                  <div className="space-y-1.5">
                    {topStates.map((s, i) => (
                      <button
                        key={s.state}
                        className="flex items-center gap-2 w-full text-left hover:bg-muted/50 rounded-md px-1 py-0.5 transition-colors"
                        onClick={() => setSelectedState(s.state)}
                      >
                        <span
                          className="w-5 h-5 rounded flex-shrink-0 text-xs font-bold flex items-center justify-center text-primary-foreground"
                          style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                        >
                          {i + 1}
                        </span>
                        <span className="text-sm">{s.state}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <StateDrilldownSheet
        stateName={selectedState}
        open={!!selectedState}
        onClose={() => setSelectedState(null)}
      />
    </div>
  );
};

export default StateSalesMap;
