import { useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  FileSpreadsheet,
  Eye,
  Pencil,
  Trash2,
  Menu,
  FileDown,
  Copy,
  Check,
  Calendar,
  Clock,
  Filter,
  Banknote,
  Smartphone,
  CreditCard,
  ShoppingBag,
  X,
  RotateCcw,
  AlertTriangle,
  Wallet,
  ReceiptText,
  UtensilsCrossed,
  Package,
  Ticket,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { exportOrdersToExcel } from '../utils/excelExport';
import { generateInvoicePdf } from '../utils/pdfExport';
import { formatDisplayInvoiceNo, parseInvoiceNo } from '../utils/invoiceUtils';
import {
  PAYMENT_MODES,
  SPLIT_PAYMENT_MODE,
  isSplitPaymentOrder,
  getOrderPaymentAmounts,
  getOrderDiscountInfo,
  formatShortAmount,
} from '../utils/paymentUtils';
import type { Order } from '../types/billing';

type OrdersPeriod = 'Today' | 'Yesterday' | 'All' | 'Updated' | 'Custom';
type OrderModeFilter = 'All' | 'dine-in' | 'take-away';

function resolveOrderMode(o: Order): 'dine-in' | 'take-away' {
  return o.orderType || (Number(o.parcelCharge || 0) > 0 ? 'take-away' : 'dine-in');
}

function SplitRing({ cashPct, size = 40, strokeWidth = 4 }: { cashPct: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, cashPct));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e0e7ff"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#10B981"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="animate-circle-ring"
          style={
            {
              '--ring-circ': circumference,
              '--ring-offset': offset,
            } as CSSProperties
          }
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[9.5px] font-black text-emerald-700 tabular-nums">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

interface RecentOrdersProps {
  onView: (order: Order) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
  onEditOrder?: (order: Order) => void;
}

export default function RecentOrders({ onView, onToggleSidebar, onEditOrder }: RecentOrdersProps) {
  const { orders, deleteOrder, clearAllOrders, storeSettings, startEditOrder, recentlyUpdatedInvoice } =
    useBilling();
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState('All');
  const [orderModeFilter, setOrderModeFilter] = useState<OrderModeFilter>('All');

  const [period, setPeriod] = useState<OrdersPeriod>(() => {
    try {
      const saved = localStorage.getItem('bk_live_orders_period') as OrdersPeriod | null;
      return saved && ['Today', 'Yesterday', 'All', 'Updated', 'Custom'].includes(saved)
        ? saved
        : 'Today';
    } catch {
      return 'Today';
    }
  });

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [deleteTargetOrder, setDeleteTargetOrder] = useState<Order | null>(null);
  const [showClearAllModal, setShowClearAllModal] = useState(false);

  const handleSetPeriod = (p: OrdersPeriod) => {
    setPeriod(p);
    setFrom('');
    setTo('');
    try {
      localStorage.setItem('bk_live_orders_period', p);
    } catch {
      // ignore storage errors
    }
  };

  const handleCopyPhone = (e: MouseEvent, phone: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopiedPhone(phone);
    setTimeout(() => setCopiedPhone(null), 1500);
  };

  const handleStartEdit = (e: MouseEvent, order: Order) => {
    e.stopPropagation();
    startEditOrder(order);
    onEditOrder?.(order);
  };

  const handleConfirmDelete = () => {
    if (deleteTargetOrder) {
      deleteOrder(deleteTargetOrder.invoiceNo);
      setDeleteTargetOrder(null);
    }
  };

  const editedCount = useMemo(() => orders.filter((o) => o.isEdited).length, [orders]);

  const filtered = useMemo(() => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const yesterdayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yesterdayEnd = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 1,
      23,
      59,
      59,
      999
    );

    return orders.filter((o) => {
      if (payment !== 'All' && o.paymentMode !== payment) return false;
      if (orderModeFilter !== 'All' && resolveOrderMode(o) !== orderModeFilter) return false;
      if (query) {
        const q = query.toLowerCase();
        const inItems = o.items.some((it) => it.name.toLowerCase().includes(q));
        const inMeta =
          String(o.invoiceNo).toLowerCase().includes(q) ||
          formatDisplayInvoiceNo(o.invoiceNo).toLowerCase().includes(q) ||
          String(o.tokenNo || '').toLowerCase().includes(q) ||
          (o.tableName || '').toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q) ||
          (o.paymentMode || '').toLowerCase().includes(q);
        if (!inItems && !inMeta) return false;
      }

      const d = new Date(o.date);

      if (period === 'Updated') {
        if (!o.isEdited) return false;
      } else if (from || to) {
        if (from && d < new Date(from)) return false;
        if (to && d > new Date(new Date(to).setHours(23, 59, 59, 999))) return false;
      } else if (period === 'Today') {
        if (d < todayStart || d > todayEnd) return false;
      } else if (period === 'Yesterday') {
        if (d < yesterdayStart || d > yesterdayEnd) return false;
      }

      return true;
    });
  }, [orders, query, payment, orderModeFilter, period, from, to]);

  const totalRevenue = filtered.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const avgBill = filtered.length > 0 ? totalRevenue / filtered.length : 0;

  const paymentSummary = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        const { cash, upi, card } = getOrderPaymentAmounts(o);
        acc.cash += cash;
        acc.upi += upi;
        acc.card += card;
        if (isSplitPaymentOrder(o)) acc.splitCount += 1;
        acc.totalItems += (o.items || []).reduce((n, it) => n + (Number(it.qty) || 0), 0);
        return acc;
      },
      { cash: 0, upi: 0, card: 0, splitCount: 0, totalItems: 0 }
    );
  }, [filtered]);

  const cashSharePct =
    paymentSummary.cash + paymentSummary.upi > 0
      ? Math.round((paymentSummary.cash / (paymentSummary.cash + paymentSummary.upi)) * 100)
      : 0;

  const hasActiveFilters =
    period !== 'Today' || from || to || payment !== 'All' || orderModeFilter !== 'All' || query;

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '—' as const;
    const d = new Date(dateStr);
    const dateFormatted = d.toLocaleDateString('en-GB');
    const timeFormatted = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return { dateFormatted, timeFormatted };
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6] animate-pos-enter">
      <div className="px-3 sm:px-6 pt-3 sm:pt-5 pb-3 space-y-3 shrink-0">
        <div className="relative bg-white p-4 sm:p-5 rounded-3xl border border-bk-gold/30 shadow-sm overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-0.5">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onToggleSidebar}
                className="flex md:hidden p-2.5 rounded-xl bg-[#181818] hover:bg-black text-white transition active:scale-95 shadow-sm shrink-0"
                title="Toggle Navigation Menu"
              >
                <Menu size={18} />
              </button>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-[0_6px_16px_rgba(228,33,43,0.28)] shrink-0">
                <ShoppingBag size={21} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                    Live Orders
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {filtered.length} Showing
                  </span>
                </div>
                <p className="text-xs text-bk-charcoal/60 mt-0.5">
                  Manage active receipts, inspect split Cash + UPI payments, edit bills, or export reports.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    handleSetPeriod('Today');
                    setPayment('All');
                    setOrderModeFilter('All');
                    setQuery('');
                    setFrom('');
                    setTo('');
                  }}
                  className="flex items-center gap-1 text-xs font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 px-3 py-2 rounded-xl transition active:scale-95"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}

              {orders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearAllModal(true)}
                  className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold text-bk-red bg-rose-50 hover:bg-bk-red hover:text-white border border-rose-200 hover:border-bk-red px-3.5 py-2.5 rounded-xl transition active:scale-95 shrink-0 cursor-pointer"
                  title="Clear all saved invoices in Live Orders"
                >
                  <Trash2 size={15} />
                  <span>Clear All</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => exportOrdersToExcel(filtered)}
                className="btn-sheen flex items-center justify-center gap-2 bg-gradient-to-r from-[#F4B324] to-[#E09B12] hover:from-[#e0a21c] hover:to-[#cc8b0c] text-bk-charcoal text-xs sm:text-sm font-black px-4 py-2.5 rounded-xl transition shadow-sm hover:-translate-y-0.5 active:scale-95 shrink-0"
              >
                <FileSpreadsheet size={16} />
                <span>Export Excel</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="bg-white px-4 py-3 rounded-2xl border border-bk-gold/25 border-l-4 border-l-bk-red shadow-sm flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Filtered Revenue
              </p>
              <p className="text-lg sm:text-xl font-black text-bk-red tabular-nums mt-0.5 truncate">
                ₹{totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[10.5px] font-semibold text-gray-500">
                Avg ₹{formatShortAmount(avgBill)} / bill
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-bk-red border border-red-100 flex items-center justify-center shrink-0">
              <ReceiptText size={18} />
            </div>
          </div>

          <div className="bg-white px-4 py-3 rounded-2xl border border-bk-gold/25 border-l-4 border-l-bk-charcoal shadow-sm flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Orders &amp; Items
              </p>
              <p className="text-lg sm:text-xl font-black text-bk-charcoal tabular-nums mt-0.5 truncate">
                {filtered.length} Bills
              </p>
              <p className="text-[10.5px] font-semibold text-gray-500">
                {paymentSummary.totalItems} total dishes sold
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-bk-gold-dark border border-amber-100 flex items-center justify-center shrink-0">
              <ShoppingBag size={18} />
            </div>
          </div>

          <div className="bg-white px-4 py-3 rounded-2xl border border-bk-gold/25 border-l-4 border-l-emerald-500 shadow-sm flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Cash &amp; UPI Drawer
              </p>
              <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                <span className="text-sm sm:text-base font-black text-emerald-700 tabular-nums">
                  ₹{formatShortAmount(paymentSummary.cash)}
                </span>
                <span className="text-gray-300 text-xs">/</span>
                <span className="text-sm sm:text-base font-black text-indigo-700 tabular-nums">
                  ₹{formatShortAmount(paymentSummary.upi)}
                </span>
              </div>
              <p className="text-[10.5px] font-semibold text-gray-500 truncate">
                Cash vs UPI collection
              </p>
            </div>
            <SplitRing cashPct={cashSharePct} />
          </div>

          <div className="bg-white px-4 py-3 rounded-2xl border border-bk-gold/25 border-l-4 border-l-purple-600 shadow-sm flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                Split &amp; Edited
              </p>
              <p className="text-lg sm:text-xl font-black text-bk-charcoal tabular-nums mt-0.5 truncate">
                {paymentSummary.splitCount} Split
              </p>
              <p className="text-[10.5px] font-semibold text-gray-500">
                {editedCount} edited · Card ₹{formatShortAmount(paymentSummary.card)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center shrink-0">
              <Wallet size={18} />
            </div>
          </div>
        </div>

        <div className="bg-white p-3 rounded-2xl border border-bk-gold/30 shadow-sm flex flex-col xl:flex-row flex-wrap gap-2.5 items-stretch xl:items-center">
          <div className="relative flex items-center bg-[#fffaf2] focus-within:bg-white border border-bk-gold/40 focus-within:border-bk-red rounded-xl px-3 py-1.5 flex-1 min-w-[200px] transition">
            <Search size={15} className="text-bk-charcoal/45 shrink-0 mr-2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search invoice #, item, customer name or phone…"
              className="bg-transparent text-xs sm:text-sm flex-1 outline-none font-semibold text-bk-charcoal placeholder:text-gray-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-gray-400 hover:text-bk-red p-0.5 transition"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 bg-[#fffaf2] p-1 rounded-xl border border-bk-gold/35 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: 'Today', label: 'Today', icon: Calendar },
                { id: 'Yesterday', label: 'Yesterday', icon: Clock },
                { id: 'All', label: 'All', icon: Filter },
              ] as const
            ).map((item) => {
              const IconComp = item.icon;
              const active = period === item.id && !from && !to;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSetPeriod(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                      : 'text-bk-charcoal/70 hover:text-bk-charcoal hover:bg-white'
                  }`}
                >
                  <IconComp size={13} />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSetPeriod('Updated')}
              title="Show Only Updated / Edited Invoices"
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer ${
                period === 'Updated' && !from && !to
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-amber-800 hover:text-amber-950 hover:bg-white'
              }`}
            >
              <Pencil size={13} />
              <span>Updated</span>
              {editedCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    period === 'Updated' ? 'bg-white text-amber-900' : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {editedCount}
                </span>
              )}
            </button>
          </div>

          {/* Order Mode Filteration (All / Dine In / Take Away) */}
          <div className="flex items-center gap-1 bg-[#fffaf2] p-1 rounded-xl border border-bk-gold/35 shrink-0">
            {(
              [
                { id: 'All', label: 'All Modes', icon: Filter },
                { id: 'dine-in', label: 'Dine In', icon: UtensilsCrossed },
                { id: 'take-away', label: 'Take Away', icon: Package },
              ] as const
            ).map((modeOpt) => {
              const IconComp = modeOpt.icon;
              const active = orderModeFilter === modeOpt.id;
              return (
                <button
                  key={modeOpt.id}
                  type="button"
                  onClick={() => setOrderModeFilter(modeOpt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer ${
                    active
                      ? modeOpt.id === 'dine-in'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : modeOpt.id === 'take-away'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'bg-[#1f1f1f] text-white shadow-sm'
                      : 'text-bk-charcoal/70 hover:text-bk-charcoal hover:bg-white'
                  }`}
                >
                  <IconComp size={12.5} />
                  <span>{modeOpt.label}</span>
                </button>
              );
            })}
          </div>

          <select
            value={payment}
            onChange={(e) => setPayment(e.target.value)}
            aria-label="Filter by payment mode"
            className="text-xs font-bold border border-bk-gold/40 rounded-xl px-3 py-2 bg-[#fffaf2] outline-none focus:border-bk-red text-bk-charcoal transition cursor-pointer"
          >
            {['All', ...PAYMENT_MODES].map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Payments' : p}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPeriod('Custom');
              }}
              className="text-xs font-bold border border-bk-gold/40 rounded-xl px-2.5 py-1.5 bg-[#fffaf2] outline-none focus:border-bk-red text-bk-charcoal"
            />
            <span className="text-bk-charcoal/45 text-xs font-bold">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPeriod('Custom');
              }}
              className="text-xs font-bold border border-bk-gold/40 rounded-xl px-2.5 py-1.5 bg-[#fffaf2] outline-none focus:border-bk-red text-bk-charcoal"
            />
          </div>

          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearAllModal(true)}
              className="ml-auto flex items-center gap-1.5 text-xs font-extrabold text-bk-red bg-rose-50 hover:bg-bk-red hover:text-white border border-rose-200 hover:border-bk-red px-3 py-1.5 rounded-xl transition active:scale-95 shrink-0 cursor-pointer"
              title="Clear all saved invoices in Live Orders"
            >
              <Trash2 size={13.5} />
              <span>Clear All ({orders.length})</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden px-3 sm:px-6 pb-4 flex flex-col min-h-0">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-bk-gold/30 shadow-sm flex-1 flex flex-col items-center justify-center p-10 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#fffaf2] border border-bk-gold/30 flex items-center justify-center mb-3 text-bk-gold-dark">
              <ReceiptText size={28} />
            </div>
            <p className="text-base font-extrabold text-bk-charcoal/75">No orders match your filters</p>
            <p className="text-xs text-gray-400 mt-1">
              Try switching to Today / All or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-bk-gold/30 overflow-hidden shadow-sm flex-1 flex flex-col min-h-0">
            <div className="overflow-x-auto overflow-y-auto flex-1">
              <table className="w-full text-xs sm:text-sm min-w-[780px] relative border-separate border-spacing-0">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-gradient-to-r from-[#fff8ec] via-[#fdf4e4] to-[#fff8ec] text-bk-charcoal/70 text-[10.5px] uppercase tracking-wider font-extrabold">
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Invoice</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Order Mode</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Token No</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Date &amp; Time</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Customer</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Contact No</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Payment</th>
                    <th className="text-left px-4 py-3.5 border-b border-bk-gold/30">Items</th>
                    <th className="text-right px-4 py-3.5 border-b border-bk-gold/30">Total</th>
                    <th className="text-center px-4 py-3.5 border-b border-bk-gold/30">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o, idx) => {
                    const isJustUpdated = String(recentlyUpdatedInvoice) === String(o.invoiceNo);
                    const isLongName = Boolean(o.customerName && o.customerName.trim().length > 14);
                    const dt = formatDateTime(o.date);

                    return (
                      <tr
                        key={o.invoiceNo}
                        onClick={() => onView(o)}
                        className={`cursor-pointer transition-colors duration-200 border-b border-gray-100 hover:bg-[#fffaf2] ${
                          isJustUpdated
                            ? 'bg-emerald-50/90 ring-2 ring-inset ring-emerald-400 font-bold'
                            : idx % 2 === 1
                            ? 'bg-[#fffdf9]'
                            : 'bg-white'
                        }`}
                      >
                        <td className="px-4 py-3 font-black text-bk-red whitespace-nowrap border-b border-gray-100">
                          <div className="flex items-center gap-1.5">
                            <span>{formatDisplayInvoiceNo(o.invoiceNo)}</span>
                            {isJustUpdated && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-xs animate-bounce">
                                Updated!
                              </span>
                            )}
                            {o.isEdited && !isJustUpdated && (
                              <span className="text-[10px] bg-amber-50 text-amber-800 font-extrabold px-2 py-0.5 rounded-full border border-amber-300">
                                Edited
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          {resolveOrderMode(o) === 'take-away' ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 rounded-full">
                              <Package size={11.5} className="text-amber-700 shrink-0" />
                              <span>Take Away</span>
                              {Number(o.parcelCharge || 0) > 0 && (
                                <span className="text-[10px] font-black text-[#DC0914]">
                                  +₹{formatShortAmount(Number(o.parcelCharge))}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                              <UtensilsCrossed size={11.5} className="text-emerald-700 shrink-0" />
                              <span>
                                {o.tableName && o.tableName !== 'Dine In'
                                  ? `Dine In · ${o.tableName}`
                                  : 'Dine In'}
                              </span>
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          {(() => {
                            const tok = o.tokenNo ?? parseInvoiceNo(o.invoiceNo)?.seq;
                            if (!tok) {
                              return <span className="text-gray-300 font-semibold">—</span>;
                            }
                            return (
                              <span className="inline-flex items-center gap-1 text-[11px] font-black bg-[#1B1918] text-white px-2.5 py-1 rounded-full shadow-2xs tabular-nums">
                                <Ticket size={11} className="text-amber-300 shrink-0" />
                                <span>#{tok}</span>
                              </span>
                            );
                          })()}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          {typeof dt === 'string' ? (
                            dt
                          ) : (
                            <div className="flex flex-col leading-tight">
                              <span className="font-bold text-bk-charcoal text-xs">
                                {dt.dateFormatted}
                              </span>
                              <span className="text-[11px] text-gray-400 font-medium mt-0.5">
                                {dt.timeFormatted}
                              </span>
                            </div>
                          )}
                        </td>

                        <td
                          className={`px-4 py-3 font-bold text-bk-charcoal max-w-[140px] border-b border-gray-100 ${
                            isLongName ? 'relative group/cust' : ''
                          }`}
                        >
                          <div className="truncate">
                            {o.customerName || <span className="text-gray-300 font-normal">Walk-in</span>}
                          </div>

                          {isLongName && (
                            <div className="absolute left-4 top-full mt-1 hidden group-hover/cust:flex flex-col bg-[#181818] text-white text-xs font-bold py-2 px-3.5 rounded-xl shadow-2xl z-30 pointer-events-none whitespace-nowrap border border-bk-gold/40">
                              <span className="text-[10px] text-bk-gold font-bold uppercase tracking-wider">
                                Customer Name
                              </span>
                              <span className="text-sm font-extrabold text-white mt-0.5">
                                {o.customerName}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          {o.customerPhone ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-xs font-bold text-bk-charcoal tabular-nums">
                                {o.customerPhone}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleCopyPhone(e, o.customerPhone || '')}
                                className="p-1 rounded-md hover:bg-bk-gold/20 transition active:scale-90"
                                title="Copy number"
                              >
                                {copiedPhone === o.customerPhone ? (
                                  <Check size={12.5} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12.5} className="text-gray-400 hover:text-bk-charcoal" />
                                )}
                              </button>
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          {isSplitPaymentOrder(o) ? (
                            (() => {
                              const { cash, upi } = getOrderPaymentAmounts(o);
                              return (
                                <div className="inline-flex flex-col gap-1">
                                  <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold bg-gradient-to-r from-emerald-50 to-indigo-50 text-bk-charcoal border border-bk-gold/55 px-2.5 py-0.5 rounded-full w-fit">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span>{SPLIT_PAYMENT_MODE}</span>
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                  </span>
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                                      <Banknote size={10} />
                                      Cash ₹{formatShortAmount(cash)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200 px-1.5 py-0.5 rounded-md">
                                      <Smartphone size={10} />
                                      UPI ₹{formatShortAmount(upi)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()
                          ) : o.paymentMode === 'UPI' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-full">
                              <Smartphone size={11} />
                              UPI
                            </span>
                          ) : o.paymentMode === 'Card' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-purple-50 text-purple-800 border border-purple-200 px-2.5 py-1 rounded-full">
                              <CreditCard size={11} />
                              Card
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-amber-50 text-bk-charcoal border border-bk-gold/45 px-2.5 py-1 rounded-full">
                              <Banknote size={11} className="text-emerald-700" />
                              {o.paymentMode || 'Cash'}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap border-b border-gray-100">
                          <span className="inline-flex items-center text-[11px] font-bold bg-[#fffaf2] text-bk-charcoal/80 border border-bk-gold/30 px-2.5 py-0.5 rounded-full">
                            {o.items.length} item{o.items.length !== 1 ? 's' : ''}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right font-black text-bk-charcoal whitespace-nowrap tabular-nums border-b border-gray-100">
                          <div>₹{Number(o.total || 0).toFixed(2)}</div>
                          {(() => {
                            const { amount } = getOrderDiscountInfo(o);
                            if (amount <= 0) return null;
                            return (
                              <div className="text-[10px] font-extrabold text-emerald-700">
                                Disc -₹{formatShortAmount(amount)}
                              </div>
                            );
                          })()}
                        </td>

                        <td
                          className="px-4 py-3 text-center whitespace-nowrap border-b border-gray-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onView(o)}
                              className="p-1.5 rounded-xl bg-red-50 text-bk-red hover:bg-bk-red hover:text-white border border-red-100 transition shadow-2xs active:scale-95"
                              title="View Invoice"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleStartEdit(e, o)}
                              className="p-1.5 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-500 hover:text-white border border-amber-200 transition shadow-2xs active:scale-95"
                              title="Edit Order & Add Extra Items"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => generateInvoicePdf(o, storeSettings)}
                              className="p-1.5 rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-600 hover:text-white border border-sky-200 transition shadow-2xs active:scale-95"
                              title="Save PDF"
                            >
                              <FileDown size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetOrder(o)}
                              className="p-1.5 rounded-xl bg-gray-50 text-gray-400 hover:bg-bk-red hover:text-white border border-gray-200 hover:border-bk-red transition shadow-2xs active:scale-95"
                              title="Delete Order"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {deleteTargetOrder &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setDeleteTargetOrder(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-sm w-full p-6 text-center space-y-4 animate-fadeSlideUp"
            >
              <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 text-bk-red flex items-center justify-center mx-auto">
                <AlertTriangle size={28} />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-bk-charcoal">
                  Delete Invoice {formatDisplayInvoiceNo(deleteTargetOrder.invoiceNo)}?
                </h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  This will permanently remove bill{' '}
                  <span className="font-bold text-bk-charcoal">
                    {formatDisplayInvoiceNo(deleteTargetOrder.invoiceNo)}
                  </span>{' '}
                  (₹{Number(deleteTargetOrder.total || 0).toFixed(2)}) from live orders.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTargetOrder(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-bk-red hover:bg-bk-red-dark text-white shadow-md transition active:scale-95"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {showClearAllModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowClearAllModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-sm w-full p-6 text-center space-y-4 animate-fadeSlideUp"
            >
              <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 text-bk-red flex items-center justify-center mx-auto">
                <AlertTriangle size={28} />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-bk-charcoal">
                  Clear All {orders.length} Invoices?
                </h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  This will remove every invoice from Live Orders and reset new invoice numbering to{' '}
                  <span className="font-bold text-bk-charcoal">BK-1</span>. Open Dine-In tokens remain untouched.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClearAllModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAllOrders();
                    setShowClearAllModal(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-bk-red hover:bg-bk-red-dark text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  Yes, Clear All
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

