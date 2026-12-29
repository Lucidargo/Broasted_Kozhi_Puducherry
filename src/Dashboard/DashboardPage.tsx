import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Calendar,
  X,
  FileSpreadsheet,
  Clock,
  ChevronDown,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useBilling } from '../context/useBilling';
import { exportOrdersToExcel } from '../utils/excelExport';
import StatsCards from './StatsCards';
import RevenueChart from './RevenueChart';
import QuickStatsCard from './QuickStatsCard';
import PaymentBreakdown from './PaymentBreakdown';
import TopItemsTable from './TopItemsTable';
import RecentTransactions from './RecentTransactions';
import type { Order } from '../types/billing';

export type DashboardTimeFilter = 'Today' | 'Yesterday' | 'Week' | 'Month' | 'All Time' | 'Custom';

function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface DashboardPageProps {
  onViewOrder: (order: Order) => void;
  onToggleSidebar: () => void;
  onNavigateOrders?: () => void;
  onNavigateTokens?: () => void;
  onNavigateMenu?: () => void;
}

const FILTER_OPTIONS: Array<{ id: DashboardTimeFilter; label: string }> = [
  { id: 'Today', label: 'Today (Default)' },
  { id: 'Yesterday', label: 'Yesterday' },
  { id: 'Week', label: 'Last 7 Days' },
  { id: 'Month', label: 'Last 30 Days' },
  { id: 'All Time', label: 'All Time' },
  { id: 'Custom', label: 'Custom Range' },
];

