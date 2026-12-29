import { useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  PieChart,
  ArrowRight,
  CreditCard,
  Banknote,
  Smartphone,
  Clock,
  ReceiptText,
  Calendar,
  ChevronDown,
  X,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getOrderPaymentAmounts, formatShortAmount, roundCurrency } from '../utils/paymentUtils';
import type { DashboardTimeFilter } from './DashboardPage';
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

const MODAL_PERIOD_OPTIONS: Array<{ id: DashboardTimeFilter; label: string }> = [
  { id: 'Today', label: 'Today' },
  { id: 'Yesterday', label: 'Yesterday' },
  { id: 'Week', label: 'Last 7 Days' },
  { id: 'Month', label: 'Last 30 Days' },
  { id: 'All Time', label: 'All Time' },
];

function filterOrdersByPeriod(orders: Order[], period: DashboardTimeFilter): Order[] {
  const now = new Date();
  if (period === 'Today') {
    const todayStr = now.toDateString();
    return orders.filter((o) => new Date(o.date).toDateString() === todayStr);
  }
  if (period === 'Yesterday') {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yestStr = yest.toDateString();
    return orders.filter((o) => new Date(o.date).toDateString() === yestStr);
  }
  if (period === 'Week') {
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    weekAgo.setHours(0, 0, 0, 0);
    return orders.filter((o) => new Date(o.date) >= weekAgo);
  }
  if (period === 'Month') {
    const monthAgo = new Date(now);
    monthAgo.setDate(monthAgo.getDate() - 30);
    monthAgo.setHours(0, 0, 0, 0);
    return orders.filter((o) => new Date(o.date) >= monthAgo);
  }
  return orders;
}

function formatTxTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
  const timePart = d
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();
  return `${datePart}, ${timePart}`;
}

