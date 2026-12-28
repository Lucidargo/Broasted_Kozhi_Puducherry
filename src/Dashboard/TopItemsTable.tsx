import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trophy,
  ArrowRight,
  UtensilsCrossed,
  X,
  Search,
  Sparkles,
  ShoppingBag,
  TrendingUp,
  Layers,
  ExternalLink,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { formatShortAmount, roundCurrency } from '../utils/paymentUtils';
import { useSyncedComboTick } from '../utils/comboSyncTick';
import type { ComboDeckSlide } from '../components/StackedComboDeck';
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

interface TopItemsTableProps {
  ordersProp?: Order[];
  onNavigateMenu?: () => void;
}

export default function TopItemsTable({ ordersProp, onNavigateMenu }: TopItemsTableProps) {
  const { orders: allOrders, categories, comboOffers } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const syncTick = useSyncedComboTick();

  const [detailsOpen, setDetailsOpen] = useState(false);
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

  const { allRankedItems, topPreviewItems, totalQtyAll, totalRevenueAll } = useMemo(() => {
    const map: Record<string, TopItemRow & { orderSet: Set<string> }> = {};
    let qtySum = 0;
    let revSum = 0;

    ordersToUse.forEach((o, ordIdx) => {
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
          const vLabel = it.variant || 'Standard';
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
      allRankedItems: ranked,
      topPreviewItems: ranked.slice(0, 3),
      totalQtyAll: qtySum,
      totalRevenueAll: revSum,
    };
  }, [ordersToUse, itemMetaMap, itemByNameMap, comboSlidesByIdOrName]);

  const modalItems = useMemo(() => {
    const q = modalQuery.trim().toLowerCase();
    const base = [...allRankedItems].sort((a, b) =>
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
  }, [allRankedItems, modalQuery, sortBy, focusedItemKey]);

  const openFullDetails = (itemKey?: string) => {
    setFocusedItemKey(itemKey || null);
    setModalQuery('');
    setDetailsOpen(true);
  };

  return (
    <>
      <div
        className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between"
        style={{ animationDelay: '260ms' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0">
              <Trophy size={14} />
            </div>
            <div>
              <h3 className="font-extrabold text-bk-charcoal text-sm sm:text-base leading-tight">
                Top Selling Items
              </h3>
              {allRankedItems.length > 0 && (
                <p className="text-[10px] font-bold text-gray-400">
                  {allRankedItems.length} item{allRankedItems.length === 1 ? '' : 's'} · {totalQtyAll} sold
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => openFullDetails()}
            disabled={allRankedItems.length === 0}
            className="text-[11px] font-bold text-gray-600 hover:text-[#DC0914] disabled:opacity-45 bg-bk-cream hover:bg-rose-50 border border-bk-gold/30 hover:border-rose-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight size={11} />
          </button>
        </div>

        {topPreviewItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-gray-400">
            <UtensilsCrossed size={24} className="mb-1.5 opacity-40" />
            <p className="text-xs font-semibold">No top selling items in this period yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 my-auto">
            {topPreviewItems.map((item, idx) => {
              const sharePct = Math.round((item.qty / Math.max(totalQtyAll, 1)) * 100);
              const slides = item.comboSlides;
              const hasComboSlides = Boolean(slides && slides.length > 0);
              const slideIdx = slides && slides.length > 0 ? syncTick % slides.length : 0;
              const activeSlide = slides?.[slideIdx];

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => openFullDetails(item.key)}
                  title={`Open full details for ${item.name}`}
                  className="group bg-[#FFFBF7] rounded-xl border border-bk-gold/25 hover:border-rose-300 p-1.5 transition-all hover:shadow-sm hover:-translate-y-0.5 flex flex-col justify-between text-left cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-amber-50 relative">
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

                    <span className="absolute top-1 left-1 text-[9px] font-black bg-black/70 text-white px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                      #{idx + 1} · ×{item.qty}
                    </span>
                  </div>

                  <div className="pt-1.5 px-0.5 w-full">
                    <p className="text-[11px] font-extrabold text-bk-charcoal line-clamp-2 leading-tight min-h-[26px]">
                      {item.name}
                    </p>
                    <div className="flex items-center justify-between gap-1 mt-1">
                      <span className="text-xs font-black text-[#DC0914] tabular-nums">
                        ₹{formatShortAmount(item.revenue)}
                      </span>
                      <span className="text-[9.5px] font-black bg-rose-50 text-[#DC0914] border border-rose-200/70 px-1.5 py-0.2 rounded-md tabular-nums">
                        {sharePct}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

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
                  initial={{ opacity: 0, scale: 0.92, y: 24, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.94, y: 16, filter: 'blur(6px)' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.85 }}
                  className="fixed inset-3 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[900px] sm:max-w-[94vw] max-h-[88vh] z-[120] rounded-3xl bg-[#FFFDF8] border border-bk-gold/40 shadow-[0_28px_70px_rgba(24,10,14,0.28)] flex flex-col overflow-hidden"
                >
                  {/* Top Decorative Gradient Header */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#DC0914] via-[#FFC72C] to-[#DC0914] shrink-0" />

                  <div className="px-5 py-4 bg-gradient-to-r from-white via-[#FFF7F8] to-[#FFF9EE] border-b border-rose-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EE1D2A] to-[#B00610] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(220,9,20,0.3)] shrink-0">
                        <Trophy size={20} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-black text-[#1B1717] tracking-tight">
                          Top Selling Items · Full Sales Breakdown
                        </h2>
                        <div className="flex items-center gap-2.5 flex-wrap text-xs font-bold text-gray-500 mt-0.5">
                          <span className="inline-flex items-center gap-1 text-[#C81020]">
                            <Layers size={12} />
                            {allRankedItems.length} unique items
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-[#1B1717]">
                            <ShoppingBag size={12} className="text-amber-600" />
                            {totalQtyAll} total units sold
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-black">
                            <TrendingUp size={12} />
                            ₹{formatShortAmount(totalRevenueAll)} revenue
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {onNavigateMenu && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailsOpen(false);
                            onNavigateMenu();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300/80 text-amber-950 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <span>Manage Menu</span>
                          <ExternalLink size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailsOpen(false)}
                        className="w-9 h-9 rounded-full bg-white hover:bg-rose-50 text-gray-600 hover:text-[#DC0914] border border-gray-200 flex items-center justify-center transition active:scale-90 cursor-pointer"
                        aria-label="Close Full Details"
                      >
                        <X size={17} />
                      </button>
                    </div>
                  </div>

                  {/* Filter & Sort Controls */}
                  <div className="px-5 py-3 bg-white/80 border-b border-rose-100/80 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        type="text"
                        value={modalQuery}
                        onChange={(e) => setModalQuery(e.target.value)}
                        placeholder="Filter items, categories or combos..."
                        className="w-full h-9 pl-9 pr-8 rounded-full border border-rose-200 bg-white text-xs font-semibold outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 transition"
                      />
                      {modalQuery && (
                        <button
                          type="button"
                          onClick={() => setModalQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#DC0914] cursor-pointer"
                        >
                          <X size={13} />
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

                  {/* Full Untruncated Items List */}
                  <div className="token-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-gradient-to-b from-[#FFFDF8] to-[#FFF6EE]">
                    {modalItems.length === 0 ? (
                      <div className="py-16 text-center text-gray-400">
                        <UtensilsCrossed size={28} className="mx-auto mb-2 opacity-40" />
                        <p className="text-sm font-bold">No items match your search.</p>
                      </div>
                    ) : (
                      modalItems.map((item, idx) => {
                        const sharePct = Math.round((item.qty / Math.max(totalQtyAll, 1)) * 100);
                        const avgPrice = item.qty > 0 ? roundCurrency(item.revenue / item.qty) : item.unitPrice;
                        const variantEntries = Object.entries(item.variants);
                        const isHighlighted = focusedItemKey === item.key;
                        const slides = item.comboSlides;
                        const slideIdx = slides && slides.length > 0 ? syncTick % slides.length : 0;
                        const activeSlide = slides?.[slideIdx];

                        return (
                          <motion.div
                            key={item.key}
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.34,
                              delay: Math.min(idx * 0.04, 0.32),
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={`rounded-2xl border p-3.5 sm:p-4 bg-white shadow-2xs transition-all ${
                              isHighlighted
                                ? 'border-[#DC0914] ring-2 ring-rose-200 bg-gradient-to-r from-[#FFF9F9] to-white'
                                : 'border-[#EADBC5] hover:border-rose-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                              {/* Rank + Photo */}
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <span
                                  className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 shadow-2xs ${
                                    idx === 0
                                      ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-black'
                                      : idx === 1
                                      ? 'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-800'
                                      : idx === 2
                                      ? 'bg-gradient-to-br from-orange-200 to-amber-300 text-amber-950'
                                      : 'bg-rose-50 text-[#C81020] border border-rose-200'
                                  }`}
                                >
                                  #{idx + 1}
                                </span>

                                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-amber-50 border border-amber-200/80 shrink-0 relative">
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
                                            <UtensilsCrossed size={18} />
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
                                      <UtensilsCrossed size={20} />
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-sm sm:text-base font-black text-[#1B1717] leading-snug break-words">
                                      {item.name}
                                    </h3>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                                        item.isCombo
                                          ? 'bg-rose-50 text-[#C81020] border-rose-200'
                                          : 'bg-amber-50 text-amber-900 border-amber-200'
                                      }`}
                                    >
                                      {item.isCombo ? (
                                        <span className="inline-flex items-center gap-1">
                                          <Sparkles size={10} />
                                          Combo Offer
                                        </span>
                                      ) : (
                                        item.categoryName
                                      )}
                                    </span>
                                  </div>

                                  {item.comboSummary && (
                                    <p className="text-xs font-semibold text-gray-600 break-words">
                                      Includes: {item.comboSummary}
                                    </p>
                                  )}

                                  {variantEntries.length > 0 && (
                                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                      {variantEntries.map(([vName, stat]) => (
                                        <span
                                          key={vName}
                                          className="text-[10.5px] font-bold bg-[#FFF7EE] text-[#4B433C] border border-[#E5DAC8] px-2 py-0.5 rounded-lg tabular-nums"
                                        >
                                          {vName}: {stat.qty} × (₹{formatShortAmount(stat.revenue)})
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Right Metrics Block */}
                              <div className="grid grid-cols-4 sm:flex sm:items-center gap-2.5 sm:gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F2E8D9] shrink-0">
                                <div className="text-left sm:text-right">
                                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-gray-400">
                                    Units Sold
                                  </p>
                                  <p className="text-sm font-black text-[#1B1717] tabular-nums">
                                    {item.qty}
                                  </p>
                                </div>
                                <div className="text-left sm:text-right">
                                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-gray-400">
                                    Orders
                                  </p>
                                  <p className="text-sm font-black text-[#1B1717] tabular-nums">
                                    {item.orderCount}
                                  </p>
                                </div>
                                <div className="text-left sm:text-right">
                                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-gray-400">
                                    Avg Price
                                  </p>
                                  <p className="text-sm font-bold text-gray-700 tabular-nums">
                                    ₹{formatShortAmount(avgPrice)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-gray-400">
                                    Revenue ({sharePct}%)
                                  </p>
                                  <p className="text-base font-black text-[#DC0914] tabular-nums">
                                    ₹{formatShortAmount(item.revenue)}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Animated Share Bar */}
                            <div className="mt-3 h-1.5 w-full rounded-full bg-rose-100/80 overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.max(sharePct, 2)}%` }}
                                transition={{
                                  duration: 0.75,
                                  delay: Math.min(idx * 0.05, 0.35),
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className="h-full rounded-full bg-gradient-to-r from-[#E4212B] via-[#FF515E] to-[#FFC72C]"
                              />
                            </div>
                          </motion.div>
                        );
                      })
                    )}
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
