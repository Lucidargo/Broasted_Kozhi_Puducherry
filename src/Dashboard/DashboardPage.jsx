import { useState, useMemo } from 'react';
import { Menu, Calendar, X, FileSpreadsheet, Clock } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { exportOrdersToExcel } from '../utils/excelExport';
import StatsCards from './StatsCards';
import RevenueChart from './RevenueChart';
import PaymentBreakdown from './PaymentBreakdown';
import TopItemsTable from './TopItemsTable';
import RecentTransactions from './RecentTransactions';

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function DashboardPage({ onViewOrder, onToggleSidebar, onNavigateOrders }) {
  const now = new Date();
  const { orders } = useBilling();

  // Analytics Filter States — Defaulting to 'Today'
  const [timeFilter, setTimeFilter] = useState('Today'); // 'Today' | 'Yesterday' | 'Week' | 'Month' | 'All Time' | 'Custom'
  const [startDate, setStartDate] = useState(() => getLocalDateStr());
  const [endDate, setEndDate] = useState(() => getLocalDateStr());

  // Reset filter back to default (Today)
  const handleResetFilter = () => {
    setTimeFilter('Today');
    const today = getLocalDateStr();
    setStartDate(today);
    setEndDate(today);
  };

  // Filter orders dynamically based on selected date filter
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

    // All Time
    return orders;
  }, [orders, timeFilter, startDate, endDate]);

  const handleExportPeriod = () => {
    const label = timeFilter === 'Custom' ? `${startDate}_to_${endDate}` : timeFilter.replace(/\s+/g, '_');
    exportOrdersToExcel(filteredOrders, `BK_Dashboard_${label}.xlsx`);
  };

  const todayDisplay = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[#f7f0e8]">
      {/* ── Top Header Bar ── */}
      <div className="bg-white px-4 sm:px-6 py-3 sm:py-3.5 border-b border-bk-gold/30 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 sm:p-2.5 rounded-[10px] bg-[#282828] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/20"
            title="Toggle Navigation Menu"
          >
            <Menu size={20} />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-bk-charcoal tracking-tight">
              Analytics &amp; Sales Dashboard
            </h1>
            <p className="text-[11px] text-gray-500 font-medium hidden sm:flex items-center gap-1.5">
              <Clock size={11} className="text-bk-gold-dark" />
              <span>{todayDisplay} · Broasted Kozhi POS Hub</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportPeriod}
          disabled={filteredOrders.length === 0}
          className={`flex items-center gap-1.5 text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl transition shadow-sm active:scale-95 shrink-0 ${
            filteredOrders.length === 0
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
              : 'bg-bk-gold hover:bg-bk-gold-dark text-bk-charcoal'
          }`}
          title="Export filtered orders to Excel"
        >
          <FileSpreadsheet size={15} />
          <span className="hidden sm:inline">Export Report</span>
        </button>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 p-4 md:p-6 space-y-5 max-w-screen-2xl w-full mx-auto">
        {/* ── Analytics Time & Range Filter Bar ── */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-bk-gold/25 flex flex-wrap items-center justify-between gap-3 animate-fadeSlideUp">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-bk-red/10 flex items-center justify-center text-bk-red shrink-0">
              <Calendar size={19} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-bk-charcoal uppercase tracking-wider flex items-center gap-1.5">
                Analytics Period Filter
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </p>
              <p className="text-xs text-gray-500 font-medium">
                Active View:{' '}
                <strong className="text-bk-red font-extrabold">
                  {timeFilter === 'Custom' ? `${startDate} to ${endDate}` : timeFilter}
                </strong>{' '}
                ({filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''} found)
              </p>
            </div>
          </div>

          {/* Filter Preset Buttons + Reset Filter Button */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['Today', 'Yesterday', 'Week', 'Month', 'All Time', 'Custom'].map((filter) => {
              const isActive = timeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setTimeFilter(filter)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all duration-200 flex items-center gap-1.5 active:scale-95 ${
                    isActive
                      ? 'bg-bk-red text-white shadow-md shadow-bk-red/20 ring-2 ring-bk-red/25'
                      : 'bg-bk-cream text-bk-charcoal/80 hover:bg-bk-gold/25 hover:text-bk-charcoal border border-bk-gold/30'
                  }`}
                >
                  {filter === 'Custom' && <Calendar size={13} />}
                  {filter === 'Today'
                    ? 'Today (Default)'
                    : filter === 'Custom'
                    ? 'Custom Range'
                    : filter}
                </button>
              );
            })}

            {timeFilter !== 'Today' && (
              <button
                type="button"
                onClick={handleResetFilter}
                className="px-3 py-2 rounded-xl text-xs font-extrabold text-red-600 hover:text-white bg-red-50 hover:bg-red-600 border border-red-200 transition-all duration-200 flex items-center gap-1 shadow-xs active:scale-95 animate-fadeSlideUp"
                title="Reset filter to Today"
              >
                <X size={14} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Custom Date Range Picker */}
          {timeFilter === 'Custom' && (
            <div className="w-full pt-3 border-t border-gray-100 flex flex-wrap items-center gap-4 animate-fadeSlideUp">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-500">From Date:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="text-xs font-bold border border-bk-gold/40 bg-bk-cream px-3.5 py-2 rounded-xl outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/20 transition text-bk-charcoal shadow-inner"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-500">To Date:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="text-xs font-bold border border-bk-gold/40 bg-bk-cream px-3.5 py-2 rounded-xl outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/20 transition text-bk-charcoal shadow-inner"
                />
              </div>
            </div>
          )}
        </div>

        {/* KPI cards */}
        <StatsCards ordersProp={filteredOrders} timeFilter={timeFilter} />

        {/* Redesigned Revenue Trajectory Chart — full width */}
        <RevenueChart
          ordersProp={filteredOrders}
          timeFilter={timeFilter}
          startDate={startDate}
          endDate={endDate}
        />

        {/* 2-col: Payment breakdown + Top selling items */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <PaymentBreakdown ordersProp={filteredOrders} />
          <TopItemsTable ordersProp={filteredOrders} />
        </div>

        {/* Recent transactions — full width */}
        <RecentTransactions
          onView={onViewOrder}
          ordersProp={filteredOrders}
          onNavigateOrders={onNavigateOrders}
        />

        {/* Footer */}
        <p className="text-center text-[11px] text-gray-400 pb-4">
          © {now.getFullYear()} Broasted Kozhi · Villianur, Pondicherry · 605110
        </p>
      </div>
    </div>
  );
}
