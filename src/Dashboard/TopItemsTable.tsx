import { useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trophy,
  ArrowRight,
  UtensilsCrossed,
  X,
  Search,
  Sparkles,
  ShoppingCart,
  TrendingUp,
  Package,
  Calendar,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { formatShortAmount, roundCurrency } from '../utils/paymentUtils';
import { useSyncedComboTick } from '../utils/comboSyncTick';
import type { ComboDeckSlide } from '../components/StackedComboDeck';
import type { DashboardTimeFilter } from './DashboardPage';
import type { Order } from '../types/billing';

interface VariantStat {
  qty: number;
  revenue: number;
}

interface TopItemRow {
  key: string;
  name: string;
  categoryName: string;
  qty: number;
  revenue: number;
  orderCount: number;
  unitPrice: number;
  isCombo: boolean;
  comboSummary?: string;
  image?: string;
  comboSlides?: ComboDeckSlide[];
  variants: Record<string, VariantStat>;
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

interface TopItemsTableProps {
  ordersProp?: Order[];
  timeFilterProp?: DashboardTimeFilter;
  onNavigateMenu?: () => void;
}

export default function TopItemsTable({
  ordersProp,
  timeFilterProp = 'Today',
  onNavigateMenu,
}: TopItemsTableProps) {
  const { orders: allOrders, categories, comboOffers } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const syncTick = useSyncedComboTick();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [modalPeriod, setModalPeriod] = useState<DashboardTimeFilter>(timeFilterProp);
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [focusedItemKey, setFocusedItemKey] = useState<string | null>(null);
  const [modalQuery, setModalQuery] = useState('');
  const [sortBy, setSortBy] = useState<'qty' | 'revenue'>('qty');

  const { itemMetaMap, itemByNameMap } = useMemo(() => {
    const byId = new Map<string, { image?: string; categoryName: string }>();
    const byName = new Map<string, { image?: string; categoryName: string }>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        const meta = { image: it.image, categoryName: cat.name };
        byId.set(it.id, meta);
        byName.set(it.name.toLowerCase(), meta);
      });
    });
    return { itemMetaMap: byId, itemByNameMap: byName };
  }, [categories]);

  const comboSlidesByIdOrName = useMemo(() => {
    const byId = new Map<string, ComboDeckSlide[]>();
    const byName = new Map<string, ComboDeckSlide[]>();
    (comboOffers || []).forEach((offer) => {
      const slides: ComboDeckSlide[] = (offer.items || []).map((it) => ({
        label: `${it.qty}× ${it.name}`,
        image:
          (it.itemId && itemMetaMap.get(it.itemId)?.image) ||
          itemByNameMap.get(it.name.toLowerCase())?.image,
      }));
      byId.set(offer.id, slides);
      byName.set(offer.name.toLowerCase(), slides);
    });
    return { byId, byName };
  }, [comboOffers, itemMetaMap, itemByNameMap]);

  const rankOrders = useCallback((sourceOrders: Order[]) => {
    const map: Record<string, TopItemRow & { orderSet: Set<string> }> = {};
    let qtySum = 0;
    let revSum = 0;

    sourceOrders.forEach((o, ordIdx) => {
      const ordId = String(o.invoiceNo ?? ordIdx);
      (o.items || []).forEach((it) => {
        const isCombo = Boolean(
          it.key?.startsWith('combo__') || it.itemId?.startsWith('combo__')
        );
        const comboId =
          it.key?.startsWith('combo__')
            ? it.key.slice('combo__'.length)
            : it.itemId?.startsWith('combo__')
              ? it.itemId.slice('combo__'.length)
              : '';
        const k = isCombo ? `combo:${comboId || it.name}` : it.name;
        const q = Number(it.qty) || 0;
        const unitP = Number(it.unitPrice) || 0;
        const r = roundCurrency(unitP * q);

        if (!map[k]) {
          let comboSlides: ComboDeckSlide[] | undefined;
          if (isCombo || comboSlidesByIdOrName.byName.has(it.name.toLowerCase())) {
            comboSlides =
              (comboId && comboSlidesByIdOrName.byId.get(comboId)) ||
              comboSlidesByIdOrName.byName.get(it.name.toLowerCase());
            if ((!comboSlides || comboSlides.length === 0) && it.variant && it.variant !== 'Combo Offer') {
              comboSlides = it.variant.split(' + ').map((part) => {
                const cleanName = part
                  .replace(/^\d+\s*[x×]\s*/i, '')
                  .replace(/\s*\([^)]*\)\s*$/, '')
                  .trim();
                return {
                  label: part.trim(),
                  image: itemByNameMap.get(cleanName.toLowerCase())?.image,
                };
              });
            }
          }

          const resolvedMeta =
            (it.itemId && itemMetaMap.get(it.itemId)) ||
            itemByNameMap.get(it.name.toLowerCase());

          map[k] = {
            key: k,
            name: it.name,
            categoryName: isCombo ? 'Combo Offer' : resolvedMeta?.categoryName || 'Menu Item',
            qty: 0,
            revenue: 0,
            orderCount: 0,
            unitPrice: unitP,
            isCombo,
            comboSummary: isCombo && it.variant ? it.variant : undefined,
            image: resolvedMeta?.image,
            comboSlides: comboSlides && comboSlides.length > 0 ? comboSlides : undefined,
            variants: {},
            orderSet: new Set<string>(),
          };
        }
        map[k].qty += q;
        map[k].revenue = roundCurrency(map[k].revenue + r);
        map[k].orderSet.add(ordId);
        map[k].orderCount = map[k].orderSet.size;
        if (!isCombo) {
          const vLabel = it.variant || 'Normal';
          const prevV = map[k].variants[vLabel] || { qty: 0, revenue: 0 };
          map[k].variants[vLabel] = {
            qty: prevV.qty + q,
            revenue: roundCurrency(prevV.revenue + r),
          };
        }
        qtySum += q;
        revSum = roundCurrency(revSum + r);
      });
    });

    const ranked: TopItemRow[] = Object.values(map)
      .map(({ orderSet: _unused, ...row }) => row)
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    return {
      ranked,
      totalQty: qtySum,
      totalRev: revSum,
      orderCount: sourceOrders.length,
    };
  }, [itemMetaMap, itemByNameMap, comboSlidesByIdOrName]);

  const { allRankedItems, topPreviewItems, totalQtyAll } = useMemo(() => {
    const res = rankOrders(ordersToUse);
    return {
      allRankedItems: res.ranked,
      topPreviewItems: res.ranked.slice(0, 3),
      totalQtyAll: res.totalQty,
    };
  }, [ordersToUse, rankOrders]);

  // Modal computed list synced with modalPeriod
  const modalOrders = useMemo(() => {
    if (timeFilterProp === 'Custom' && modalPeriod === timeFilterProp && ordersProp) {
      return ordersProp;
    }
    return filterOrdersByPeriod(allOrders, modalPeriod);
  }, [allOrders, modalPeriod, timeFilterProp, ordersProp]);

  const modalStats = useMemo(
    () => rankOrders(modalOrders),
    [modalOrders, rankOrders]
  );

  const modalItems = useMemo(() => {
    const q = modalQuery.trim().toLowerCase();
    const base = [...modalStats.ranked].sort((a, b) =>
      sortBy === 'revenue'
        ? b.revenue - a.revenue || b.qty - a.qty
        : b.qty - a.qty || b.revenue - a.revenue
    );
    const filtered = q
      ? base.filter(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            it.categoryName.toLowerCase().includes(q) ||
            (it.comboSummary ? it.comboSummary.toLowerCase().includes(q) : false)
        )
      : base;
    if (!focusedItemKey) return filtered;
    const focused = filtered.find((it) => it.key === focusedItemKey);
    if (!focused) return filtered;
    return [focused, ...filtered.filter((it) => it.key !== focusedItemKey)];
  }, [modalStats.ranked, modalQuery, sortBy, focusedItemKey]);

  const maxModalQty = useMemo(
    () => Math.max(1, ...modalItems.map((it) => it.qty)),
    [modalItems]
  );

  const openFullDetails = (itemKey?: string) => {
    setModalPeriod(timeFilterProp === 'Custom' ? 'Today' : timeFilterProp);
    setPeriodDropdownOpen(false);
    setFocusedItemKey(itemKey || null);
    setModalQuery('');
    setDetailsOpen(true);
  };

  const modalPeriodLabel =
    MODAL_PERIOD_OPTIONS.find((p) => p.id === modalPeriod)?.label || 'Today';

  return (
    <>
      <div
        className="bg-white rounded-2xl shadow-sm border border-rose-100 hover:border-rose-300 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between overflow-hidden"
        style={{ animationDelay: '260ms' }}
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
              <Trophy size={15.5} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-white text-[14.5px] leading-tight truncate">
                Top Selling Items
              </h3>
              <p className="text-[10px] text-rose-100 font-semibold truncate">
                {allRankedItems.length} item{allRankedItems.length === 1 ? '' : 's'} · {totalQtyAll} sold
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openFullDetails()}
            disabled={allRankedItems.length === 0}
            className="relative z-10 text-[11px] font-extrabold text-[#CF0A17] bg-white hover:bg-rose-50 disabled:opacity-55 px-3 py-1 rounded-full shadow-xs transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight size={11} />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-center">
        {topPreviewItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-gray-400">
            <UtensilsCrossed size={24} className="mb-1.5 opacity-40" />
            <p className="text-xs font-semibold">No top selling items in this period yet.</p>
          </div>
        ) : (
          <div className={`grid ${topPreviewItems.length <= 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-2.5 my-auto`}>
            {topPreviewItems.map((item, idx) => {
              const slides = item.comboSlides;
              const hasComboSlides = Boolean(slides && slides.length > 0);
              const slideIdx = slides && slides.length > 0 ? syncTick % slides.length : 0;
              const activeSlide = slides?.[slideIdx];
              const medalGradient =
                idx === 0
                  ? 'from-[#FCD34D] via-[#F59E0B] to-[#D97706] text-[#663C00]'
                  : idx === 1
                  ? 'from-[#E2E8F0] via-[#CBD5E1] to-[#94A3B8] text-[#1E293B]'
                  : 'from-[#FDBA74] via-[#EA580C] to-[#C2410C] text-white';

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => openFullDetails(item.key)}
                  title={`Open full details for ${item.name}`}
                  className="group relative bg-gradient-to-b from-white via-[#FFFDFE] to-[#FFF2F4] rounded-2xl border border-rose-100 hover:border-rose-300 p-1.5 pb-2 transition-all hover:shadow-md hover:-translate-y-0.5 flex flex-col justify-between text-left cursor-pointer overflow-hidden"
                >
                  <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-amber-50 relative">
                    {hasComboSlides && activeSlide ? (
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                          key={`${item.key}-${slideIdx}`}
                          initial={{ opacity: 0, scale: 1.06, x: 18 }}
                          animate={{ opacity: 1, scale: 1, x: 0 }}
                          exit={{ opacity: 0, scale: 0.96, x: -18 }}
                          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 w-full h-full"
                        >
                          {activeSlide.image ? (
                            <div className="w-full h-full animate-image-focus">
                              <img
                                src={activeSlide.image}
                                alt={activeSlide.label || item.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-rose-300 bg-amber-50">
                              <UtensilsCrossed size={18} />
                            </div>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    ) : item.image ? (
                      <div
                        className="w-full h-full animate-image-focus"
                        style={{ animationDelay: `${idx * 75}ms` }}
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-rose-300">
                        <UtensilsCrossed size={18} />
                      </div>
                    )}

                    {/* Rank Medal Circle Badge */}
                    <span
                      className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-gradient-to-br ${medalGradient} border-2 border-white shadow-sm flex items-center justify-center text-[10px] font-black`}
                    >
                      {idx + 1}
                    </span>
                  </div>

                  <div className="pt-2 px-1 w-full">
                    <p className="text-[11px] font-extrabold text-[#1E1415] line-clamp-2 leading-tight min-h-[26px]">
                      {item.name}
                    </p>
                    <p className="text-xs font-black text-[#E11D2A] tabular-nums mt-0.5">
                      ₹{formatShortAmount(item.revenue)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold bg-[#FFE4E8] text-[#B90813] border border-rose-200/80 px-2 py-0.5 rounded-full tabular-nums">
                        <ShoppingCart size={9.5} />
                        <span>{item.qty} Sold</span>
                      </span>
                      <TrendingUp size={13} className="text-[#E11D2A] opacity-80 shrink-0" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        </div>
      </div>

      {/* ── Top Selling Items Detailed Modal matching Screenshot ── */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {detailsOpen && (
              <>
                <motion.div
                  key="top-items-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24 }}
                  onClick={() => setDetailsOpen(false)}
                  className="fixed inset-0 z-[110] bg-black/55 backdrop-blur-md cursor-pointer"
                />

                <motion.div
                  key="top-items-modal"
                  initial={{ opacity: 0, scale: 0.9, y: 26, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.93, y: 18, filter: 'blur(6px)' }}
                  transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.82 }}
                  className="fixed inset-3 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[700px] sm:max-w-[94vw] max-h-[90vh] z-[120] rounded-3xl bg-gradient-to-b from-white via-[#FFFDFD] to-[#FFF2F4] border border-rose-200/90 shadow-[0_32px_80px_rgba(24,10,14,0.34)] flex flex-col overflow-hidden"
                >
                  {/* Curved Red Gradient Header Banner */}
                  <div className="relative bg-gradient-to-r from-[#EC1B28] via-[#CF0A17] to-[#9E040F] px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 700 110"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 w-full h-full overflow-hidden"
                    >
                      <path
                        d="M320,110 C420,25 540,15 700,75 L700,110 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.14"
                      />
                      <path
                        d="M440,110 C530,45 620,25 700,10 L700,110 Z"
                        fill="#FFFFFF"
                        fillOpacity="0.09"
                      />
                    </svg>

                    <div className="relative z-10 flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-[#663C00] flex items-center justify-center shadow-[0_6px_14px_rgba(245,158,11,0.38)] shrink-0">
                        <Trophy size={22} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-black tracking-tight leading-tight">
                          Top Selling Items
                        </h2>
                        <p className="text-xs text-rose-100 font-semibold">
                          Your best selling menu items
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
                        onClick={() => setDetailsOpen(false)}
                        className="w-8.5 h-8.5 rounded-full bg-white text-[#1B1717] hover:bg-rose-50 hover:text-[#DC0914] flex items-center justify-center shadow-md transition active:scale-90 cursor-pointer"
                        aria-label="Close Full Details"
                      >
                        <X size={16} strokeWidth={2.8} />
                      </button>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="token-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                    {/* 3-Column Blush Summary Strip */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.05 }}
                      className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-white via-[#FFF7F8] to-[#FFEFF2] p-3 grid grid-cols-3 divide-x divide-rose-200/70 shadow-2xs"
                    >
                      <div className="flex items-center justify-center gap-2.5 px-2">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center shrink-0">
                          <TrendingUp size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold text-gray-500">Total Revenue</p>
                          <p className="text-base sm:text-lg font-black text-[#C90915] tabular-nums truncate">
                            ₹{formatShortAmount(modalStats.totalRev)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2.5 px-2">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center shrink-0">
                          <ShoppingCart size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold text-gray-500">Total Orders</p>
                          <p className="text-base sm:text-lg font-black text-[#1B1717] tabular-nums">
                            {modalStats.orderCount}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2.5 px-2">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center shrink-0">
                          <Package size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold text-gray-500">
                            Total Items Sold
                          </p>
                          <p className="text-base sm:text-lg font-black text-[#C90915] tabular-nums">
                            {modalStats.totalQty}
                          </p>
                        </div>
                      </div>
                    </motion.div>

                    {/* Search & Sort Filter Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[180px] max-w-xs">
                        <Search
                          size={13.5}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                          type="text"
                          value={modalQuery}
                          onChange={(e) => setModalQuery(e.target.value)}
                          placeholder="Search items or combos..."
                          className="w-full h-8.5 pl-8.5 pr-7 rounded-full border border-rose-200 bg-white text-xs font-semibold outline-none focus:border-[#DC0914]"
                        />
                        {modalQuery && (
                          <button
                            type="button"
                            onClick={() => setModalQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#DC0914] cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>

                      <div className="inline-flex items-center bg-rose-50/90 border border-rose-200/80 rounded-full p-0.5 gap-0.5">
                        {(
                          [
                            { id: 'qty', label: 'By Qty Sold' },
                            { id: 'revenue', label: 'By Revenue (₹)' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSortBy(opt.id)}
                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                              sortBy === opt.id
                                ? 'bg-[#DC0914] text-white shadow-2xs'
                                : 'text-gray-700 hover:text-[#DC0914]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Ranked Items List */}
                    {modalItems.length === 0 ? (
                      <div className="py-14 text-center text-gray-400">
                        <UtensilsCrossed size={28} className="mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-bold">No items found for this period.</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {modalItems.map((item, idx) => {
                          const relativeBarPct = Math.round((item.qty / maxModalQty) * 100);
                          const variantEntries = Object.entries(item.variants);
                          const isHighlighted = focusedItemKey === item.key;
                          const slides = item.comboSlides;
                          const slideIdx = slides && slides.length > 0 ? syncTick % slides.length : 0;
                          const activeSlide = slides?.[slideIdx];

                          return (
                            <motion.div
                              key={item.key}
                              initial={{ opacity: 0, x: -14, scale: 0.985 }}
                              animate={{ opacity: 1, x: 0, scale: 1 }}
                              transition={{
                                duration: 0.34,
                                delay: Math.min(idx * 0.045, 0.32),
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className={`rounded-2xl border p-3 bg-white shadow-2xs transition ${
                                isHighlighted
                                  ? 'border-[#DC0914] ring-2 ring-rose-200 bg-gradient-to-r from-[#FFF9F9] to-white'
                                  : 'border-rose-100 hover:border-rose-300 hover:shadow-sm'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                {/* Medal Rank + Thumbnail + Details */}
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  {/* Medal Badge matching Screenshot */}
                                  <div className="w-8 flex items-center justify-center shrink-0">
                                    {idx === 0 ? (
                                      <div className="relative flex flex-col items-center">
                                        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border-2 border-amber-200 text-[#5C3A00] text-xs font-black flex items-center justify-center shadow-sm">
                                          1
                                        </span>
                                        <span className="w-3.5 h-2 -mt-1 bg-[#DC0914] rounded-b-sm" />
                                      </div>
                                    ) : idx === 1 ? (
                                      <span className="w-7 h-7 rounded-full bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 border border-slate-300 text-slate-800 text-xs font-black flex items-center justify-center shadow-xs">
                                        2
                                      </span>
                                    ) : idx === 2 ? (
                                      <span className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-300 via-amber-500 to-amber-700 border border-orange-200 text-white text-xs font-black flex items-center justify-center shadow-xs">
                                        3
                                      </span>
                                    ) : (
                                      <span className="text-xs font-extrabold text-gray-500 tabular-nums">
                                        {idx + 1}
                                      </span>
                                    )}
                                  </div>

                                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-amber-50 border border-rose-100 shrink-0 relative shadow-2xs">
                                    {slides && activeSlide ? (
                                      <AnimatePresence mode="popLayout" initial={false}>
                                        <motion.div
                                          key={`${item.key}-modal-${slideIdx}`}
                                          initial={{ opacity: 0, scale: 1.06 }}
                                          animate={{ opacity: 1, scale: 1 }}
                                          exit={{ opacity: 0, scale: 0.96 }}
                                          transition={{ duration: 0.4 }}
                                          className="absolute inset-0 w-full h-full"
                                        >
                                          {activeSlide.image ? (
                                            <div className="w-full h-full animate-image-focus">
                                              <img
                                                src={activeSlide.image}
                                                alt={activeSlide.label || item.name}
                                                className="w-full h-full object-cover"
                                              />
                                            </div>
                                          ) : (
                                            <div className="w-full h-full flex items-center justify-center text-rose-300">
                                              <UtensilsCrossed size={16} />
                                            </div>
                                          )}
                                        </motion.div>
                                      </AnimatePresence>
                                    ) : item.image ? (
                                      <div
                                        className="w-full h-full animate-image-focus"
                                        style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
                                      >
                                        <img
                                          src={item.image}
                                          alt={item.name}
                                          className="w-full h-full object-cover"
                                        />
                                      </div>
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-rose-300">
                                        <UtensilsCrossed size={18} />
                                      </div>
                                    )}
                                  </div>

                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <h3 className="text-sm font-black text-[#1B1717] leading-tight">
                                        {item.name}
                                      </h3>
                                      {item.isCombo && (
                                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black bg-rose-50 text-[#DC0914] border border-rose-200 inline-flex items-center gap-1">
                                          <Sparkles size={9} />
                                          Combo
                                        </span>
                                      )}
                                    </div>

                                    {item.comboSummary ? (
                                      <p className="text-[11px] font-semibold text-gray-600 break-words">
                                        {item.comboSummary}
                                      </p>
                                    ) : variantEntries.length > 0 ? (
                                      <div className="flex items-center gap-1 flex-wrap">
                                        {variantEntries.map(([vName, stat]) => (
                                          <span
                                            key={vName}
                                            className="text-[10.5px] font-bold bg-[#FFF7EF] text-[#5C4438] border border-amber-200/70 px-2 py-0.5 rounded-lg tabular-nums"
                                          >
                                            {vName}: {stat.qty} × (₹{formatShortAmount(roundCurrency(stat.revenue / Math.max(stat.qty, 1)))})
                                          </span>
                                        ))}
                                      </div>
                                    ) : null}

                                    {/* Animated Progress Bar */}
                                    <div className="h-1.5 w-full rounded-full bg-rose-100/80 overflow-hidden">
                                      <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${Math.max(relativeBarPct, 6)}%` }}
                                        transition={{
                                          duration: 0.72,
                                          delay: Math.min(idx * 0.05, 0.35),
                                          ease: [0.22, 1, 0.36, 1],
                                        }}
                                        className="h-full rounded-full bg-gradient-to-r from-[#DC0914] via-[#EF4444] to-[#F59E0B]"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Right 3-Metric Box matching Screenshot */}
                                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FFF7F8] border border-rose-100 px-3 py-2 text-center shrink-0 min-w-[205px]">
                                  <div>
                                    <p className="text-[9.5px] font-bold text-gray-400">
                                      Units Sold
                                    </p>
                                    <p className="text-sm font-black text-[#1B1717] tabular-nums mt-0.5">
                                      {item.qty}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[9.5px] font-bold text-gray-400">
                                      Orders
                                    </p>
                                    <p className="text-sm font-black text-[#1B1717] tabular-nums mt-0.5">
                                      {item.orderCount}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[9.5px] font-bold text-gray-400">
                                      Revenue
                                    </p>
                                    <p className="text-sm font-black text-[#C90915] tabular-nums mt-0.5">
                                      ₹{formatShortAmount(item.revenue)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Bottom Footer Bar */}
                  <div className="px-5 py-3 bg-[#FFF8F9] border-t border-rose-100 flex items-center justify-between gap-2 shrink-0">
                    <div>
                      {onNavigateMenu && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailsOpen(false);
                            onNavigateMenu();
                          }}
                          className="h-8.5 px-3.5 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-xs font-extrabold text-[#1B1717] inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <span>Manage Menu</span>
                          <ExternalLink size={12} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailsOpen(false)}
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
