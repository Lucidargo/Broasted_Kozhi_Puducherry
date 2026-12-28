import { useRef } from 'react';
import { motion, Reorder } from 'motion/react';
import {
  Plus,
  X,
  Store,
  TrendingUp,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Users,
  SlidersHorizontal,
  Compass,
  Ticket,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import type { AppTab, ViewId } from '../../types/billing';

interface ChromeTabBarProps {
  tabs: AppTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onReorderTabs: (nextTabs: AppTab[]) => void;
}

const VIEW_META: Record<
  ViewId,
  { label: string; icon: LucideIcon; accentClass: string }
> = {
  billing: {
    label: 'Billing & POS',
    icon: Store,
    accentClass: 'text-[#DC0914]',
  },
  tokenization: {
    label: 'Tokenization',
    icon: Ticket,
    accentClass: 'text-[#DC0914]',
  },
  dashboard: {
    label: 'Dashboard',
    icon: TrendingUp,
    accentClass: 'text-amber-600',
  },
  orders: {
    label: 'Live Orders',
    icon: ShoppingBag,
    accentClass: 'text-rose-600',
  },
  expenses: {
    label: 'Expenses',
    icon: Wallet,
    accentClass: 'text-[#DC0914]',
  },
  insights: {
    label: 'Insights',
    icon: Sparkles,
    accentClass: 'text-violet-600',
  },
  menu: {
    label: 'Menu & Inventory',
    icon: UtensilsCrossed,
    accentClass: 'text-orange-600',
  },
  staff: {
    label: 'Staff',
    icon: Users,
    accentClass: 'text-sky-600',
  },
  settings: {
    label: 'Settings',
    icon: SlidersHorizontal,
    accentClass: 'text-slate-600',
  },
  'new-tab': {
    label: 'New Tab',
    icon: Compass,
    accentClass: 'text-[#DC0914]',
  },
};

export default function ChromeTabBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReorderTabs,
}: ChromeTabBarProps) {
  const { cartCount, heldBills, tabCartCounts } = useBilling();
  const reorderGroupRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="h-[44px] w-full bg-gradient-to-r from-[#FFFDFD] via-[#FFF6F8] to-[#FFFDFD] border-b border-rose-100/90 px-2.5 sm:px-4 flex items-center justify-start select-none shrink-0 print:hidden">
      <div className="relative flex-1 min-w-0 flex items-center overflow-x-auto no-scrollbar py-1">
        <Reorder.Group
          ref={reorderGroupRef}
          as="div"
          axis="x"
          values={tabs}
          onReorder={onReorderTabs}
          className="relative flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-hidden py-0.5"
        >
          {tabs.map((tab, idx) => {
            const isActive = tab.id === activeTabId;
            const baseMeta = VIEW_META[tab.view];
            const TabIcon = baseMeta.icon;
            const title = baseMeta.label;
            const canClose = tabs.length > 1;

            const tabCartCount =
              tab.id === activeTabId ? cartCount : (tabCartCounts[tab.id] || 0);
            const badge =
              tab.view === 'billing' && tabCartCount > 0
                ? tabCartCount
                : tab.view === 'tokenization' && heldBills.length > 0
                  ? heldBills.length
                  : null;

            return (
              <Reorder.Item
                as="div"
                key={tab.id}
                value={tab}
                layout="position"
                dragConstraints={reorderGroupRef}
                dragElastic={0.02}
                dragMomentum={false}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                whileDrag={{ scale: 1.03, zIndex: 40 }}
                onPointerDown={() => onSelectTab(tab.id)}
                onAuxClick={(e) => {
                  if (e.button === 1 && canClose) {
                    e.preventDefault();
                    onCloseTab(tab.id);
                  }
                }}
                title={`${title}${idx < 9 ? ` (Ctrl+${idx + 1})` : ''} · Drag to reorder`}
                className={`group relative flex items-center gap-1.5 sm:gap-2 h-[31px] min-w-[100px] sm:min-w-[126px] max-w-[180px] sm:max-w-[210px] px-3 sm:px-3.5 rounded-full cursor-grab active:cursor-grabbing transition-colors duration-150 shrink-0 ${
                  isActive
                    ? 'text-white font-bold shadow-[0_4px_12px_rgba(220,9,20,0.28)] border border-[#C80815] z-20'
                    : 'bg-white/95 hover:bg-rose-50/75 text-[#2A1B1B] hover:text-[#DC0914] font-semibold border border-rose-200/80 shadow-2xs z-10'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="chrome-active-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#EE1D2A] to-[#C80815]"
                  />
                )}

                <TabIcon
                  size={13.5}
                  strokeWidth={2.3}
                  className={`relative z-10 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-white' : baseMeta.accentClass
                  }`}
                />

                <span className="relative z-10 text-[11px] sm:text-[11.5px] truncate flex-1 pointer-events-none">
                  {title}
                </span>

                {badge !== null && (
                  <span
                    className={`relative z-10 px-1.5 py-[1px] rounded-full text-[9.5px] font-black leading-tight tabular-nums shrink-0 pointer-events-none ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : tab.view === 'billing'
                        ? 'bg-[#DC0914] text-white'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    {badge}
                  </span>
                )}

                {canClose && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    title="Close tab (Ctrl+W)"
                    aria-label={`Close ${title} tab`}
                    className={`relative z-10 w-4 h-4 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-white/85 hover:text-white hover:bg-white/25'
                        : 'opacity-0 group-hover:opacity-100 text-gray-400 hover:text-[#DC0914] hover:bg-rose-100'
                    }`}
                  >
                    <X size={11} strokeWidth={2.6} />
                  </button>
                )}
              </Reorder.Item>
            );
          })}
        </Reorder.Group>

        <motion.button
          layout="position"
          transition={{ type: 'spring', stiffness: 520, damping: 36 }}
          type="button"
          onClick={onNewTab}
          title="Open New Tab (Ctrl+T)"
          aria-label="Open new tab"
          className="my-auto ml-1.5 w-7 h-7 rounded-full flex items-center justify-center text-[#2A1B1B] hover:text-[#DC0914] hover:bg-rose-100/80 active:scale-90 transition-colors shrink-0 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.6} />
        </motion.button>
      </div>
    </div>
  );
}