export default function DashboardPage({
  onViewOrder,
  onToggleSidebar,
  onNavigateOrders,
  onNavigateTokens,
  onNavigateMenu,
}: DashboardPageProps) {
  const now = new Date();
  const { orders } = useBilling();

  const [timeFilter, setTimeFilter] = useState<DashboardTimeFilter>('Today');
  const [startDate, setStartDate] = useState<string>(() => getLocalDateStr());
  const [endDate, setEndDate] = useState<string>(() => getLocalDateStr());
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleResetFilter = () => {
    setTimeFilter('Today');
    const today = getLocalDateStr();
    setStartDate(today);
    setEndDate(today);
    setFilterMenuOpen(false);
  };

  const filteredOrders = useMemo(() => {
    const currentDate = new Date();

    if (timeFilter === 'Today') {
      const todayStr = currentDate.toDateString();
      return orders.filter((o) => new Date(o.date).toDateString() === todayStr);
    }

    if (timeFilter === 'Yesterday') {
      const yest = new Date(currentDate);
      yest.setDate(yest.getDate() - 1);
      const yestStr = yest.toDateString();
      return orders.filter((o) => new Date(o.date).toDateString() === yestStr);
    }

    if (timeFilter === 'Week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      weekAgo.setHours(0, 0, 0, 0);
      return orders.filter((o) => new Date(o.date) >= weekAgo);
    }

    if (timeFilter === 'Month') {
      const monthAgo = new Date();
      monthAgo.setDate(monthAgo.getDate() - 30);
      monthAgo.setHours(0, 0, 0, 0);
      return orders.filter((o) => new Date(o.date) >= monthAgo);
    }

    if (timeFilter === 'Custom') {
      const start = startDate ? new Date(`${startDate}T00:00:00`) : new Date(0);
      const end = endDate ? new Date(`${endDate}T23:59:59.999`) : new Date();
      return orders.filter((o) => {
        const d = new Date(o.date);
        return d >= start && d <= end;
      });
    }

    return orders;
  }, [orders, timeFilter, startDate, endDate]);

  const handleExportPeriod = () => {
    const label =
      timeFilter === 'Custom' ? `${startDate}_to_${endDate}` : timeFilter.replace(/\s+/g, '_');
    exportOrdersToExcel(filteredOrders, `BK_Dashboard_${label}.xlsx`);
  };

  const todayDisplay = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const activeFilterLabel =
    timeFilter === 'Custom'
      ? `${startDate} → ${endDate}`
      : FILTER_OPTIONS.find((f) => f.id === timeFilter)?.label || timeFilter;

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-gradient-to-br from-[#FFFBF5] via-[#FFF4EE] to-[#FFF0F3]">
      {/* ── Top Executive Header Bar ── */}
      <div className="bg-white/95 backdrop-blur-sm px-3 sm:px-5 py-2.5 sm:py-3 border-b border-bk-gold/25 flex flex-wrap items-center justify-between gap-2.5 shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 rounded-[10px] bg-[#282828] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/20"
            title="Toggle Navigation Menu"
          >
            <Menu size={19} />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-bk-charcoal tracking-tight truncate">
              Analytics &amp; Sales Dashboard
            </h1>
            <p className="text-[11px] text-gray-500 font-medium hidden sm:flex items-center gap-1.5">
              <Clock size={11} className="text-bk-gold-dark" />
              <span>
                {todayDisplay} · {filteredOrders.length} order
                {filteredOrders.length !== 1 ? 's' : ''} matched
              </span>
            </p>
          </div>
        </div>

        {/* Right Controls: Dropdown Period Filter + Icon-Only Excel Export */}
        <div className="flex items-center gap-2 shrink-0">
          <div ref={filterMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setFilterMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-bk-cream hover:bg-amber-50 border border-bk-gold/40 text-xs font-extrabold text-bk-charcoal shadow-2xs transition cursor-pointer"
              title="Select Analytics Period"
            >
              <Calendar size={14} className="text-[#DC0914] shrink-0" />
              <span className="max-w-[155px] truncate">{activeFilterLabel}</span>
              <ChevronDown
                size={13.5}
                className={`text-gray-500 transition-transform duration-200 ${
                  filterMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {filterMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 mt-1.5 w-52 bg-white rounded-2xl border border-bk-gold/35 shadow-xl py-1.5 z-50 overflow-hidden"
                >
                  {FILTER_OPTIONS.map((opt) => {
                    const isSelected = timeFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTimeFilter(opt.id);
                          setFilterMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50 text-[#DC0914] font-black'
                            : 'text-bk-charcoal hover:bg-bk-cream'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check size={13} className="text-[#DC0914]" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {timeFilter !== 'Today' && (
            <button
              type="button"
              onClick={handleResetFilter}
              title="Reset period to Today"
              aria-label="Reset period to Today"
              className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-[#DC0914] text-[#DC0914] hover:text-white border border-rose-200 flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X size={15} />
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPeriod}
            disabled={filteredOrders.length === 0}
            title="Export Excel Report"
            aria-label="Export Excel Report"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition shadow-2xs active:scale-95 shrink-0 ${
              filteredOrders.length === 0
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 cursor-pointer'
            }`}
          >
            <FileSpreadsheet size={17} />
          </button>
        </div>
      </div>

      {/* ── Main Container-Fluid Dashboard Grid ── */}
      <div className="flex-1 p-3 sm:p-4 md:p-5 space-y-4 w-full">
        {timeFilter === 'Custom' && (
          <div className="bg-white rounded-2xl px-4 py-2.5 border border-bk-gold/30 shadow-xs flex flex-wrap items-center gap-3 animate-fadeSlideUp">
            <span className="text-xs font-extrabold text-bk-charcoal">Custom Range:</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-gray-500">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs font-bold border border-bk-gold/40 bg-bk-cream px-3 py-1.5 rounded-xl outline-none focus:border-[#DC0914] text-bk-charcoal"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-gray-500">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-xs font-bold border border-bk-gold/40 bg-bk-cream px-3 py-1.5 rounded-xl outline-none focus:border-[#DC0914] text-bk-charcoal"
              />
            </div>
          </div>
        )}

        {/* Row 1: 4 Executive KPI Cards */}
        <StatsCards ordersProp={filteredOrders} timeFilter={timeFilter} />

        {/* Row 2: 8 Cols Revenue Analytics + 4 Cols Quick Stats */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          <div className="xl:col-span-8 min-w-0 flex">
            <RevenueChart
              ordersProp={filteredOrders}
              timeFilter={timeFilter}
              onTimeFilterChange={setTimeFilter}
              startDate={startDate}
              endDate={endDate}
            />
          </div>
          <div className="xl:col-span-4 min-w-0 flex">
            <QuickStatsCard
              ordersProp={filteredOrders}
              onNavigateTokens={onNavigateTokens}
              onNavigateOrders={onNavigateOrders}
            />
          </div>
        </div>

        {/* Row 3: 3-Column Bento Row (Payment Breakdown + Top Selling Items + Recent Orders) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
          <div className="xl:col-span-4 min-w-0 flex">
            <PaymentBreakdown
              ordersProp={filteredOrders}
              timeFilterProp={timeFilter}
              onNavigateOrders={onNavigateOrders}
              onViewOrder={onViewOrder}
            />
          </div>
          <div className="xl:col-span-4 min-w-0 flex">
            <TopItemsTable
              ordersProp={filteredOrders}
              timeFilterProp={timeFilter}
              onNavigateMenu={onNavigateMenu}
            />
          </div>
          <div className="md:col-span-2 xl:col-span-4 min-w-0 flex">
            <RecentTransactions
              onView={onViewOrder}
              ordersProp={filteredOrders}
              onNavigateOrders={onNavigateOrders}
            />
          </div>
        </div>

        <p className="text-center text-[11px] text-gray-400 pb-2">
          © {now.getFullYear()} Brosted Kozhi · Villianur, Pondicherry · 605110
        </p>
      </div>
    </div>
  );
}
