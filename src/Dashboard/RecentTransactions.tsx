import { Clock, ArrowRight, UtensilsCrossed, ShoppingBag, Bike, ChevronRight } from 'lucide-react';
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
      className="bg-white rounded-2xl shadow-sm border border-rose-100 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between overflow-hidden"
      style={{ animationDelay: '300ms' }}
    >
      {/* Curved Crimson Header Banner */}
      <div className="relative bg-gradient-to-r from-[#EA1D2A] via-[#CF0A17] to-[#9E040F] px-4 py-3 text-white flex items-center justify-between gap-2 overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 420 76"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <path
            d="M170,76 C245,20 330,14 420,56 L420,76 Z"
            fill="#FFFFFF"
            fillOpacity="0.14"
          />
          <path
            d="M250,76 C315,28 370,16 420,6 L420,76 Z"
            fill="#FFFFFF"
            fillOpacity="0.09"
          />
        </svg>
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Clock size={15.5} className="text-white" />
          </div>
          <h3 className="font-black text-white text-[14.5px] leading-tight truncate">
            Recent Orders
          </h3>
        </div>

        {onNavigateOrders && (
          <button
            type="button"
            onClick={onNavigateOrders}
            className="relative z-10 text-[11px] font-extrabold text-[#CF0A17] bg-white hover:bg-rose-50 px-3 py-1 rounded-full shadow-xs transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>

      <div className="p-4 sm:px-5 sm:py-3.5 flex-1 flex flex-col justify-center">
        {recent.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-6 text-gray-400 text-xs font-semibold">
            No recent orders in this period yet.
          </div>
        ) : (
          <div className="divide-y divide-rose-50 my-auto">
            {recent.map((o) => {
              const isDineIn = o.orderType === 'dine-in';
              const isDelivery = o.orderType === 'home-delivery';
              const modeLabel = isDelivery
                ? 'Delivery'
                : isDineIn
                ? 'Dine-In'
                : 'Takeaway';
              const primaryTitle =
                isDineIn && o.tableName
                  ? `${modeLabel} · ${o.tableName}`
                  : `${modeLabel} · ${formatDisplayInvoiceNo(o.invoiceNo)}`;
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
                  className="w-full flex items-center justify-between gap-2 py-2.5 px-2 -mx-2 rounded-xl hover:bg-rose-50/55 transition-colors cursor-pointer group text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        isDelivery
                          ? 'bg-orange-50 text-orange-600 border-orange-200/70'
                          : isDineIn
                          ? 'bg-rose-50 text-[#DC0914] border-rose-200/70'
                          : 'bg-amber-50 text-amber-600 border-amber-200/70'
                      }`}
                    >
                      {isDelivery ? (
                        <Bike size={14} />
                      ) : isDineIn ? (
                        <UtensilsCrossed size={14} />
                      ) : (
                        <ShoppingBag size={14} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#1E1415] truncate">
                        {primaryTitle}
                      </p>
                      <p className="text-[10.5px] text-gray-500 font-medium truncate">
                        {o.customerName || 'Walk-in Guest'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-black text-[#1E1415] tabular-nums">
                      ₹{formatShortAmount(o.total)}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap ${
                        isDelivery
                          ? 'bg-orange-50 text-orange-700 border border-orange-200'
                          : isDineIn
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-violet-50 text-violet-700 border border-violet-200'
                      }`}
                    >
                      {o.paymentMode}
                    </span>
                    <span className="text-[10px] font-semibold text-gray-400 tabular-nums hidden sm:inline">
                      {timeLabel}
                    </span>
                    <ChevronRight
                      size={13}
                      className="text-gray-400 group-hover:text-[#DC0914] transition-colors hidden sm:inline"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
