import { useRef } from 'react';
import { motion, Reorder } from 'motion/react';
import {
  Plus,
  X,
  Store,
  TrendingUp,
  LayoutGrid,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Users,
  SlidersHorizontal,
  Compass,
  Armchair,
  Package,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import type { AppTab, TableOrderSection, ViewId } from '../../types/billing';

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
  dashboard: {
    label: 'Dashboard',
    icon: TrendingUp,
    accentClass: 'text-amber-600',
  },
  'table-orders': {
    label: 'Table & Orders',
    icon: LayoutGrid,
    accentClass: 'text-emerald-600',
  },
  orders: {
    label: 'Live Orders',
    icon: ShoppingBag,
    accentClass: 'text-rose-600',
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

const TABLE_SECTION_META: Record<TableOrderSection, { label: string; icon: LucideIcon }> = {
  'dine-in': { label: 'Dine In', icon: Armchair },
  'takeaway-parcel': { label: 'Takeaway Parcel', icon: Package },
  'table-management': { label: 'Tables', icon: LayoutGrid },
  'active-orders': { label: 'Active Orders', icon: Clock },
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
    <div className="h-[36px] sm:h-[34px] w-full bg-[#EFE6DA] border-b border-bk-gold/30 pr-2 flex items-stretch justify-start select-none shrink-0 print:hidden">
      <div className="relative flex-1 min-w-0 flex items-stretch overflow-x-auto no-scrollbar">
        <Reorder.Group
          ref={reorderGroupRef}
          as="div"
          axis="x"
          values={tabs}
          onReorder={onReorderTabs}
          className="relative flex items-stretch gap-0.5 shrink-0 overflow-hidden"
        >
          {tabs.map((tab, idx) => {
            const isActive = tab.id === activeTabId;
            const baseMeta = VIEW_META[tab.view];
            const subMeta =
              tab.view === 'table-orders'
                ? TABLE_SECTION_META[tab.tableSection]
                : null;
            const TabIcon = subMeta?.icon || baseMeta.icon;
            const title = subMeta ? subMeta.label : baseMeta.label;
            const canClose = tabs.length > 1;

            const tabCartCount =
              tab.id === activeTabId ? cartCount : (tabCartCounts[tab.id] || 0);
            const badge =
              tab.view === 'billing' && tabCartCount > 0
                ? tabCartCount
                : tab.view === 'table-orders' && heldBills.length > 0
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
                whileDrag={{ scale: 1.02, zIndex: 40 }}
                onPointerDown={() => onSelectTab(tab.id)}
                onAuxClick={(e) => {
                  if (e.button === 1 && canClose) {
                    e.preventDefault();
                    onCloseTab(tab.id);
                  }
                }}
                title={`${title}${idx < 9 ? ` (Ctrl+${idx + 1})` : ''} · Drag to reorder`}
                className={`group relative flex items-center gap-1.5 sm:gap-2 h-full min-w-[96px] sm:min-w-[124px] max-w-[170px] sm:max-w-[205px] px-2 sm:px-3 cursor-grab active:cursor-grabbing transition-colors duration-150 shrink-0 ${
                  idx === 0 ? 'rounded-tr-[8px]' : 'rounded-t-[8px]'
                } ${
                  isActive
                    ? 'text-bk-charcoal font-extrabold z-20'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/55 font-semibold z-10'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="chrome-active-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className={`absolute inset-0 bg-white border-r border-bk-gold/35 shadow-[0_-2px_8px_rgba(0,0,0,0.04)] ${
                      idx === 0 ? 'rounded-tr-[8px] border-l-0' : 'rounded-t-[8px] border-l'
                    }`}
                  >
                    <span
                      className={`absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#DC0914] via-[#E11D2E] to-amber-500 ${
                        idx === 0 ? 'rounded-tr-[8px]' : 'rounded-t-[8px]'
                      }`}
                    />
                    <span className="absolute -bottom-[1px] inset-x-0 h-[2px] bg-white" />
                  </motion.div>
                )}

                {!isActive && idx > 0 && tabs[idx - 1]?.id !== activeTabId && (
                  <span className="absolute left-0 top-2 bottom-2 w-px bg-bk-gold/25" />
                )}

                <TabIcon
                  size={13.5}
                  strokeWidth={2.3}
                  className={`relative z-10 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? baseMeta.accentClass : 'text-gray-500'
                  }`}
                />

                <span className="relative z-10 text-[11px] sm:text-[11.5px] truncate flex-1 pointer-events-none">
                  {title}
                </span>

                {badge !== null && (
                  <span
                    className={`relative z-10 px-1.5 py-[1px] rounded-full text-[9.5px] font-black leading-tight tabular-nums shrink-0 pointer-events-none ${
                      tab.view === 'billing'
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
                        ? 'text-gray-400 hover:text-[#DC0914] hover:bg-rose-50'
                        : 'opacity-0 group-hover:opacity-100 text-gray-400 hover:text-[#DC0914] hover:bg-rose-100/70'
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
          className="my-auto ml-1 w-6 h-6 rounded-md flex items-center justify-center text-gray-600 hover:text-[#DC0914] hover:bg-white/85 active:scale-90 transition-colors shrink-0 cursor-pointer shadow-none hover:shadow-2xs"
        >
          <Plus size={14} strokeWidth={2.6} />
        </motion.button>
      </div>
    </div>
  );
}
