import { motion } from 'motion/react';
import {
  Store,
  Armchair,
  Package,
  LayoutGrid,
  Clock,
  ShoppingBag,
  TrendingUp,
  Sparkles,
  UtensilsCrossed,
  Users,
  SlidersHorizontal,
  ArrowRight,
  Layers,
  Menu,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import type { TableOrderSection, ViewId } from '../../types/billing';

interface NewTabLaunchpadProps {
  onNavigate: (view: ViewId, tableSection?: TableOrderSection) => void;
  onToggleSidebar?: () => void;
}

interface LaunchCard {
  id: string;
  title: string;
  subtitle: string;
  view: ViewId;
  tableSection?: TableOrderSection;
  icon: LucideIcon;
  badge?: string;
  accentBg: string;
  accentText: string;
}

export default function NewTabLaunchpad({
  onNavigate,
  onToggleSidebar,
}: NewTabLaunchpadProps) {
  const { cartCount, heldBills, tables } = useBilling();

  const cards: LaunchCard[] = [
    {
      id: 'billing',
      title: 'Billing & POS',
      subtitle: 'Quick counter billing, combos, split payments & thermal print',
      view: 'billing',
      icon: Store,
      badge: cartCount > 0 ? `${cartCount} in cart` : undefined,
      accentBg: 'from-rose-50 to-amber-50 border-rose-200',
      accentText: 'text-[#DC0914]',
    },
    {
      id: 'dine-in',
      title: 'Dine-In Tables',
      subtitle: 'Live customer seating, hold bills & table switching',
      view: 'table-orders',
      tableSection: 'dine-in',
      icon: Armchair,
      badge: heldBills.length > 0 ? `${heldBills.length} active` : `${tables.length} tables`,
      accentBg: 'from-emerald-50 to-teal-50 border-emerald-200',
      accentText: 'text-emerald-700',
    },
    {
      id: 'takeaway-parcel',
      title: 'Takeaway Parcel',
      subtitle: 'Parcel orders, packaging fee rules & quick billing',
      view: 'table-orders',
      tableSection: 'takeaway-parcel',
      icon: Package,
      accentBg: 'from-amber-50 to-orange-50 border-amber-200',
      accentText: 'text-amber-700',
    },
    {
      id: 'active-orders',
      title: 'Active Orders',
      subtitle: 'Resume, finish, or transfer held Dine-In & Parcel bills',
      view: 'table-orders',
      tableSection: 'active-orders',
      icon: Clock,
      badge: heldBills.length > 0 ? `${heldBills.length} pending` : undefined,
      accentBg: 'from-orange-50 to-rose-50 border-orange-200',
      accentText: 'text-orange-700',
    },
    {
      id: 'table-management',
      title: 'Table Management',
      subtitle: 'Configure restaurant tables & seating capacities',
      view: 'table-orders',
      tableSection: 'table-management',
      icon: LayoutGrid,
      accentBg: 'from-teal-50 to-cyan-50 border-teal-200',
      accentText: 'text-teal-700',
    },
    {
      id: 'orders',
      title: 'Live Orders',
      subtitle: 'Search receipts, filter Dine-In/Take-Away & edit invoices',
      view: 'orders',
      icon: ShoppingBag,
      accentBg: 'from-rose-50 to-pink-50 border-rose-200',
      accentText: 'text-rose-700',
    },
    {
      id: 'dashboard',
      title: 'Dashboard (Analytics)',
      subtitle: 'Daily sales summary, revenue totals & recent bills',
      view: 'dashboard',
      icon: TrendingUp,
      accentBg: 'from-amber-50 to-yellow-50 border-amber-200',
      accentText: 'text-amber-700',
    },
    {
      id: 'menu',
      title: 'Menu & Inventory',
      subtitle: 'Manage dishes, daily Combo Offers, variants & pricing',
      view: 'menu',
      icon: UtensilsCrossed,
      accentBg: 'from-red-50 to-amber-50 border-red-200',
      accentText: 'text-[#DC0914]',
    },
    {
      id: 'insights',
      title: 'Insights',
      subtitle: 'Detailed performance trends & item breakdown charts',
      view: 'insights',
      icon: Sparkles,
      accentBg: 'from-violet-50 to-fuchsia-50 border-violet-200',
      accentText: 'text-violet-700',
    },
    {
      id: 'staff',
      title: 'Staff Management',
      subtitle: 'Manage cashier logins, roles & shift schedules',
      view: 'staff',
      icon: Users,
      accentBg: 'from-sky-50 to-indigo-50 border-sky-200',
      accentText: 'text-sky-700',
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Printer setup, store header, backup & export preferences',
      view: 'settings',
      icon: SlidersHorizontal,
      accentBg: 'from-slate-50 to-zinc-100 border-slate-200',
      accentText: 'text-slate-700',
    },
  ];

  return (
    <div className="flex-1 w-full h-full overflow-y-auto bg-gradient-to-br from-[#FFFBF5] via-[#FFF6EC] to-[#FFF2F4] p-3 sm:p-5 lg:p-6">
      <div className="w-full space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="bg-white rounded-2xl sm:rounded-3xl border border-bk-gold/30 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="flex md:hidden p-2 rounded-xl bg-[#282828] hover:bg-black text-white transition active:scale-95 shrink-0"
                aria-label="Toggle Navigation Sidebar"
              >
                <Menu size={20} />
              </button>
            )}
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#DC0914] to-[#9E0610] text-white flex items-center justify-center shadow-md shrink-0">
              <Layers size={21} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl lg:text-2xl font-black text-bk-charcoal tracking-tight truncate">
                Open Workspace in This Tab
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 font-medium">
                Choose any Brosted Kozhi module below —{' '}
                <span className="hidden sm:inline">
                  use <kbd className="px-1.5 py-0.5 rounded bg-bk-cream border border-bk-gold/30 text-[10px] font-bold">Ctrl+T</kbd> for new tabs &amp; <kbd className="px-1.5 py-0.5 rounded bg-bk-cream border border-bk-gold/30 text-[10px] font-bold">Ctrl+W</kbd> to close.
                </span>
                <span className="sm:hidden">tap any card to launch.</span>
              </p>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {cards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.id}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.02, 0.2), duration: 0.22 }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => onNavigate(card.view, card.tableSection)}
                className="group text-left bg-white rounded-2xl border border-bk-gold/25 hover:border-[#DC0914]/50 p-4 shadow-xs hover:shadow-[0_10px_26px_rgba(220,9,20,0.1)] transition-colors duration-200 flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.accentBg} border flex items-center justify-center ${card.accentText} shrink-0`}
                  >
                    <Icon size={19} strokeWidth={2.2} />
                  </div>
                  {card.badge ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[#DC0914] border border-rose-200 text-[10px] font-black">
                      {card.badge}
                    </span>
                  ) : (
                    <ArrowRight
                      size={15}
                      className="text-gray-300 group-hover:text-[#DC0914] group-hover:translate-x-1 transition-all"
                    />
                  )}
                </div>

                <div>
                  <h2 className="text-sm font-black text-bk-charcoal group-hover:text-[#DC0914] transition-colors">
                    {card.title}
                  </h2>
                  <p className="text-[11.5px] text-gray-500 font-medium mt-0.5 leading-snug">
                    {card.subtitle}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
