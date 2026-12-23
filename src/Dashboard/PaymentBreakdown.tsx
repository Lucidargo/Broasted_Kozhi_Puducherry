import { useMemo, useState } from 'react';
import { Wallet, ArrowRight } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getOrderPaymentAmounts, formatShortAmount } from '../utils/paymentUtils';
import type { Order } from '../types/billing';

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

interface PaymentBreakdownProps {
  ordersProp?: Order[];
  onNavigateOrders?: () => void;
}

export default function PaymentBreakdown({ ordersProp, onNavigateOrders }: PaymentBreakdownProps) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const { items, totalAmount } = useMemo(() => {
    const collected = { Cash: 0, UPI: 0, Card: 0 };

    ordersToUse.forEach((o) => {
      const { cash, upi, card } = getOrderPaymentAmounts(o);
      collected.Cash += cash;
      collected.UPI += upi;
      collected.Card += card;
    });

    const grandAmount = ordersToUse.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const denom = grandAmount || 1;

    const list = [
      {
        key: 'Cash',
        label: 'Cash',
        color: '#DC0914',
        value: collected.Cash,
        pct: grandAmount > 0 ? Math.round((collected.Cash / denom) * 100) : 0,
      },
      {
        key: 'UPI',
        label: 'UPI',
        color: '#F59E0B',
        value: collected.UPI,
        pct: grandAmount > 0 ? Math.round((collected.UPI / denom) * 100) : 0,
      },
      {
        key: 'Card',
        label: 'Card',
        color: '#9CA3AF',
        value: collected.Card,
        pct: grandAmount > 0 ? Math.round((collected.Card / denom) * 100) : 0,
      },
    ];

    return { items: list, totalAmount: grandAmount };
  }, [ordersToUse]);

  const R_OUTER = 48;
  const R_INNER = 29;
  const CX = 58;
  const CY = 58;
  const totalMetric = items.reduce((s, d) => s + d.value, 0);

  const segments = useMemo(() => {
    const result: Array<(typeof items)[number] & { startAngle: number; endAngle: number }> = [];
    let angle = -90;
    for (const d of items) {
      const sweep = totalMetric > 0 ? (d.value / totalMetric) * 360 : 0;
      const gap = sweep > 8 ? 2.5 : 0;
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
      className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between"
      style={{ animationDelay: '220ms' }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-rose-50 text-[#DC0914] border border-rose-200/70 flex items-center justify-center shrink-0">
            <Wallet size={14} />
          </div>
          <h3 className="font-extrabold text-bk-charcoal text-sm sm:text-base">
            Payment Breakdown
          </h3>
        </div>

        {onNavigateOrders && (
          <button
            type="button"
            onClick={onNavigateOrders}
            className="text-[11px] font-bold text-gray-600 hover:text-[#DC0914] bg-bk-cream hover:bg-rose-50 border border-bk-gold/30 hover:border-rose-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View Details</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 my-auto">
        <svg
          width={116}
          height={116}
          viewBox="0 0 116 116"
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
                  strokeWidth={isHovered ? R_OUTER - R_INNER + 3 : R_OUTER - R_INNER}
                  strokeLinecap="butt"
                  opacity={hoveredKey && !isHovered ? 0.45 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredKey(seg.key)}
                />
              );
            })
          )}

          <text x={CX} y={CY - 2} textAnchor="middle" fontSize={14} fontWeight={900} fill="#2A1B1B">
            {activeItem ? `${activeItem.pct}%` : `₹${formatShortAmount(totalAmount)}`}
          </text>
          <text x={CX} y={CY + 12} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#6b7280">
            {activeItem ? activeItem.label : 'Total'}
          </text>
        </svg>

        <div className="flex-1 w-full space-y-2">
          {items.map((d) => {
            const isHovered = hoveredKey === d.key;
            return (
              <div
                key={d.key}
                onMouseEnter={() => setHoveredKey(d.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  isHovered ? 'bg-bk-cream' : 'bg-bk-cream/40 hover:bg-bk-cream/75'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold text-bk-charcoal">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: d.color }}
                  />
                  <span>{d.label}</span>
                </span>
                <span className="text-xs font-bold text-gray-500 tabular-nums">{d.pct}%</span>
                <span className="text-xs font-black text-bk-charcoal tabular-nums min-w-[54px] text-right">
                  ₹{formatShortAmount(d.value)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