function computePaymentMetrics(ordersList: Order[]) {
  const collected = { Cash: 0, UPI: 0, Card: 0 };
  ordersList.forEach((o) => {
    const { cash, upi, card } = getOrderPaymentAmounts(o);
    collected.Cash = roundCurrency(collected.Cash + cash);
    collected.UPI = roundCurrency(collected.UPI + upi);
    collected.Card = roundCurrency(collected.Card + card);
  });

  const grandAmount = roundCurrency(
    ordersList.reduce((s, o) => s + (Number(o.total) || 0), 0)
  );
  const denom = grandAmount || 1;

  const items = [
    {
      key: 'Cash',
      label: 'Cash',
      color: '#E11D2A',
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

  return { items, totalAmount: grandAmount };
}

function buildSegments(
  items: ReturnType<typeof computePaymentMetrics>['items'],
  totalMetric: number
) {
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
}

interface PaymentBreakdownProps {
  ordersProp?: Order[];
  timeFilterProp?: DashboardTimeFilter;
  onNavigateOrders?: () => void;
  onViewOrder?: (order: Order) => void;
}

export default function PaymentBreakdown({
  ordersProp,
  timeFilterProp = 'Today',
  onNavigateOrders,
  onViewOrder,
}: PaymentBreakdownProps) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPeriod, setModalPeriod] = useState<DashboardTimeFilter>(timeFilterProp);
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [modalHoveredKey, setModalHoveredKey] = useState<string | null>(null);

  const openModal = () => {
    setModalPeriod(timeFilterProp === 'Custom' ? 'Today' : timeFilterProp);
    setPeriodDropdownOpen(false);
    setModalHoveredKey(null);
    setModalOpen(true);
  };

  // Dashboard card summary
  const { items, totalAmount } = useMemo(
    () => computePaymentMetrics(ordersToUse),
    [ordersToUse]
  );

  const R_OUTER = 48;
  const R_INNER = 29;
  const CX = 58;
  const CY = 58;
  const totalMetric = items.reduce((s, d) => s + d.value, 0);
  const segments = useMemo(() => buildSegments(items, totalMetric), [items, totalMetric]);
  const activeItem = hoveredKey ? items.find((i) => i.key === hoveredKey) : null;

  // Modal filtered orders & summary
  const modalOrders = useMemo(() => {
    if (timeFilterProp === 'Custom' && modalPeriod === timeFilterProp && ordersProp) {
      return ordersProp;
    }
    return filterOrdersByPeriod(allOrders, modalPeriod);
  }, [allOrders, modalPeriod, timeFilterProp, ordersProp]);

  const { items: modalItems, totalAmount: modalTotal } = useMemo(
    () => computePaymentMetrics(modalOrders),
    [modalOrders]
  );

  const modalTotalMetric = modalItems.reduce((s, d) => s + d.value, 0);
  const modalSegments = useMemo(
    () => buildSegments(modalItems, modalTotalMetric),
    [modalItems, modalTotalMetric]
  );
  const activeModalItem = modalHoveredKey
    ? modalItems.find((i) => i.key === modalHoveredKey)
    : null;

  const recentTxRows = useMemo(() => {
    return [...modalOrders]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 8);
  }, [modalOrders]);

  const methodIcon = (mode: string): ReactNode => {
    const clean = (mode || 'Cash').toLowerCase();
    if (clean.includes('upi')) {
      return (
        <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 inline-flex items-center justify-center shrink-0">
          <Smartphone size={12.5} />
        </span>
      );
    }
    if (clean.includes('card')) {
      return (
        <span className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 inline-flex items-center justify-center shrink-0">
          <CreditCard size={12.5} />
        </span>
      );
    }
    return (
      <span className="w-6 h-6 rounded-lg bg-rose-100 text-[#DC0914] inline-flex items-center justify-center shrink-0">
        <Banknote size={12.5} />
      </span>
    );
  };

  const modalPeriodLabel =
    MODAL_PERIOD_OPTIONS.find((p) => p.id === modalPeriod)?.label || 'Today';

  return (
    <>
      <div
        onClick={openModal}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openModal();
          }
        }}
        className="relative bg-white rounded-2xl shadow-sm border border-rose-100 hover:border-rose-300 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between cursor-pointer text-left overflow-hidden"
        style={{ animationDelay: '220ms' }}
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
              <PieChart size={15.5} className="text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-white text-[14.5px] leading-tight truncate">
                Payment Breakdown
              </h3>
              <p className="text-[10px] text-rose-100 font-semibold truncate">
                Payment method distribution
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openModal();
            }}
            className="relative z-10 text-[11px] font-extrabold text-[#CF0A17] bg-white hover:bg-rose-50 px-3 py-1 rounded-full shadow-xs transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View Details</span>
            <ArrowRight size={11} />
          </button>
        </div>

        <div className="relative p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row items-center gap-4 my-auto">
          {/* Subtle decorative stacked gold coins accent (bottom-left) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 64 52"
            className="pointer-events-none hidden sm:block absolute bottom-1.5 left-2 w-10 h-8 opacity-90"
          >
            <ellipse cx="20" cy="42" rx="14" ry="5" fill="#D97706" />
            <ellipse cx="20" cy="39" rx="14" ry="5" fill="#FBBF24" />
            <ellipse cx="20" cy="35" rx="14" ry="5" fill="#D97706" />
            <ellipse cx="20" cy="32" rx="14" ry="5" fill="#FDE68A" />
            <ellipse cx="38" cy="45" rx="11" ry="4" fill="#B45309" />
            <ellipse cx="38" cy="42" rx="11" ry="4" fill="#FBBF24" />
            <ellipse cx="38" cy="38" rx="11" ry="4" fill="#FDE68A" />
          </svg>
          <svg
            width={116}
            height={116}
            viewBox="0 0 116 116"
            className="relative z-10 shrink-0"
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

      {/* ── Payment Breakdown Detailed Modal matching Screenshot ── */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {modalOpen && (
              <>
                <motion.div
                  key="payment-breakdown-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24 }}
                  onClick={() => setModalOpen(false)}
                  className="fixed inset-0 z-[110] bg-black/55 backdrop-blur-md cursor-pointer"
                />

                <motion.div
                  key="payment-breakdown-modal"
                  initial={{ opacity: 0, scale: 0.9, y: 26, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.93, y: 18, filter: 'blur(6px)' }}
                  transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.82 }}
                  className="fixed inset-3 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[580px] sm:max-w-[94vw] max-h-[90vh] z-[120] rounded-3xl bg-gradient-to-b from-white via-[#FFFDFD] to-[#FFF2F4] border border-rose-200/90 shadow-[0_32px_80px_rgba(24,10,14,0.34)] flex flex-col overflow-hidden"
                >
                  {/* Curved Red Gradient Header Banner */}
                  <div className="relative bg-gradient-to-r from-[#EC1B28] via-[#CF0A17] to-[#9E040F] px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 600 110"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 w-full h-full overflow-hidden"
                    >
                      <path
                        d="M260,110 C350,25 470,15 600,75 L600,110 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.14"
                      />
                      <path
                        d="M360,110 C450,45 530,25 600,10 L600,110 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.09"
                      />
                    </svg>

                    <div className="relative z-10 flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs flex items-center justify-center shadow-sm shrink-0">
                        <CreditCard size={21} className="text-white" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-black tracking-tight leading-tight">
                          Payment Breakdown
                        </h2>
                        <p className="text-xs text-rose-100 font-semibold">
                          Payment method distribution
                        </p>
                      </div>
                    </div>

                    <div className="relative z-20 flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setPeriodDropdownOpen((v) => !v)}
                          className="h-8.5 px-3 rounded-full bg-white/20 hover:bg-white/30 border border-white/35 text-white text-xs font-extrabold flex items-center gap-1.5 backdrop-blur-xs transition cursor-pointer"
                        >
                          <Calendar size={12.5} />
                          <span>{modalPeriodLabel}</span>
                          <ChevronDown size={13} />
                        </button>

                        <AnimatePresence>
                          {periodDropdownOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: 6, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 4, scale: 0.95 }}
                              className="absolute right-0 mt-1.5 w-40 rounded-2xl bg-white border border-rose-200 shadow-xl py-1 z-50 overflow-hidden"
                            >
                              {MODAL_PERIOD_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    setModalPeriod(opt.id);
                                    setPeriodDropdownOpen(false);
                                  }}
                                  className={`w-full px-3.5 py-2 text-left text-xs font-extrabold transition cursor-pointer ${
                                    modalPeriod === opt.id
                                      ? 'bg-rose-50 text-[#DC0914]'
                                      : 'text-gray-700 hover:bg-rose-50/50'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="w-8.5 h-8.5 rounded-full bg-white text-[#1B1717] hover:bg-rose-50 hover:text-[#DC0914] flex items-center justify-center shadow-md transition active:scale-90 cursor-pointer"
                        aria-label="Close Payment Breakdown"
                      >
                        <X size={16} strokeWidth={2.8} />
                      </button>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="token-scroll flex-1 overflow-y-auto p-5 space-y-4">
                    {/* Hero Donut + Right Breakdown Legend */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.05 }}
                      className="flex flex-col sm:flex-row items-center gap-6 px-2 py-2"
                    >
                      <svg
                        width={168}
                        height={168}
                        viewBox="0 0 168 168"
                        className="shrink-0 drop-shadow-[0_6px_14px_rgba(220,9,20,0.08)]"
                        onMouseLeave={() => setModalHoveredKey(null)}
                      >
                        {modalTotalMetric === 0 ? (
                          <circle
                            cx={84}
                            cy={84}
                            r={58}
                            fill="none"
                            stroke="#F3ECE4"
                            strokeWidth={24}
                          />
                        ) : (
                          modalSegments.map((seg, idx) => {
                            if (seg.value <= 0) return null;
                            const isHovered = modalHoveredKey === seg.key;
                            return (
                              <motion.path
                                key={`${seg.key}-${modalPeriod}`}
                                d={describeArc(84, 84, 58, seg.startAngle, seg.endAngle)}
                                fill="none"
                                stroke={seg.color}
                                strokeWidth={isHovered ? 29 : 25}
                                strokeLinecap="butt"
                                initial={{ pathLength: 0, opacity: 0.4 }}
                                animate={{ pathLength: 1, opacity: modalHoveredKey && !isHovered ? 0.45 : 1 }}
                                transition={{
                                  pathLength: { duration: 0.65, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] },
                                  opacity: { duration: 0.2 },
                                }}
                                className="cursor-pointer transition-[stroke-width] duration-200"
                                onMouseEnter={() => setModalHoveredKey(seg.key)}
                              />
                            );
                          })
                        )}

                        <text
                          x={84}
                          y={80}
                          textAnchor="middle"
                          fontSize={22}
                          fontWeight={900}
                          fill="#1B1717"
                        >
                          {activeModalItem
                            ? `${activeModalItem.pct}%`
                            : `₹${formatShortAmount(modalTotal)}`}
                        </text>
                        <text
                          x={84}
                          y={100}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={700}
                          fill="#6B7280"
                        >
                          {activeModalItem ? activeModalItem.label : 'Total'}
                        </text>
                      </svg>

                      <div className="flex-1 w-full space-y-2.5">
                        {modalItems.map((row) => {
                          const isHovered = modalHoveredKey === row.key;
                          return (
                            <div
                              key={row.key}
                              onMouseEnter={() => setModalHoveredKey(row.key)}
                              onMouseLeave={() => setModalHoveredKey(null)}
                              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl transition cursor-pointer ${
                                isHovered
                                  ? 'bg-rose-50/90 border border-rose-200'
                                  : 'bg-white/90 border border-rose-100/80 hover:border-rose-200'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 text-sm font-extrabold text-[#1B1717]">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ background: row.color }}
                                />
                                <span>{row.label}</span>
                              </span>
                              <span className="text-sm font-extrabold text-gray-500 tabular-nums">
                                {row.pct}%
                              </span>
                              <span className="text-sm font-black text-[#1B1717] tabular-nums min-w-[70px] text-right">
                                ₹{formatShortAmount(row.value)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>

                    {/* Transaction Summary (3 Pastel Method Cards) */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <ReceiptText size={15} className="text-[#DC0914]" />
                        <h3 className="text-sm font-black text-[#1B1717]">
                          Transaction Summary
                        </h3>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {modalItems.map((item, idx) => {
                          const cardTheme =
                            item.key === 'Cash'
                              ? {
                                  box: 'bg-gradient-to-br from-[#FFF4F5] to-[#FFE7EB] border-rose-200/80',
                                  iconBox: 'bg-[#DC0914] text-white',
                                  Icon: Banknote,
                                }
                              : item.key === 'UPI'
                                ? {
                                    box: 'bg-gradient-to-br from-[#FFFBF0] to-[#FEF0C7] border-amber-200/80',
                                    iconBox: 'bg-amber-500 text-white',
                                    Icon: Smartphone,
                                  }
                                : {
                                    box: 'bg-gradient-to-br from-[#F7F3FF] to-[#EAE2FF] border-violet-200/80',
                                    iconBox: 'bg-violet-600 text-white',
                                    Icon: CreditCard,
                                  };
                          const Icon = cardTheme.Icon;
                          return (
                            <motion.div
                              key={item.key}
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.3, delay: 0.1 + idx * 0.05 }}
                              className={`rounded-2xl border p-3 flex items-center gap-2.5 shadow-2xs ${cardTheme.box}`}
                            >
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${cardTheme.iconBox}`}
                              >
                                <Icon size={17} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-gray-500">
                                  {item.label}
                                </p>
                                <p className="text-base font-black text-[#1B1717] tabular-nums truncate">
                                  ₹{formatShortAmount(item.value)}
                                </p>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Recent Transactions Table */}
                    <div className="rounded-2xl border border-rose-200/80 bg-white overflow-hidden shadow-2xs">
                      <div className="px-4 py-2.5 bg-gradient-to-r from-[#FFF0F2] via-[#FFE6EA] to-[#FFF0F2] border-b border-rose-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-[#DC0914]" />
                          <h4 className="text-xs sm:text-sm font-black text-[#1B1717]">
                            Recent Transactions
                          </h4>
                        </div>
                        {onNavigateOrders && (
                          <button
                            type="button"
                            onClick={() => {
                              setModalOpen(false);
                              onNavigateOrders();
                            }}
                            className="text-xs font-black text-[#DC0914] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>View All</span>
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>

                      {recentTxRows.length === 0 ? (
                        <div className="py-8 text-center text-xs font-semibold text-gray-400">
                          No transactions in this period.
                        </div>
                      ) : (
                        <div className="overflow-x-auto max-h-56 overflow-y-auto">
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="text-[10.5px] font-extrabold text-gray-500 bg-[#FFF9FA] border-b border-rose-100">
                                <th className="py-2 px-3 text-center w-9">#</th>
                                <th className="py-2 px-3 text-left">Method</th>
                                <th className="py-2 px-3 text-left">Amount</th>
                                <th className="py-2 px-3 text-right">Time</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-rose-100/70">
                              {recentTxRows.map((tx, idx) => (
                                <motion.tr
                                  key={`${tx.invoiceNo}-${idx}`}
                                  initial={{ opacity: 0, x: -8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ duration: 0.24, delay: Math.min(idx * 0.035, 0.25) }}
                                  onClick={() => {
                                    if (onViewOrder) {
                                      setModalOpen(false);
                                      onViewOrder(tx);
                                    }
                                  }}
                                  className={`hover:bg-[#FFF8F9] transition-colors ${
                                    onViewOrder ? 'cursor-pointer' : ''
                                  }`}
                                >
                                  <td className="py-2.5 px-3 text-center font-bold text-gray-500 tabular-nums">
                                    {idx + 1}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2 font-extrabold text-[#1B1717]">
                                      {methodIcon(tx.paymentMode)}
                                      <span>{tx.paymentMode || 'Cash'}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 font-black text-[#1B1717] tabular-nums">
                                    ₹{formatShortAmount(tx.total)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-semibold text-gray-500 tabular-nums whitespace-nowrap">
                                    {formatTxTime(tx.date)}
                                  </td>
                                </motion.tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Close Pill Button */}
                  <div className="px-5 py-3 bg-[#FFF8F9] border-t border-rose-100 flex justify-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="h-9 px-6 rounded-full bg-gradient-to-r from-[#EA1D2A] to-[#B00610] hover:brightness-110 text-white text-xs font-black flex items-center gap-1.5 shadow-[0_6px_16px_rgba(220,9,20,0.3)] transition active:scale-95 cursor-pointer"
                    >
                      <X size={13} strokeWidth={3} />
                      <span>Close</span>
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
