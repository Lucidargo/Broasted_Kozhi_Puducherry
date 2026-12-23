import { Clock, ArrowRight, UtensilsCrossed, ShoppingBag } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { formatShortAmount } from '../utils/paymentUtils';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';
import type { Order } from '../types/billing';

interface RecentTransactionsProps {
  onView?: (order: Order) => void;
  ordersProp?: Order[];
  onNavigateOrders?: () => void;
}

export default function RecentTransactions({
  onView,
  ordersProp,
  onNavigateOrders,
}: RecentTransactionsProps) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const recent = ordersToUse.slice(0, 4);

  return (
    <div
      className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between"
      style={{ animationDelay: '300ms' }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-rose-50 text-[#DC0914] border border-rose-200/70 flex items-center justify-center shrink-0">
            <Clock size={14} />
          </div>
          <h3 className="font-extrabold text-bk-charcoal text-sm sm:text-base">
            Recent Orders
          </h3>
        </div>

        {onNavigateOrders && (
          <button
            type="button"
            onClick={onNavigateOrders}
            className="text-[11px] font-bold text-gray-600 hover:text-[#DC0914] bg-bk-cream hover:bg-rose-50 border border-bk-gold/30 hover:border-rose-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>

      {recent.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6 text-gray-400 text-xs font-semibold">
          No recent orders in this period yet.
        </div>
      ) : (
        <div className="divide-y divide-rose-50 my-auto">
          {recent.map((o) => {
            const isDineIn = o.orderType === 'dine-in';
            const modeLabel = isDineIn ? 'Dine-In' : 'Takeaway';
            const primaryTitle =
              isDineIn && o.tableName
                ? `${o.tableName} · ${modeLabel}`
                : `${formatDisplayInvoiceNo(o.invoiceNo)} · ${modeLabel}`;
            const timeLabel = new Date(o.date).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });

            return (
              <button
                key={o.invoiceNo}
                type="button"
                onClick={() => onView?.(o)}
                className="w-full flex items-center justify-between gap-2 py-2 px-2 -mx-2 rounded-xl hover:bg-bk-cream/70 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                      isDineIn
                        ? 'bg-rose-50 text-[#DC0914] border-rose-200/70'
                        : 'bg-amber-50 text-amber-600 border-amber-200/70'
                    }`}
                  >
                    {isDineIn ? <UtensilsCrossed size={13} /> : <ShoppingBag size={13} />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-bk-charcoal truncate">
                      {primaryTitle}
                    </p>
                    <p className="text-[10px] text-gray-400 font-medium truncate">
                      {o.customerName || 'Walk-in'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-black text-bk-charcoal tabular-nums">
                    ₹{formatShortAmount(o.total)}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${
                      isDineIn
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-violet-50 text-violet-700 border border-violet-200'
                    }`}
                  >
                    {o.paymentMode}
                  </span>
                  <span className="text-[10px] font-semibold text-gray-400 tabular-nums hidden sm:inline">
                    {timeLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
