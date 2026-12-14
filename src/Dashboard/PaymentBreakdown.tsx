import { useMemo, useState } from 'react';
import { Banknote, Smartphone, CreditCard, Layers, type LucideIcon } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import {
  SPLIT_PAYMENT_MODE,
  getOrderPaymentAmounts,
  formatShortAmount,
} from '../utils/paymentUtils';
import type { Order } from '../types/billing';

interface BreakdownMeta {
  color: string;
  icon: LucideIcon;
  label?: string;
}

const ORDER_MODE_META: Record<string, BreakdownMeta> = {
  Cash: { color: '#E4212B', icon: Banknote },
  UPI: { color: '#FFC72C', icon: Smartphone },
  Card: { color: '#7C3AED', icon: CreditCard },
  [SPLIT_PAYMENT_MODE]: { color: '#10B981', icon: Layers },
};

const COLLECTION_META: Record<'Cash' | 'UPI' | 'Card', BreakdownMeta & { label: string }> = {
  Cash: { color: '#10B981', icon: Banknote, label: 'Cash (In Hand)' },
  UPI: { color: '#4F46E5', icon: Smartphone, label: 'UPI (Transfer)' },
  Card: { color: '#7C3AED', icon: CreditCard, label: 'Card' },
};

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const safeEnd = endAngle - startAngle >= 359.5 ? startAngle + 359.5 : endAngle;
  const x1 = cx + r * Math.cos(toRad(startAngle));
  const y1 = cy + r * Math.sin(toRad(startAngle));
  const x2 = cx + r * Math.cos(toRad(safeEnd));
  const y2 = cy + r * Math.sin(toRad(safeEnd));
  const large = safeEnd - startAngle > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

interface BreakdownItem {
  key: string;
  label: string;
  icon: LucideIcon;
  color: string;
  value: number;
  pct: number;
  subText: string;
}

