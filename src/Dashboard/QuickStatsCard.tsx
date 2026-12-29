import { useMemo } from 'react';
import {
  Zap,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Armchair,
  ChevronRight,
  ConciergeBell,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import type { Order } from '../types/billing';

interface QuickStatsCardProps {
  ordersProp?: Order[];
  onNavigateTokens?: () => void;
  onNavigateOrders?: () => void;
}

export default function QuickStatsCard({
  ordersProp,
  onNavigateTokens,
  onNavigateOrders,
}: QuickStatsCardProps) {
  const { orders: allOrders, tables, heldBills } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;

  const stats = useMemo(() => {
    let dineInCount = 0;
    let takeawayCount = 0;
    let deliveryCount = 0;
    ordersToUse.forEach((o) => {
      if (o.orderType === 'dine-in') {
        dineInCount += 1;
      } else if (o.orderType === 'home-delivery') {
        deliveryCount += 1;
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
      deliveryCount,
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
      onClick: onNavigateTokens,
    },
    {
      label: 'Takeaway Orders',
      value: `${stats.takeawayCount} Orders`,
      icon: ShoppingBag,
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
      onClick: onNavigateOrders,
    },
    {
      label: 'Home Delivery Orders',
      value: `${stats.deliveryCount} Orders`,
      icon: Bike,
      iconBg: 'bg-orange-50 text-orange-600 border-orange-200/70',
      onClick: onNavigateOrders,
    },
    {
      label: 'Open Tokens',
      value: `${heldBills.length} Running`,
      icon: Armchair,
      iconBg: 'bg-red-50 text-[#DC0914] border-red-200/70',
      onClick: onNavigateTokens,
    },
  ];

  return (
    <div
      className="bg-white rounded-2xl shadow-sm border border-rose-100 hover:shadow-md transition-all duration-300 animate-fadeSlideUp w-full flex flex-col justify-between overflow-hidden"
      style={{ animationDelay: '180ms' }}
    >
      <div>
        {/* Curved Crimson Header Banner */}
        <div className="relative bg-gradient-to-r from-[#EA1D2A] via-[#CF0A17] to-[#9E040F] px-4 py-3 text-white flex items-center gap-2.5 overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 72"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <path
              d="M150,72 C225,18 315,12 400,52 L400,72 Z"
              fill="#FFFFFF"
              fillOpacity="0.14"
            />
            <path
              d="M235,72 C295,28 355,14 400,6 L400,72 Z"
              fill="#FFFFFF"
              fillOpacity="0.09"
            />
          </svg>
          <div className="relative z-10 w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-[#663C00] flex items-center justify-center shadow-[0_3px_10px_rgba(245,158,11,0.45)] shrink-0">
            <Zap size={16} className="fill-[#663C00]" />
          </div>
          <h3 className="relative z-10 font-black text-white text-[15px] tracking-tight">
            Quick Stats
          </h3>
        </div>

        <div className="p-4 sm:px-5 sm:pt-3 sm:pb-2 divide-y divide-rose-50/90">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick || onNavigateOrders}
                className="w-full flex items-center justify-between gap-2.5 py-2.5 px-2 -mx-2 rounded-xl hover:bg-rose-50/55 transition-colors cursor-pointer group text-left"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${row.iconBg}`}
                  >
                    <Icon size={13.5} />
                  </span>
                  <span className="text-xs font-bold text-[#2A1B1B] truncate">
                    {row.label}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-black text-[#1E1415] tabular-nums">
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

      <div className="px-4 sm:px-5 pb-4 pt-1">
        <button
          type="button"
          onClick={onNavigateTokens || onNavigateOrders}
          className="relative overflow-hidden w-full rounded-2xl bg-gradient-to-r from-[#88040C] via-[#DC0914] to-[#B00610] text-white px-3.5 py-2.5 shadow-md hover:brightness-105 active:scale-[0.99] transition flex items-center justify-between gap-2.5 cursor-pointer text-left"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 360 64"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <path
              d="M170,64 C235,16 300,12 360,46 L360,64 Z"
              fill="#FFFFFF"
              fillOpacity="0.12"
            />
          </svg>
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/45 flex items-center justify-center shrink-0 text-amber-300">
              <ConciergeBell size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black leading-tight truncate">
                Exceptional Service
              </p>
              <p className="text-[10px] text-white/85 font-medium truncate">
                for a Great Dining Experience!
              </p>
            </div>
          </div>
          <span className="relative z-10 w-7 h-7 rounded-full bg-white text-[#CF0A17] shadow-xs flex items-center justify-center shrink-0">
            <ChevronRight size={14} strokeWidth={2.75} />
          </span>
        </button>
      </div>
    </div>
  );
}

