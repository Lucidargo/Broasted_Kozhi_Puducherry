import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus } from 'lucide-react';
import StackedComboDeck from './StackedComboDeck';
import { useSyncedComboTick } from '../utils/comboSyncTick';
import type { ComboOffer } from '../types/billing';

interface ComboOfferCardProps {
  combo: ComboOffer;
  itemImageMap: Map<string, string>;
  isAdding: boolean;
  onAddCombo: (combo: ComboOffer) => void;
}

export default function ComboOfferCard({
  combo,
  itemImageMap,
  isAdding,
  onAddCombo,
}: ComboOfferCardProps) {
  const items = useMemo(() => combo.items || [], [combo.items]);
  const itemCount = items.length;
  const syncTick = useSyncedComboTick();
  const [manualOffset, setManualOffset] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const safeIdx = itemCount > 0 ? ((syncTick + manualOffset) % itemCount + itemCount) % itemCount : 0;

  const slides = useMemo(
    () =>
      items.map((item) => ({
        label: `${item.qty}× ${item.name}`,
        image:
          (item.itemId && itemImageMap.get(item.itemId)) ||
          itemImageMap.get(item.name.toLowerCase()),
      })),
    [items, itemImageMap]
  );

  const activeItem = items[safeIdx];
  const saveAmt = Math.max(0, combo.originalPrice - combo.comboPrice);

  const handleAdvance = () => {
    if (itemCount <= 1) return;
    setManualOffset((prev) => prev + 1);
  };

  const handleSelectDot = (idx: number) => {
    if (itemCount <= 0) return;
    setManualOffset(idx - (syncTick % itemCount));
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="w-[min(316px,calc(100vw-48px))] sm:w-[316px] bg-white rounded-[5px] border border-amber-200/90 hover:border-rose-400 p-2.5 shadow-xs hover:shadow-md transition-all duration-300 flex items-center gap-2.5 shrink-0"
    >
      <StackedComboDeck
        id={`offer-${combo.id}`}
        slides={slides}
        size="md"
        activeIdx={safeIdx}
        isHovered={isHovered}
        onAdvance={handleAdvance}
      />

      {/* Right: Combo Header, Active Item Label, Pagination Dots, Divider & CTA */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[13px] font-black text-gray-900 truncate leading-tight">
              {combo.name}
            </p>
            {saveAmt > 0 && (
              <span className="text-[9.5px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/90 px-1.5 py-0.5 rounded-[5px] shrink-0 whitespace-nowrap">
                Save ₹{saveAmt}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 mt-1 min-w-0 h-[20px]">
            <span className="text-[9.5px] font-extrabold text-[#DC0914] bg-rose-50/80 border border-rose-200/90 px-1.5 py-0.5 rounded-[5px] shrink-0 whitespace-nowrap">
              {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
            </span>
            {activeItem && (
              <div className="min-w-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={safeIdx}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    title={`${activeItem.qty}× ${activeItem.name}${
                      activeItem.variant ? ` (${activeItem.variant})` : ''
                    }`}
                    className="text-[10.5px] font-bold text-gray-700 truncate block w-full"
                  >
                    {activeItem.qty}× {activeItem.name}
                  </motion.p>
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 mt-1 min-h-[8px] flex-wrap">
            {itemCount > 1 &&
              items.map((it, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <button
                    key={`${it.itemId || it.name}-${idx}`}
                    type="button"
                    onClick={() => handleSelectDot(idx)}
                    aria-label={`Show ${it.name}`}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'w-3.5 bg-[#DC0914]'
                        : 'w-1.5 bg-rose-200 hover:bg-rose-300'
                    }`}
                  />
                );
              })}
          </div>
        </div>

        <div className="border-t border-dashed border-amber-300/80 my-1.5" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1 min-w-0">
            <span className="text-[14px] font-black text-[#DC0914] tabular-nums">
              ₹{combo.comboPrice}
            </span>
            {saveAmt > 0 && (
              <span className="text-[10.5px] font-semibold text-gray-400 line-through tabular-nums">
                ₹{combo.originalPrice}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onAddCombo(combo)}
            disabled={isAdding}
            className="relative overflow-hidden px-3 py-1 rounded-[5px] bg-[#B80D16] hover:bg-[#9E0610] text-white text-[10.5px] font-extrabold shadow-2xs hover:shadow-md active:scale-95 transition flex items-center gap-1 cursor-pointer min-w-[96px] justify-center shrink-0"
          >
            {isAdding && (
              <span
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#FF2A3B] to-[#E10914] pointer-events-none"
                style={{
                  animation: 'comboProgressFill 0.4s linear forwards',
                }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              {isAdding ? (
                <span>Adding combo…</span>
              ) : (
                <>
                  <Plus size={11} />
                  <span>Add Combo</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
