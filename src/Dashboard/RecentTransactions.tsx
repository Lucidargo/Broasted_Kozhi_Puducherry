import { Clock, ArrowRight, Eye, Banknote, Smartphone, CreditCard, Layers } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import {
  SPLIT_PAYMENT_MODE,
  isSplitPaymentOrder,
  getOrderPaymentAmounts,
  formatShortAmount,
} from '../utils/paymentUtils';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';
import type { Order } from '../types/billing';

const MODE_STYLE: Record<string, string> = {
  Cash: 'bg-amber-100 text-amber-900 border-amber-200',
  UPI: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Card: 'bg-purple-50 text-purple-800 border-purple-200',
  [SPLIT_PAYMENT_MODE]: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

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
  const recent = ordersToUse.slice(0, 6);

  return (
    <div
      className="bg-white rounded-3xl p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp"
      style={{ animationDelay: '360ms' }}
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-bk-cream text-bk-charcoal flex items-center justify-center border border-bk-gold/30 shrink-0">
            <Clock size={18} />
          </div>
          <div>
            <h3 className="font-extrabold text-bk-charcoal text-base">Recent Transactions</h3>
            <p className="text-xs text-gray-400">Click any invoice to view or print</p>
          </div>
        </div>

        {onNavigateOrders && (
          <button
            type="button"
            onClick={onNavigateOrders}
            className="text-xs font-extrabold text-bk-red hover:text-white bg-red-50 hover:bg-bk-red border border-red-200 px-3 py-1.5 rounded-xl transition flex items-center gap-1 active:scale-95"
          >
            <span>View All Orders</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {recent.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm">No transactions in this period yet.</p>
      ) : (
        <div className="divide-y divide-bk-cream">
          {recent.map((o) => {
            const itemSummary = (o.items || [])
              .slice(0, 2)
              .map((it) => `${it.name} ×${it.qty}`)
              .join(', ');
            const extraCount = Math.max(0, (o.items || []).length - 2);

            return (
              <div
                key={o.invoiceNo}
                className="flex items-center justify-between py-3 gap-3 hover:bg-bk-cream/55 -mx-2 px-3 rounded-xl cursor-pointer transition group"
                onClick={() => onView && onView(o)}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-bk-red">
                      {formatDisplayInvoiceNo(o.invoiceNo)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                        MODE_STYLE[o.paymentMode] || 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {o.paymentMode === 'Cash' && <Banknote size={10} />}
                      {o.paymentMode === 'UPI' && <Smartphone size={10} />}
                      {o.paymentMode === 'Card' && <CreditCard size={10} />}
                      {isSplitPaymentOrder(o) && <Layers size={10} />}
                      {o.paymentMode}
                    </span>
                    {isSplitPaymentOrder(o) &&
                      (() => {
                        const { cash, upi } = getOrderPaymentAmounts(o);
                        return (
                          <span className="text-[10px] font-bold text-bk-charcoal/70 bg-bk-cream px-2 py-0.5 rounded-md border border-bk-gold/30">
                            Cash ₹{formatShortAmount(cash)} · UPI ₹{formatShortAmount(upi)}
                          </span>
                        );
                      })()}
                  </div>

                  <p className="text-xs text-gray-600 font-semibold mt-1 truncate">
                    {o.customerName || 'Walk-in'}
                    {o.customerPhone ? ` (${o.customerPhone})` : ''} ·{' '}
                    <span className="text-gray-400 font-medium">
                      {new Date(o.date).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </span>
                  </p>

                  {itemSummary && (
                    <p className="text-[11px] text-gray-400 truncate mt-0.5">
                      {itemSummary}
                      {extraCount > 0 ? ` +${extraCount} more` : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-base font-black text-bk-charcoal">
                      ₹{o.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10px] font-semibold text-gray-400">
                      {o.items.length} item{o.items.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className="p-1.5 rounded-lg bg-red-50 text-bk-red opacity-60 group-hover:opacity-100 group-hover:bg-bk-red group-hover:text-white transition">
                    <Eye size={14} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

