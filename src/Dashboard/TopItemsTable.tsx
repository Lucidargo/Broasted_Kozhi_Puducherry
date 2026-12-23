import { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, ArrowRight, UtensilsCrossed } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { formatShortAmount } from '../utils/paymentUtils';
import { useSyncedComboTick } from '../utils/comboSyncTick';
import type { ComboDeckSlide } from '../components/StackedComboDeck';
import type { Order } from '../types/billing';

interface TopItemRow {
  key: string;
  name: string;
  qty: number;
  revenue: number;
  unitPrice: number;
  image?: string;
  comboSlides?: ComboDeckSlide[];
}

interface TopItemsTableProps {
  ordersProp?: Order[];
  onNavigateMenu?: () => void;
}

export default function TopItemsTable({ ordersProp, onNavigateMenu }: TopItemsTableProps) {
  const { orders: allOrders, categories, comboOffers } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;
  const syncTick = useSyncedComboTick();

  const itemImageMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        if (it.image) {
          map.set(it.id, it.image);
          map.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return map;
  }, [categories]);

  const comboSlidesByIdOrName = useMemo(() => {
    const byId = new Map<string, ComboDeckSlide[]>();
    const byName = new Map<string, ComboDeckSlide[]>();
    (comboOffers || []).forEach((offer) => {
      const slides: ComboDeckSlide[] = (offer.items || []).map((it) => ({
        label: `${it.qty}× ${it.name}`,
        image:
          (it.itemId && itemImageMap.get(it.itemId)) ||
          itemImageMap.get(it.name.toLowerCase()),
      }));
      byId.set(offer.id, slides);
      byName.set(offer.name.toLowerCase(), slides);
    });
    return { byId, byName };
  }, [comboOffers, itemImageMap]);

  const { topItems, totalQtyAll } = useMemo(() => {
    const map: Record<string, TopItemRow> = {};
    let qtySum = 0;

    ordersToUse.forEach((o) => {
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
        const r = unitP * q;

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
                  image: itemImageMap.get(cleanName.toLowerCase()),
                };
              });
            }
          }

          map[k] = {
            key: k,
            name: it.name,
            qty: 0,
            revenue: 0,
            unitPrice: unitP,
            image:
              (it.itemId && itemImageMap.get(it.itemId)) ||
              itemImageMap.get(it.name.toLowerCase()),
            comboSlides: comboSlides && comboSlides.length > 0 ? comboSlides : undefined,
          };
        }
        map[k].qty += q;
        map[k].revenue += r;
        qtySum += q;
      });
    });

    const sorted = Object.values(map)
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 3);

    return { topItems: sorted, totalQtyAll: qtySum };
  }, [ordersToUse, itemImageMap, comboSlidesByIdOrName]);

  return (
    <div
      className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between"
      style={{ animationDelay: '260ms' }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0">
            <Trophy size={14} />
          </div>
          <h3 className="font-extrabold text-bk-charcoal text-sm sm:text-base">
            Top Selling Items
          </h3>
        </div>

        {onNavigateMenu && (
          <button
            type="button"
            onClick={onNavigateMenu}
            className="text-[11px] font-bold text-gray-600 hover:text-[#DC0914] bg-bk-cream hover:bg-rose-50 border border-bk-gold/30 hover:border-rose-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>

      {topItems.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-gray-400">
          <UtensilsCrossed size={24} className="mb-1.5 opacity-40" />
          <p className="text-xs font-semibold">No top selling items in this period yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 my-auto">
          {topItems.map((item) => {
            const sharePct = Math.round((item.qty / Math.max(totalQtyAll, 1)) * 100);
            const slides = item.comboSlides;
            const hasComboSlides = Boolean(slides && slides.length > 0);
            const slideIdx = slides && slides.length > 0 ? syncTick % slides.length : 0;
            const activeSlide = slides?.[slideIdx];

            return (
              <div
                key={item.key}
                title={`${item.name} · ${item.qty} sold (₹${formatShortAmount(item.revenue)})`}
                className="group bg-[#FFFBF7] rounded-xl border border-bk-gold/25 hover:border-rose-300 p-1.5 transition-all hover:shadow-xs flex flex-col justify-between"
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
                          <img
                            src={activeSlide.image}
                            alt={activeSlide.label || item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-rose-300 bg-amber-50">
                            <UtensilsCrossed size={18} />
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  ) : item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-rose-300">
                      <UtensilsCrossed size={18} />
                    </div>
                  )}
                </div>

                <div className="pt-1.5 px-0.5">
                  <p className="text-[11px] font-extrabold text-bk-charcoal truncate leading-tight">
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
