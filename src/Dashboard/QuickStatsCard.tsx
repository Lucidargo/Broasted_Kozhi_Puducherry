import { useMemo } from 'react';
import {
  Zap,
  UtensilsCrossed,
  ShoppingBag,
  Armchair,
  ChevronRight,
  ConciergeBell,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import type { Order, TableOrderSection } from '../types/billing';

interface QuickStatsCardProps {
  ordersProp?: Order[];
  onNavigateTables?: (section?: TableOrderSection) => void;
  onNavigateOrders?: () => void;
}

export default function QuickStatsCard({
  ordersProp,
  onNavigateTables,
  onNavigateOrders,
}: QuickStatsCardProps) {
  const { orders: allOrders, tables, heldBills } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;

  const stats = useMemo(() => {
    let dineInCount = 0;
    let takeawayCount = 0;
    ordersToUse.forEach((o) => {
      if (o.orderType === 'dine-in') {
        dineInCount += 1;
      } else {
        takeawayCount += 1;
      }
    });

    const totalTables = tables.length || 0;
    const occupiedIds = new Set(
      heldBills.filter((h) => h.tableId).map((h) => h.tableId as string)
    );
    const occupiedTables = occupiedIds.size;
    const availableTables = Math.max(0, totalTables - occupiedTables);

    return {
      dineInCount,
      takeawayCount,
      totalTables,
      occupiedTables,
      availableTables,
    };
  }, [ordersToUse, tables, heldBills]);

  const rows = [
    {
      label: 'Dine-In Orders',
      value: `${stats.dineInCount} Orders`,
      icon: UtensilsCrossed,
      iconBg: 'bg-rose-50 text-[#DC0914] border-rose-200/70',
      onClick: () => onNavigateTables?.('dine-in'),
    },
    {
      label: 'Takeaway Orders',
      value: `${stats.takeawayCount} Orders`,
      icon: ShoppingBag,
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
      onClick: () => onNavigateTables?.('takeaway-parcel'),
    },
    {
      label: 'Occupied Tables',
      value: `${stats.occupiedTables}/${stats.totalTables}`,
      icon: Armchair,
      iconBg: 'bg-red-50 text-[#DC0914] border-red-200/70',
      onClick: () => onNavigateTables?.('active-orders'),
    },
    {
      label: 'Available Tables',
      value: `${stats.availableTables}/${stats.totalTables}`,
      icon: Armchair,
      iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      onClick: () => onNavigateTables?.('table-management'),
    },
  ];

  return (
    <div
      className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between gap-3"
      style={{ animationDelay: '180ms' }}
    >
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0">
            <Zap size={15} className="fill-amber-500 text-amber-600" />
          </div>
          <h3 className="font-extrabold text-bk-charcoal text-base tracking-tight">
            Quick Stats
          </h3>
        </div>

        <div className="divide-y divide-rose-50/90">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick || onNavigateOrders}
                className="w-full flex items-center justify-between gap-2.5 py-2.5 px-2 -mx-2 rounded-xl hover:bg-bk-cream/70 transition-colors cursor-pointer group text-left"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${row.iconBg}`}
                  >
                    <Icon size={13.5} />
                  </span>
                  <span className="text-xs font-semibold text-gray-700 truncate">
                    {row.label}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-black text-bk-charcoal tabular-nums">
                    {row.value}
                  </span>
                  <ChevronRight
                    size={13}
                    className="text-gray-400 group-hover:text-[#DC0914] group-hover:translate-x-0.5 transition-all"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onNavigateTables?.('dine-in')}
        className="w-full rounded-xl bg-gradient-to-r from-[#88040C] via-[#DC0914] to-[#B00610] text-white px-3.5 py-2.5 shadow-md hover:brightness-105 active:scale-[0.99] transition flex items-center justify-between gap-2.5 cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0 text-bk-gold">
            <ConciergeBell size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black leading-tight truncate">
              Exceptional Service
            </p>
            <p className="text-[10px] text-white/80 font-medium truncate">
              for a Great Dining Experience!
            </p>
          </div>
        </div>
        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
          <ChevronRight size={13} />
        </span>
      </button>
    </div>
  );
}