export default function PaymentBreakdown({ ordersProp }: { ordersProp?: Order[] }) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const [viewMode, setViewMode] = useState<'collection' | 'orders'>('collection');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const { items, totalCount, totalAmount, splitParts } = useMemo(() => {
    const counts: Record<string, number> = { Cash: 0, UPI: 0, Card: 0, [SPLIT_PAYMENT_MODE]: 0 };
    const modeTotals: Record<string, number> = { Cash: 0, UPI: 0, Card: 0, [SPLIT_PAYMENT_MODE]: 0 };
    const collected: Record<'Cash' | 'UPI' | 'Card', number> = { Cash: 0, UPI: 0, Card: 0 };
    const splitSummary = { cash: 0, upi: 0 };

    ordersToUse.forEach((o) => {
      const mode = o.paymentMode || 'Cash';
      const ordTotal = Number(o.total) || 0;
      if (mode in counts) {
        counts[mode] += 1;
        modeTotals[mode] += ordTotal;
      }

      const { cash, upi, card } = getOrderPaymentAmounts(o);
      collected.Cash += cash;
      collected.UPI += upi;
      collected.Card += card;

      if (mode === SPLIT_PAYMENT_MODE) {
        splitSummary.cash += cash;
        splitSummary.upi += upi;
      }
    });

    const grandAmount = ordersToUse.reduce((s, o) => s + (Number(o.total) || 0), 0);

    if (viewMode === 'collection') {
      const denom = grandAmount || 1;
      const collectionItems: BreakdownItem[] = (Object.keys(COLLECTION_META) as Array<'Cash' | 'UPI' | 'Card'>).map(
        (key) => ({
          key,
          label: COLLECTION_META[key].label,
          icon: COLLECTION_META[key].icon,
          color: COLLECTION_META[key].color,
          value: collected[key],
          pct: grandAmount > 0 ? Math.round((collected[key] / denom) * 100) : 0,
          subText: `₹${collected[key].toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        })
      );
      return {
        totalCount: ordersToUse.length,
        totalAmount: grandAmount,
        splitParts: splitSummary,
        items: collectionItems,
      };
    }

    const denom = ordersToUse.length || 1;
    const orderItems: BreakdownItem[] = Object.keys(ORDER_MODE_META).map((key) => ({
      key,
      label: key,
      icon: ORDER_MODE_META[key].icon,
      color: ORDER_MODE_META[key].color,
      value: counts[key],
      pct: ordersToUse.length > 0 ? Math.round((counts[key] / denom) * 100) : 0,
      subText:
        key === SPLIT_PAYMENT_MODE && counts[key] > 0
          ? `${counts[key]} txn · ₹${formatShortAmount(modeTotals[key])} (Cash ₹${formatShortAmount(splitSummary.cash)} + UPI ₹${formatShortAmount(splitSummary.upi)})`
          : `${counts[key]} txn · ₹${modeTotals[key].toLocaleString('en-IN')}`,
    }));
    return {
      totalCount: ordersToUse.length,
      totalAmount: grandAmount,
      splitParts: splitSummary,
      items: orderItems,
    };
  }, [ordersToUse, viewMode]);

  const R_OUTER = 58;
  const R_INNER = 36;
  const CX = 74;
  const CY = 74;
  const totalMetric = items.reduce((s, d) => s + d.value, 0);

  const segments = useMemo(() => {
    const result: Array<BreakdownItem & { startAngle: number; endAngle: number }> = [];
    let angle = -90;
    for (const d of items) {
      const sweep = totalMetric > 0 ? (d.value / totalMetric) * 360 : 0;
      const gap = sweep > 6 ? 2 : 0;
      result.push({
        ...d,
        startAngle: angle,
        endAngle: angle + Math.max(0, sweep - gap),
      });
      angle += sweep;
    }
    return result;
  }, [items, totalMetric]);

  const activeItem = hoveredKey ? items.find((i) => i.key === hoveredKey) : null;

  return (
    <div
      className="bg-white rounded-3xl p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp flex flex-col justify-between"
      style={{ animationDelay: '240ms' }}
    >
      <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
        <div>
          <h3 className="font-extrabold text-bk-charcoal text-base">Payment Breakdown</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {viewMode === 'collection'
              ? 'Actual Cash / UPI / Card collected'
              : 'Distribution by bill payment mode'}
          </p>
        </div>

        <div className="flex items-center bg-bk-cream p-1 rounded-xl border border-bk-gold/30 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('collection')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition active:scale-95 ${
              viewMode === 'collection'
                ? 'bg-bk-charcoal text-white shadow-xs'
                : 'text-bk-charcoal/65 hover:text-bk-charcoal'
            }`}
          >
            By Amount
          </button>
          <button
            type="button"
            onClick={() => setViewMode('orders')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition active:scale-95 ${
              viewMode === 'orders'
                ? 'bg-bk-charcoal text-white shadow-xs'
                : 'text-bk-charcoal/65 hover:text-bk-charcoal'
            }`}
          >
            By Bills
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <svg
          width={148}
          height={148}
          viewBox="0 0 148 148"
          className="shrink-0"
          onMouseLeave={() => setHoveredKey(null)}
        >
          {totalMetric === 0 ? (
            <circle
              cx={CX}
              cy={CY}
              r={(R_OUTER + R_INNER) / 2}
              fill="none"
              stroke="#f3ece4"
              strokeWidth={R_OUTER - R_INNER}
            />
          ) : (
            segments.map((seg) => {
              if (seg.value <= 0) return null;
              const isHovered = hoveredKey === seg.key;
              return (
                <path
                  key={seg.key}
                  d={describeArc(CX, CY, (R_OUTER + R_INNER) / 2, seg.startAngle, seg.endAngle)}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? R_OUTER - R_INNER + 4 : R_OUTER - R_INNER}
                  strokeLinecap="round"
                  opacity={hoveredKey && !isHovered ? 0.45 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredKey(seg.key)}
                />
              );
            })
          )}

          <text x={CX} y={CY - 4} textAnchor="middle" fontSize={17} fontWeight={900} fill="#2A1B1B">
            {activeItem
              ? `${activeItem.pct}%`
              : viewMode === 'collection'
              ? `₹${formatShortAmount(totalAmount)}`
              : totalCount}
          </text>
          <text x={CX} y={CY + 13} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#9ca3af">
            {activeItem
              ? activeItem.key
              : viewMode === 'collection'
              ? 'collected'
              : `order${totalCount !== 1 ? 's' : ''}`}
          </text>
        </svg>

        <div className="flex-1 w-full space-y-2.5">
          {items.map((d) => {
            const Icon = d.icon;
            const isHovered = hoveredKey === d.key;
            return (
              <div
                key={d.key}
                onMouseEnter={() => setHoveredKey(d.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isHovered ? 'bg-bk-cream/80' : 'hover:bg-bk-cream/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-bk-charcoal">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: d.color }}
                    />
                    <Icon size={13} className="text-bk-charcoal/70 shrink-0" />
                    <span>{d.label}</span>
                  </span>
                  <span className="text-xs font-black text-bk-charcoal">{d.pct}%</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${d.pct}%`, background: d.color }}
                  />
                </div>
                <p className="text-[10.5px] font-semibold text-gray-500 mt-1 truncate">
                  {d.subText}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {viewMode === 'collection' && (splitParts.cash > 0 || splitParts.upi > 0) && (
        <div className="mt-3 pt-2.5 border-t border-bk-cream flex items-center justify-between text-[11px] text-gray-500">
          <span className="font-semibold">From Cash + UPI split bills:</span>
          <span className="font-extrabold text-bk-charcoal">
            Cash ₹{formatShortAmount(splitParts.cash)} · UPI ₹{formatShortAmount(splitParts.upi)}
          </span>
        </div>
      )}
    </div>
  );
}

