import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  UtensilsCrossed,
  PauseCircle,
  Plus,
  Package,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { formatShortAmount } from '../utils/paymentUtils';

export default function TableHoldModal() {
  const {
    tables,
    selectedTableId,
    cartCount,
    orderType,
    pendingModeSwitch,
    resolveModeSwitch,
    customerName,
    customerPhone,
    activeTokenNo,
    cartTotal,
  } = useBilling();

  const activeSelectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId]
  );

  return createPortal(
    <AnimatePresence>
      {pendingModeSwitch && (
        <motion.div
          key="mode-switch-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => resolveModeSwitch('cancel')}
        >
          <motion.div
            key="mode-switch-dialog"
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-rose-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#1f1f1f] via-[#2b1818] to-[#9E0610] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                  {pendingModeSwitch === 'take-away' ? (
                    <Package size={18} className="text-amber-300" />
                  ) : (
                    <UtensilsCrossed size={18} className="text-amber-300" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-black tracking-tight">
                    {pendingModeSwitch === 'take-away'
                      ? 'Start New Take-Away Parcel Order?'
                      : 'Start New Dine-In Order?'}
                  </h3>
                  <p className="text-[10.5px] text-white/80 font-medium">
                    Current View Order already has active items
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resolveModeSwitch('cancel')}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1 text-xs">
                <div className="flex items-center justify-between font-black text-bk-charcoal">
                  <span>
                    {cartCount} item{cartCount === 1 ? '' : 's'} currently in View Order
                  </span>
                  <span className="text-[#DC0914] tabular-nums">
                    ₹{formatShortAmount(cartTotal)}
                  </span>
                </div>
                {(customerName || customerPhone || activeSelectedTable) && (
                  <p className="text-[11px] font-bold text-amber-900">
                    {customerName || 'Guest'}
                    {customerPhone ? ` · ${customerPhone}` : ''}
                    {activeSelectedTable ? ` · ${activeSelectedTable.name}` : ''}
                    {activeTokenNo ? ` (#${activeTokenNo})` : ''}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {orderType === 'dine-in' && pendingModeSwitch === 'take-away' && (
                  <button
                    type="button"
                    onClick={() => resolveModeSwitch('hold-and-new')}
                    className="btn-sheen w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-105 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-95 transition"
                  >
                    <PauseCircle size={15} />
                    <span>
                      Hold Dine-In ({customerName || activeSelectedTable?.name || 'Table'}) &amp; Pick New Take-Away
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => resolveModeSwitch('clear-and-new')}
                  className="btn-sheen w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-95 transition"
                >
                  <Plus size={15} />
                  <span>
                    {pendingModeSwitch === 'take-away'
                      ? 'Clear Cart & Start New Take-Away Order'
                      : 'Clear Cart & Start New Dine-In Order'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => resolveModeSwitch('keep-items')}
                  className="btn-sheen w-full py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  {pendingModeSwitch === 'dine-in' ? (
                    <>
                      <UtensilsCrossed size={14} className="text-emerald-700 shrink-0" />
                      <span>
                        Move {orderType === 'home-delivery' ? 'Delivery' : 'Parcel'} Order to Dine-In
                      </span>
                    </>
                  ) : (
                    <>
                      <Package size={14} className="text-amber-700 shrink-0" />
                      <span>Move Order to Take-Away Parcel (+Parcel Fee)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => resolveModeSwitch('cancel')}
                  className="w-full py-2 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer transition"
                >
                  Cancel &amp; Stay on{' '}
                  {orderType === 'dine-in'
                    ? 'Dine In'
                    : orderType === 'home-delivery'
                    ? 'Home Delivery'
                    : 'Take Away'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
