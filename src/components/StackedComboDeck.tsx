import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { UtensilsCrossed } from 'lucide-react';
import { useSyncedComboTick } from '../utils/comboSyncTick';

export interface ComboDeckSlide {
  label: string;
  image?: string;
}

interface StackedComboDeckProps {
  id: string;
  slides: ComboDeckSlide[];
  size?: 'xs' | 'sm' | 'md';
  activeIdx?: number;
  advanceOffset?: number;
  isHovered?: boolean;
  onAdvance?: () => void;
}

const SIZE_SPECS = {
  xs: {
    stageClass: 'w-[56px] h-[46px]',
    frontClass: 'w-9 h-10 rounded-lg',
    backClass: 'w-8 h-9 rounded-lg',
    backX: 9,
    backHoverX: 12,
    backY: 1,
    frontShift: 10,
    iconSize: 15,
    backIconSize: 12,
  },
  sm: {
    stageClass: 'w-[68px] h-[56px]',
    frontClass: 'w-11 h-12 rounded-xl',
    backClass: 'w-10 h-11 rounded-xl',
    backX: 11,
    backHoverX: 14,
    backY: 1,
    frontShift: 12,
    iconSize: 18,
    backIconSize: 14,
  },
  md: {
    stageClass: 'w-[94px] h-[82px]',
    frontClass: 'w-[60px] h-[68px] rounded-[5px]',
    backClass: 'w-[56px] h-[64px] rounded-[5px]',
    backX: 14,
    backHoverX: 18,
    backY: 2,
    frontShift: 14,
    iconSize: 20,
    backIconSize: 14,
  },
} as const;

export default function StackedComboDeck({
  id,
  slides,
  size = 'md',
  activeIdx: controlledIdx,
  advanceOffset = 0,
  isHovered: externalHovered,
  onAdvance,
}: StackedComboDeckProps) {
  const count = slides.length;
  const syncTick = useSyncedComboTick();
  const [localOffset, setLocalOffset] = useState(0);
  const [internalHover, setInternalHover] = useState(false);

  const isControlled = controlledIdx !== undefined;
  const rawIdx = isControlled ? controlledIdx : syncTick + advanceOffset + localOffset;
  const safeIdx = count > 0 ? ((rawIdx % count) + count) % count : 0;
  const hovered = externalHovered ?? internalHover;
  const spec = SIZE_SPECS[size];

  const triggerAdvance = () => {
    if (count <= 1) return;
    if (onAdvance) {
      onAdvance();
    } else if (!isControlled) {
      setLocalOffset((prev) => prev + 1);
    }
  };

  const activeSlide = slides[safeIdx];
  const leftSlide = count > 1 ? slides[(safeIdx + 1) % count] : undefined;
  const rightSlide =
    count > 2
      ? slides[(safeIdx + 2) % count]
      : count === 2
        ? slides[(safeIdx + 1) % count]
        : undefined;

  return (
    <div
      onMouseEnter={() => {
        if (externalHovered === undefined) setInternalHover(true);
      }}
      onMouseLeave={() => {
        if (externalHovered === undefined) setInternalHover(false);
      }}
      onClick={(e) => {
        if (count > 1) {
          e.stopPropagation();
          triggerAdvance();
        }
      }}
      className={`relative ${spec.stageClass} shrink-0 flex items-center justify-center select-none overflow-visible cursor-pointer`}
      title={activeSlide?.label || 'Combo items'}
    >
      {/* Right-back fanned card (angled +14deg idle, +18deg hover) */}
      {rightSlide && (
        <motion.div
          key={`right-${count > 2 ? (safeIdx + 2) % count : (safeIdx + 1) % count}`}
          initial={{
            opacity: 0.6,
            scale: 0.84,
            x: spec.backX - 2,
            y: spec.backY + 2,
            rotate: 11,
          }}
          animate={{
            opacity: hovered ? 0.96 : 0.85,
            scale: hovered ? 0.92 : 0.88,
            x: hovered ? spec.backHoverX : spec.backX,
            y: hovered ? spec.backY - 3 : spec.backY,
            rotate: hovered ? 18 : 14,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className={`absolute z-0 ${spec.backClass} overflow-hidden border-2 border-white ring-1 ring-black/10 bg-indigo-50 shadow-[0_3px_10px_rgba(17,24,39,0.14)] pointer-events-none`}
        >
          {rightSlide.image ? (
            <img
              src={rightSlide.image}
              alt=""
              className="w-full h-full object-cover blur-[1px] opacity-90"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-indigo-50 to-rose-50 flex items-center justify-center text-rose-300 blur-[0.4px]">
              <UtensilsCrossed size={spec.backIconSize} />
            </div>
          )}
        </motion.div>
      )}

      {/* Left-back fanned card (angled -14deg idle, -18deg hover) */}
      {leftSlide && (
        <motion.div
          key={`left-${(safeIdx + 1) % count}`}
          initial={{
            opacity: 0.72,
            scale: 0.88,
            x: -(spec.backX - 2),
            y: spec.backY + 2,
            rotate: -11,
          }}
          animate={{
            opacity: hovered ? 1 : 0.96,
            scale: hovered ? 0.96 : 0.92,
            x: hovered ? -spec.backHoverX : -spec.backX,
            y: hovered ? spec.backY - 4 : spec.backY,
            rotate: hovered ? -18 : -14,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className={`absolute z-10 ${spec.backClass} overflow-hidden border-2 border-white ring-1 ring-black/10 bg-emerald-50 shadow-[0_4px_12px_rgba(17,24,39,0.16)] pointer-events-none`}
        >
          {leftSlide.image ? (
            <img
              src={leftSlide.image}
              alt=""
              className="w-full h-full object-cover opacity-95"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-emerald-50 to-amber-50 flex items-center justify-center text-rose-400">
              <UtensilsCrossed size={spec.backIconSize} />
            </div>
          )}
        </motion.div>
      )}

      {/* Front active card (smooth spring transition + hover lift up) */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={`${id}-${safeIdx}`}
          initial={{
            opacity: 0,
            scale: 0.84,
            x: -spec.frontShift,
            y: 6,
            rotate: -9,
          }}
          animate={{
            opacity: 1,
            scale: hovered ? 1.06 : 1,
            x: 0,
            y: hovered ? -6 : 0,
            rotate: 0,
          }}
          exit={{
            opacity: 0,
            scale: 0.86,
            x: spec.frontShift,
            y: -6,
            rotate: 9,
          }}
          transition={{ type: 'spring', stiffness: 270, damping: 22, mass: 0.85 }}
          className={`relative z-20 ${spec.frontClass} overflow-hidden border-2 border-white ring-1 ring-black/10 bg-white ${
            hovered
              ? 'shadow-[0_10px_22px_rgba(220,9,20,0.2)]'
              : 'shadow-[0_6px_16px_rgba(17,24,39,0.18)]'
          }`}
        >
          {activeSlide?.image ? (
            <div className="w-full h-full animate-image-focus">
              <img
                src={activeSlide.image}
                alt={activeSlide.label}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-amber-50 via-white to-rose-50 flex items-center justify-center text-[#DC0914]/70">
              <UtensilsCrossed size={spec.iconSize} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
