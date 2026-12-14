import { useMemo, useState } from 'react';
import { Trophy, Flame, IndianRupee } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import type { Order } from '../types/billing';

const MEDAL = ['🥇', '🥈', '🥉'];

interface TopItemRow {
  name: string;
  qty: number;
  revenue: number;
}

export default function TopItemsTable({ ordersProp }: { ordersProp?: Order[] }) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const [sortBy, setSortBy] = useState<'qty' | 'revenue'>('qty');

  const { topItems, totalQtyAll, totalRevAll } = useMemo(() => {
    const map: Record<string, TopItemRow> = {};
    let qtySum = 0;
    let revSum = 0;

    ordersToUse.forEach((o) => {
      (o.items || []).forEach((it) => {
        const k = it.name;
        const q = Number(it.qty) || 0;
        const r = (Number(it.unitPrice) || 0) * q;
        if (!map[k]) map[k] = { name: it.name, qty: 0, revenue: 0 };
        map[k].qty += q;
        map[k].revenue += r;
        qtySum += q;
        revSum += r;
      });
    });

    const sorted = Object.values(map)
      .sort((a, b) => (sortBy === 'revenue' ? b.revenue - a.revenue : b.qty - a.qty))
      .slice(0, 7);

    return { topItems: sorted, totalQtyAll: qtySum, totalRevAll: revSum };
  }, [ordersToUse, sortBy]);

  const maxMetric =
    sortBy === 'revenue' ? topItems[0]?.revenue || 1 : topItems[0]?.qty || 1;

  return (
    <div
      className="bg-white rounded-3xl p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp flex flex-col justify-between"
      style={{ animationDelay: '300ms' }}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Trophy size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-bk-charcoal text-base">Top Selling Items</h3>
              <p className="text-xs text-gray-400">
                {totalQtyAll} total item{totalQtyAll !== 1 ? 's' : ''} sold in period
              </p>
            </div>
          </div>

          <div className="flex items-center bg-bk-cream p-1 rounded-xl border border-bk-gold/30 shrink-0">
            <button
              type="button"
              onClick={() => setSortBy('qty')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition active:scale-95 ${
                sortBy === 'qty'
                  ? 'bg-bk-red text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <Flame size={11} />
              <span>By Qty</span>
            </button>
            <button
              type="button"
              onClick={() => setSortBy('revenue')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition active:scale-95 ${
                sortBy === 'revenue'
                  ? 'bg-bk-red text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <IndianRupee size={11} />
              <span>By Sales</span>
            </button>
          </div>
        </div>

        {topItems.length === 0 ? (
          <p className="text-center text-gray-400 py-10 text-sm">No orders in this period yet.</p>
        ) : (
          <div className="space-y-2.5">
            {topItems.map((item, idx) => {
              const currentMetric = sortBy === 'revenue' ? item.revenue : item.qty;
              const widthPct = Math.max(4, Math.round((currentMetric / maxMetric) * 100));
              const shareDenom = sortBy === 'revenue' ? totalRevAll || 1 : totalQtyAll || 1;
              const sharePct = Math.round((currentMetric / shareDenom) * 100);

              return (
                <div
                  key={item.name}
                  className="group p-2 -mx-2 rounded-xl hover:bg-bk-cream/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base leading-none shrink-0">
                        {MEDAL[idx] || (
                          <span className="w-5 h-5 text-[11px] text-gray-500 bg-gray-100 rounded-full font-extrabold inline-flex items-center justify-center">
                            {idx + 1}
                          </span>
                        )}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-bk-charcoal truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        {item.qty} sold · {sharePct}%
                      </span>
                      <span className="text-xs sm:text-sm font-black text-bk-red min-w-[54px] text-right">
                        ₹{item.revenue.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-bk-cream rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${widthPct}%`,
                        background:
                          idx === 0
                            ? 'linear-gradient(90deg, #E4212B, #FFC72C)'
                            : idx === 1
                            ? 'linear-gradient(90deg, #FFC72C, #E8A800)'
                            : '#2A1B1B',
                        opacity: idx > 2 ? 0.65 : 1,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

