import { useState, useMemo, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Users,
  Award,
  TrendingUp,
  TrendingDown,
  Search,
  Clock,
  Phone,
  CreditCard,
  X,
  Eye,
  UtensilsCrossed,
  Flame,
  AlertCircle,
  Menu,
  Download,
  Calendar,
  Banknote,
  Smartphone,
  Wallet,
  Repeat,
  Tag,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import { exportOrdersToExcel } from '../../utils/excelExport';
import {
  SPLIT_PAYMENT_MODE,
  isSplitPaymentOrder,
  getOrderPaymentAmounts,
  formatShortAmount,
} from '../../utils/paymentUtils';
import { formatDisplayInvoiceNo } from '../../utils/invoiceUtils';
import type { Order } from '../../types/billing';

type TimeframeId = 'today' | 'week' | 'month' | 'all' | 'custom';
type InsightsTab = 'customers' | 'dishes' | 'habits';
type CustomerTierFilter = 'all' | 'vip' | 'regular' | 'new' | 'dormant';
type CustomerTier = 'VIP' | 'Regular' | 'New' | 'Dormant';

interface CustomerRecord {
  key: string;
  name: string;
  phone: string;
  totalSpent: number;
  totalOrders: number;
  ordersList: Order[];
  itemCounts: Record<string, number>;
  paymentModes: Record<string, number>;
  firstOrderDate: string;
  lastOrderDate: string;
  avgOrderValue: number;
  favItem: string;
  daysSinceLast: number;
  tier: CustomerTier;
}

interface DishRecord {
  id: string;
  name: string;
  categoryName: string;
  price: number;
  qtySold: number;
  totalRevenue: number;
  ordersCount: number;
  status: string;
}

function InsightRing({
  percent,
  color = '#E4212B',
  size = 42,
  strokeWidth = 4.5,
  label,
}: {
  percent: number;
  color?: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f3ede4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="animate-circle-ring"
          style={
            {
              '--ring-circ': circumference,
              '--ring-offset': offset,
            } as CSSProperties
          }
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums leading-none"
        style={{ color }}
      >
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}

interface InsightsPageProps {
  onViewOrder: (order: Order) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

export default function InsightsPage({ onViewOrder, onToggleSidebar }: InsightsPageProps) {
  const { orders, categories } = useBilling();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeId>('today');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [referenceTimeMs] = useState(() => Date.now());

  const [activeTab, setActiveTab] = useState<InsightsTab>('customers');
  const [customerFilter, setCustomerFilter] = useState<CustomerTierFilter>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRecord | null>(null);

  const handleResetTimeframe = () => {
    setSelectedTimeframe('today');
    const todayStr = new Date().toISOString().split('T')[0];
    setStartDate(todayStr);
    setEndDate(todayStr);
  };

  const filteredOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      if (!o.date) return true;
      const oDate = new Date(o.date);
      if (selectedTimeframe === 'today') {
        return (
          oDate.getDate() === now.getDate() &&
          oDate.getMonth() === now.getMonth() &&
          oDate.getFullYear() === now.getFullYear()
        );
      }
      if (selectedTimeframe === 'week') {
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        sevenDaysAgo.setHours(0, 0, 0, 0);
        return oDate >= sevenDaysAgo;
      }
      if (selectedTimeframe === 'month') {
        return oDate.getMonth() === now.getMonth() && oDate.getFullYear() === now.getFullYear();
      }
      if (selectedTimeframe === 'custom') {
        const start = startDate ? new Date(startDate) : new Date(0);
        start.setHours(0, 0, 0, 0);
        const end = endDate ? new Date(endDate) : new Date();
        end.setHours(23, 59, 59, 999);
        return oDate >= start && oDate <= end;
      }
      return true;
    });
  }, [orders, selectedTimeframe, startDate, endDate]);

  const customerAnalytics = useMemo(() => {
    const customerMap: Record<
      string,
      Omit<CustomerRecord, 'avgOrderValue' | 'favItem' | 'daysSinceLast' | 'tier'>
    > = {};

    filteredOrders.forEach((o) => {
      const phoneKey = (o.customerPhone || '').trim();
      const nameKey = (o.customerName || '').trim();
      const key = phoneKey || (nameKey ? `name_${nameKey.toLowerCase()}` : 'Walk-in Guest');

      if (!customerMap[key]) {
        customerMap[key] = {
          key,
          name: nameKey || (phoneKey ? `Customer (${phoneKey})` : 'Walk-in Guest'),
          phone: phoneKey || 'N/A',
          totalSpent: 0,
          totalOrders: 0,
          ordersList: [],
          itemCounts: {},
          paymentModes: { Cash: 0, UPI: 0, Card: 0, [SPLIT_PAYMENT_MODE]: 0 },
          firstOrderDate: o.date,
          lastOrderDate: o.date,
        };
      }

      const c = customerMap[key];
      c.totalSpent += Number(o.total) || 0;
      c.totalOrders += 1;
      c.ordersList.push(o);

      if (o.date) {
        if (!c.firstOrderDate || new Date(o.date) < new Date(c.firstOrderDate)) {
          c.firstOrderDate = o.date;
        }
        if (!c.lastOrderDate || new Date(o.date) > new Date(c.lastOrderDate)) {
          c.lastOrderDate = o.date;
        }
      }

      if (o.paymentMode && c.paymentModes[o.paymentMode] !== undefined) {
        c.paymentModes[o.paymentMode] += 1;
      }

      (o.items || []).forEach((it) => {
        const itemKey = it.name;
        c.itemCounts[itemKey] = (c.itemCounts[itemKey] || 0) + (it.qty || 1);
      });
    });

    const customersList: CustomerRecord[] = Object.values(customerMap).map((c) => {
      const avgOrderValue = Math.round(c.totalSpent / c.totalOrders);

      let favItem = 'N/A';
      let maxQty = 0;
      Object.entries(c.itemCounts).forEach(([name, qty]) => {
        if (qty > maxQty) {
          maxQty = qty;
          favItem = name;
        }
      });

      const daysSinceLast = c.lastOrderDate
        ? Math.floor((referenceTimeMs - new Date(c.lastOrderDate).getTime()) / (1000 * 60 * 60 * 24))
        : 0;

      let tier: CustomerTier = 'New';
      if (c.totalOrders >= 5) {
        tier = 'VIP';
      } else if (c.totalOrders >= 2) {
        tier = 'Regular';
      }

      if (daysSinceLast > 14 && c.totalOrders >= 2) {
        tier = 'Dormant';
      }

      return {
        ...c,
        avgOrderValue,
        favItem,
        daysSinceLast,
        tier,
      };
    });

    customersList.sort((a, b) => b.totalSpent - a.totalSpent);

    const totalCustomers = customersList.length;
    const repeatCustomers = customersList.filter((c) => c.totalOrders >= 2).length;
    const repeatRate = totalCustomers > 0 ? Math.round((repeatCustomers / totalCustomers) * 100) : 0;
    const topCustomer = customersList[0] || null;
    const avgCLV =
      totalCustomers > 0
        ? Math.round(customersList.reduce((acc, c) => acc + c.totalSpent, 0) / totalCustomers)
        : 0;

    return {
      list: customersList,
      totalCustomers,
      repeatCustomers,
      repeatRate,
      topCustomer,
      avgCLV,
    };
  }, [filteredOrders, referenceTimeMs]);

  const displayedCustomers = useMemo(() => {
    return customerAnalytics.list.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        c.favItem.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;

      if (customerFilter === 'vip') return c.tier === 'VIP';
      if (customerFilter === 'regular') return c.tier === 'Regular';
      if (customerFilter === 'new') return c.tier === 'New';
      if (customerFilter === 'dormant') return c.tier === 'Dormant';

      return true;
    });
  }, [customerAnalytics.list, searchQuery, customerFilter]);

  const dishAnalytics = useMemo(() => {
    const itemSalesMap: Record<string, DishRecord> = {};

    categories.forEach((cat) => {
      (cat.items || []).forEach((it) => {
        itemSalesMap[it.name] = {
          id: it.id,
          name: it.name,
          categoryName: cat.name,
          price: it.price || it.prices?.Normal || 0,
          qtySold: 0,
          totalRevenue: 0,
          ordersCount: 0,
          status: it.status || 'Available',
        };
      });
    });

    filteredOrders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const name = it.name;
        if (!itemSalesMap[name]) {
          itemSalesMap[name] = {
            id: name,
            name,
            categoryName: 'General',
            price: it.unitPrice || 0,
            qtySold: 0,
            totalRevenue: 0,
            ordersCount: 0,
            status: 'Available',
          };
        }
        itemSalesMap[name].qtySold += it.qty || 1;
        itemSalesMap[name].totalRevenue += it.unitPrice * (it.qty || 1);
        itemSalesMap[name].ordersCount += 1;
      });
    });

    const allDishes = Object.values(itemSalesMap);
    const bestsellers = [...allDishes].sort((a, b) => b.qtySold - a.qtySold);
    const leastOrdered = [...allDishes].sort((a, b) => a.qtySold - b.qtySold);

    const categoryTotals: Record<string, { name: string; revenue: number; qty: number }> = {};
    allDishes.forEach((d) => {
      const cat = d.categoryName;
      if (!categoryTotals[cat]) categoryTotals[cat] = { name: cat, revenue: 0, qty: 0 };
      categoryTotals[cat].revenue += d.totalRevenue;
      categoryTotals[cat].qty += d.qtySold;
    });

    const categoriesList = Object.values(categoryTotals).sort((a, b) => b.revenue - a.revenue);
    const totalDishRev = categoriesList.reduce((s, c) => s + c.revenue, 0);

    return {
      bestsellers: bestsellers.slice(0, 8),
      leastOrdered: leastOrdered.slice(0, 8),
      categoriesList,
      totalDishRev,
      totalDishesCount: allDishes.length,
    };
  }, [categories, filteredOrders]);

  const habitAnalytics = useMemo(() => {
    const timeSlots = {
      lunch: { label: 'Lunch Rush (12 PM – 4 PM)', count: 0, revenue: 0, color: '#F4B324' },
      evening: { label: 'Evening Snacks (4 PM – 7 PM)', count: 0, revenue: 0, color: '#E4212B' },
      dinner: { label: 'Dinner Rush (7 PM – 11 PM)', count: 0, revenue: 0, color: '#7C3AED' },
      other: { label: 'Other Off-Peak Hours', count: 0, revenue: 0, color: '#0284C7' },
    };

    const paymentModes: Record<string, number> = { Cash: 0, UPI: 0, Card: 0, [SPLIT_PAYMENT_MODE]: 0 };

    filteredOrders.forEach((o) => {
      const mode = o.paymentMode || 'Cash';
      if (paymentModes[mode] !== undefined) {
        paymentModes[mode] += 1;
      }

      if (o.date) {
        const hour = new Date(o.date).getHours();
        const rev = Number(o.total) || 0;

        if (hour >= 12 && hour < 16) {
          timeSlots.lunch.count += 1;
          timeSlots.lunch.revenue += rev;
        } else if (hour >= 16 && hour < 19) {
          timeSlots.evening.count += 1;
          timeSlots.evening.revenue += rev;
        } else if (hour >= 19 && hour < 23) {
          timeSlots.dinner.count += 1;
          timeSlots.dinner.revenue += rev;
        } else {
          timeSlots.other.count += 1;
          timeSlots.other.revenue += rev;
        }
      }
    });

    return {
      timeSlots: Object.values(timeSlots),
      paymentModes,
      totalOrdersCount: filteredOrders.length,
    };
  }, [filteredOrders]);

  const handleExport = () => {
    exportOrdersToExcel(filteredOrders, `Insights_Customer_Report_${selectedTimeframe}.xlsx`);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6] animate-pos-enter">
      <div className="p-3 sm:px-6 sm:pt-5 pb-0 shrink-0">
        <div className="relative bg-white p-4 sm:p-5 rounded-3xl border border-bk-gold/30 shadow-sm overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-0.5">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onToggleSidebar}
                className="flex md:hidden p-2.5 rounded-xl bg-[#181818] text-white hover:bg-black transition active:scale-95 shrink-0"
                title="Toggle Navigation Menu"
              >
                <Menu size={18} />
              </button>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-[0_6px_16px_rgba(228,33,43,0.28)] shrink-0">
                <Sparkles size={21} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                    Customer &amp; Sales Insights
                  </h1>
                  <span className="bg-amber-50 text-bk-gold-dark border border-bk-gold/50 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Award size={10} /> Intelligence Hub
                  </span>
                </div>
                <p className="text-xs text-bk-charcoal/60 mt-0.5">
                  Deep customer retention metrics, dish performance rankings, and peak ordering analytics.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-[#fffaf2] p-1 rounded-xl border border-bk-gold/35 gap-1 flex-wrap">
                {(
                  [
                    { id: 'today', label: 'Today (Default)' },
                    { id: 'week', label: 'This Week' },
                    { id: 'month', label: 'This Month' },
                    { id: 'all', label: 'All Time' },
                    { id: 'custom', label: 'Custom Range' },
                  ] as const
                ).map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setSelectedTimeframe(tf.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                      selectedTimeframe === tf.id
                        ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                        : 'text-bk-charcoal/70 hover:text-bk-charcoal hover:bg-white'
                    }`}
                  >
                    {tf.id === 'custom' && <Calendar size={12.5} />}
                    {tf.label}
                  </button>
                ))}
              </div>

              {selectedTimeframe !== 'today' && (
                <button
                  type="button"
                  onClick={handleResetTimeframe}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold text-bk-red hover:text-white bg-red-50 hover:bg-bk-red border border-red-200 transition flex items-center gap-1 shadow-2xs active:scale-95 animate-fadeSlideUp"
                  title="Reset filter to Today"
                >
                  <X size={13} />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExport}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#181818] hover:bg-black text-white text-xs font-extrabold rounded-xl transition shadow-sm hover:-translate-y-0.5 active:scale-95"
                title="Export Excel Report"
              >
                <Download size={14} className="text-bk-gold" />
                <span>Export Insights</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {selectedTimeframe === 'custom' && (
        <div className="px-3 sm:px-6 pt-3 shrink-0">
          <div className="bg-white border border-bk-gold/40 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-bk-charcoal shadow-xs animate-fadeSlideUp">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5 text-bk-red">
                <Calendar size={15} />
                <span className="uppercase tracking-wider font-black">Custom Date Range:</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 font-bold">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="border border-bk-gold/40 rounded-xl px-3 py-1.5 bg-[#fffaf2] outline-none focus:border-bk-red text-xs font-bold text-bk-charcoal"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 font-bold">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="border border-bk-gold/40 rounded-xl px-3 py-1.5 bg-[#fffaf2] outline-none focus:border-bk-red text-xs font-bold text-bk-charcoal"
                />
              </div>
            </div>

            <span className="text-xs text-bk-red font-black bg-red-50 border border-red-100 px-2.5 py-1 rounded-full">
              {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''} matched
            </span>
          </div>
        </div>
      )}

      <div className="flex-1 p-3 sm:p-6 space-y-5 max-w-screen-2xl w-full mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl px-4 py-3.5 border border-bk-gold/25 border-l-4 border-l-bk-gold shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                  Total Customers
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-black text-bk-charcoal tabular-nums">
                    {customerAnalytics.totalCustomers}
                  </span>
                  <span className="text-[10.5px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-0.5">
                    <TrendingUp size={10} /> {customerAnalytics.repeatRate}% Repeat
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-bk-gold-dark border border-amber-200/70 flex items-center justify-center shrink-0">
                <Users size={20} />
              </div>
            </div>
            <p className="text-[11px] font-medium text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
              Avg lifetime spend ₹{customerAnalytics.avgCLV.toLocaleString('en-IN')} / customer
            </p>
          </div>

          <div className="bg-white rounded-2xl px-4 py-3.5 border border-bk-gold/25 border-l-4 border-l-purple-600 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                  Repeat Loyalty Rate
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-black text-bk-charcoal tabular-nums">
                    {customerAnalytics.repeatRate}%
                  </span>
                  <span className="text-[10.5px] font-extrabold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                    {customerAnalytics.repeatCustomers} Frequent
                  </span>
                </div>
              </div>
              <InsightRing percent={customerAnalytics.repeatRate} color="#7C3AED" />
            </div>
            <p className="text-[11px] font-medium text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
              Customers with 2+ repeat visits
            </p>
          </div>

          <div className="bg-white rounded-2xl px-4 py-3.5 border border-bk-gold/25 border-l-4 border-l-emerald-500 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                  Top Customer Value
                </p>
                <span className="text-2xl font-black text-bk-red tabular-nums block mt-0.5 truncate">
                  ₹
                  {customerAnalytics.topCustomer
                    ? customerAnalytics.topCustomer.totalSpent.toLocaleString('en-IN')
                    : '0'}
                </span>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
                <Award size={20} />
              </div>
            </div>
            <p className="text-[11px] font-bold text-bk-charcoal/75 mt-2 pt-1.5 border-t border-gray-100 truncate">
              Leader:{' '}
              <span className="text-bk-charcoal font-extrabold">
                {customerAnalytics.topCustomer ? customerAnalytics.topCustomer.name : 'No orders yet'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('dishes')}
            className="text-left bg-white rounded-2xl px-4 py-3.5 border border-rose-200 border-l-4 border-l-bk-red shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold text-rose-600 uppercase tracking-widest">
                  Slow-Moving Dish Alert
                </p>
                <p className="text-base sm:text-lg font-black text-bk-charcoal truncate mt-1">
                  {dishAnalytics.leastOrdered[0]?.name || 'None'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-red-50 text-bk-red border border-red-200 flex items-center justify-center shrink-0">
                <AlertCircle size={20} />
              </div>
            </div>
            <p className="text-[11px] font-bold text-rose-600 mt-2 pt-1.5 border-t border-rose-100 truncate">
              Only {dishAnalytics.leastOrdered[0]?.qtySold || 0} ordered · Click to view dishes
            </p>
          </button>
        </div>

        <div className="bg-white rounded-2xl p-2.5 shadow-sm border border-bk-gold/25 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('customers')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                activeTab === 'customers'
                  ? 'bg-[#181818] text-bk-gold shadow-sm'
                  : 'text-bk-charcoal/70 hover:bg-[#fffaf2] hover:text-bk-charcoal'
              }`}
            >
              <Users size={15} />
              <span>Customer Intelligence ({displayedCustomers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dishes')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                activeTab === 'dishes'
                  ? 'bg-[#181818] text-bk-gold shadow-sm'
                  : 'text-bk-charcoal/70 hover:bg-[#fffaf2] hover:text-bk-charcoal'
              }`}
            >
              <UtensilsCrossed size={15} />
              <span>Dish Performance &amp; Slow-Movers</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('habits')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                activeTab === 'habits'
                  ? 'bg-[#181818] text-bk-gold shadow-sm'
                  : 'text-bk-charcoal/70 hover:bg-[#fffaf2] hover:text-bk-charcoal'
              }`}
            >
              <Clock size={15} />
              <span>Ordering Habits &amp; Peak Times</span>
            </button>
          </div>

          {activeTab === 'customers' && (
            <div className="relative w-full lg:w-72">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search name, phone, favorite dish…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-[#fffaf2] focus:bg-white border border-bk-gold/40 rounded-xl text-xs focus:outline-none focus:border-bk-red text-bk-charcoal font-semibold placeholder-gray-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-bk-red"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {activeTab === 'customers' && (
          <div className="space-y-4 animate-fadeSlideUp">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {(
                [
                  {
                    id: 'all',
                    label: 'All Customers',
                    count: customerAnalytics.totalCustomers,
                    icon: Users,
                  },
                  {
                    id: 'vip',
                    label: 'VIP Champions (5+ orders)',
                    count: customerAnalytics.list.filter((c) => c.tier === 'VIP').length,
                    icon: Award,
                  },
                  {
                    id: 'regular',
                    label: 'Regular Diners (2–4 orders)',
                    count: customerAnalytics.list.filter((c) => c.tier === 'Regular').length,
                    icon: Repeat,
                  },
                  {
                    id: 'new',
                    label: 'New Guests (1 order)',
                    count: customerAnalytics.list.filter((c) => c.tier === 'New').length,
                    icon: Sparkles,
                  },
                  {
                    id: 'dormant',
                    label: 'Inactive / At Risk (>14 days)',
                    count: customerAnalytics.list.filter((c) => c.tier === 'Dormant').length,
                    icon: AlertCircle,
                  },
                ] as const
              ).map((f) => {
                const FilterIcon = f.icon;
                const active = customerFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCustomerFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                        : 'bg-white text-bk-charcoal/70 border border-bk-gold/35 hover:bg-[#fffaf2]'
                    }`}
                  >
                    <FilterIcon size={12.5} />
                    <span>{f.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        active ? 'bg-white/20 text-white' : 'bg-[#fffaf2] text-bk-charcoal/75'
                      }`}
                    >
                      {f.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-bk-gold/30 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#fff8ec] via-[#fdf5e6] to-[#fff8ec] text-bk-charcoal/70 text-[10.5px] uppercase tracking-wider font-extrabold border-b border-bk-gold/30">
                      <th className="py-3.5 px-4">Customer Name &amp; Contact</th>
                      <th className="py-3.5 px-4">Loyalty Tier</th>
                      <th className="py-3.5 px-4 text-center">Orders</th>
                      <th className="py-3.5 px-4 text-right">Lifetime Spend</th>
                      <th className="py-3.5 px-4 text-right">Avg Spend</th>
                      <th className="py-3.5 px-4">Favorite Dish</th>
                      <th className="py-3.5 px-4">Last Visit</th>
                      <th className="py-3.5 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-bk-charcoal font-medium">
                    {displayedCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-14 text-center text-gray-400">
                          <Users size={34} className="mx-auto mb-2 opacity-40" />
                          <p className="font-bold text-sm text-bk-charcoal/60">
                            No matching customer profiles found
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            Try adjusting your search query or timeframe filter.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      displayedCustomers.map((cust, idx) => (
                        <tr
                          key={cust.key}
                          className={`hover:bg-[#fffaf2] transition-colors ${
                            idx % 2 === 0 ? 'bg-white' : 'bg-[#fffdf9]'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-bold">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                                  cust.tier === 'VIP'
                                    ? 'bg-gradient-to-br from-amber-400 to-bk-gold text-black shadow-xs'
                                    : cust.tier === 'Regular'
                                    ? 'bg-purple-100 text-purple-700'
                                    : cust.tier === 'Dormant'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-sky-100 text-sky-700'
                                }`}
                              >
                                {cust.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold text-bk-charcoal truncate">{cust.name}</p>
                                <p className="text-[11px] text-gray-400 flex items-center gap-1">
                                  <Phone size={10} /> {cust.phone}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {cust.tier === 'VIP' && (
                              <span className="bg-amber-50 text-amber-800 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border border-amber-300 inline-flex items-center gap-1">
                                <Award size={11} className="text-bk-gold-dark" /> VIP Champion
                              </span>
                            )}
                            {cust.tier === 'Regular' && (
                              <span className="bg-purple-50 text-purple-700 text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-purple-200 inline-flex items-center gap-1">
                                <Repeat size={11} /> Regular Diner
                              </span>
                            )}
                            {cust.tier === 'New' && (
                              <span className="bg-sky-50 text-sky-700 text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-sky-200 inline-flex items-center gap-1">
                                <Sparkles size={11} /> New Guest
                              </span>
                            )}
                            {cust.tier === 'Dormant' && (
                              <span className="bg-rose-50 text-rose-700 text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-rose-200 inline-flex items-center gap-1">
                                <AlertCircle size={11} /> Inactive (&gt;14d)
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span className="font-black text-xs text-bk-charcoal bg-[#fffaf2] border border-bk-gold/30 px-2.5 py-1 rounded-lg tabular-nums">
                              {cust.totalOrders}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right font-black text-bk-red text-sm whitespace-nowrap tabular-nums">
                            ₹{cust.totalSpent.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3.5 px-4 text-right font-bold text-gray-700 whitespace-nowrap tabular-nums">
                            ₹{cust.avgOrderValue.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3.5 px-4 max-w-[180px]">
                            <span className="inline-flex items-center gap-1.5 text-bk-charcoal font-semibold truncate max-w-full">
                              <UtensilsCrossed size={11.5} className="text-bk-gold-dark shrink-0" />
                              <span className="truncate">{cust.favItem}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-gray-500 text-[11px] whitespace-nowrap">
                            {cust.lastOrderDate
                              ? new Date(cust.lastOrderDate).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                })
                              : 'N/A'}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(cust)}
                              className="px-3 py-1.5 bg-[#181818] hover:bg-bk-red text-white text-[11px] font-extrabold rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-xs active:scale-95 cursor-pointer"
                            >
                              <Eye size={12} /> View Analysis
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'dishes' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fadeSlideUp">
            <div className="bg-white rounded-2xl p-5 border border-bk-gold/25 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-red-50 text-bk-red flex items-center justify-center">
                    <Flame size={17} />
                  </div>
                  <h3 className="font-extrabold text-bk-charcoal text-base">Top Bestselling Dishes</h3>
                </div>
                <span className="text-xs font-bold text-gray-400">By Sales Volume</span>
              </div>

              <div className="space-y-2.5">
                {dishAnalytics.bestsellers.map((item, idx) => {
                  const maxQty = dishAnalytics.bestsellers[0]?.qtySold || 1;
                  const pct = Math.round((item.qtySold / maxQty) * 100);

                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#fffdf9] border border-bk-gold/20 hover:border-bk-gold/50 transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[11px] shrink-0 ${
                              idx === 0
                                ? 'bg-bk-gold text-bk-charcoal'
                                : idx === 1
                                ? 'bg-slate-200 text-slate-800'
                                : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="font-extrabold text-bk-charcoal truncate text-xs sm:text-sm">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-gray-500 bg-[#fffaf2] border border-bk-gold/30 px-1.5 py-0.5 rounded hidden sm:inline">
                            {item.categoryName}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-extrabold text-gray-600 tabular-nums">
                            {item.qtySold} sold
                          </span>
                          <span className="text-xs font-black text-bk-red tabular-nums">
                            ₹{item.totalRevenue.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${pct}%`,
                            background:
                              idx === 0
                                ? 'linear-gradient(90deg, #E4212B, #F4B324)'
                                : '#2A1B1B',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-rose-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <TrendingDown size={17} />
                  </div>
                  <h3 className="font-extrabold text-bk-charcoal text-base">
                    Slow-Moving Dishes
                  </h3>
                </div>
                <span className="text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                  Action Needed
                </span>
              </div>

              <div className="space-y-2.5">
                {dishAnalytics.leastOrdered.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-rose-100 bg-rose-50/35 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-bk-charcoal text-xs sm:text-sm truncate">
                          {item.name}
                        </span>
                        <span className="text-[10px] bg-rose-100 text-rose-700 font-bold px-2 py-0.5 rounded-full shrink-0 inline-flex items-center gap-1">
                          <AlertCircle size={10} />
                          {item.qtySold === 0 ? '0 Sales' : `Only ${item.qtySold} Sold`}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {item.categoryName} · Price ₹{item.price}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <span className="text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                        <Tag size={10.5} /> Suggest Combo
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-bk-gold/25 shadow-sm space-y-4">
              <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2">
                <UtensilsCrossed size={18} className="text-bk-red" /> Category Revenue Breakdown
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {dishAnalytics.categoriesList.map((cat) => {
                  const sharePct =
                    dishAnalytics.totalDishRev > 0
                      ? Math.round((cat.revenue / dishAnalytics.totalDishRev) * 100)
                      : 0;
                  return (
                    <div
                      key={cat.name}
                      className="p-3.5 bg-[#fffaf2] rounded-2xl border border-bk-gold/30 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-bk-charcoal block truncate">
                          {cat.name}
                        </span>
                        <span className="text-base font-black text-bk-red tabular-nums block mt-0.5">
                          ₹{cat.revenue.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-500">
                          {cat.qty} items sold
                        </span>
                      </div>
                      <InsightRing
                        percent={sharePct}
                        color="#E4212B"
                        size={40}
                        strokeWidth={4}
                        label={`${sharePct}%`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'habits' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fadeSlideUp">
            <div className="bg-white rounded-2xl p-5 border border-bk-gold/25 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-bk-gold-dark flex items-center justify-center">
                  <Clock size={17} />
                </div>
                <h3 className="font-extrabold text-bk-charcoal text-base">
                  Peak Order Time Distribution
                </h3>
              </div>

              <div className="space-y-3">
                {habitAnalytics.timeSlots.map((slot) => {
                  const pct =
                    habitAnalytics.totalOrdersCount > 0
                      ? Math.round((slot.count / habitAnalytics.totalOrdersCount) * 100)
                      : 0;

                  return (
                    <div
                      key={slot.label}
                      className="p-3.5 bg-[#fffaf2] rounded-2xl border border-bk-gold/30 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-extrabold text-xs sm:text-sm text-bk-charcoal block truncate">
                          {slot.label}
                        </span>
                        <div className="flex items-center gap-3 mt-1 text-xs">
                          <span className="font-black text-bk-red">{slot.count} Orders</span>
                          <span className="text-gray-400">·</span>
                          <span className="font-bold text-gray-600 tabular-nums">
                            ₹{slot.revenue.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <InsightRing percent={pct} color={slot.color} size={42} strokeWidth={4} />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-bk-gold/25 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CreditCard size={17} />
                </div>
                <h3 className="font-extrabold text-bk-charcoal text-base">
                  Customer Payment Method Preferences
                </h3>
              </div>

              <div className="space-y-3">
                {[
                  { key: 'Cash', label: 'Cash Payment', color: '#10B981', icon: Banknote },
                  { key: 'UPI', label: 'Google Pay / PhonePe (UPI)', color: '#6366F1', icon: Smartphone },
                  { key: SPLIT_PAYMENT_MODE, label: 'Split Payment (Cash + UPI)', color: '#8B5CF6', icon: Wallet },
                  { key: 'Card', label: 'Credit / Debit Card', color: '#0284C7', icon: CreditCard },
                ].map((m) => {
                  const ModeIcon = m.icon;
                  const count = habitAnalytics.paymentModes[m.key] || 0;
                  const pct =
                    habitAnalytics.totalOrdersCount > 0
                      ? Math.round((count / habitAnalytics.totalOrdersCount) * 100)
                      : 0;

                  return (
                    <div
                      key={m.key}
                      className="p-3.5 bg-[#fffaf2] rounded-2xl border border-bk-gold/30 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl bg-white border border-bk-gold/30 flex items-center justify-center shrink-0"
                          style={{ color: m.color }}
                        >
                          <ModeIcon size={17} />
                        </div>
                        <div className="min-w-0">
                          <span className="font-extrabold text-xs sm:text-sm text-bk-charcoal block truncate">
                            {m.label}
                          </span>
                          <span className="text-[11px] font-bold text-gray-500">
                            {count} transaction{count !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                      <InsightRing percent={pct} color={m.color} size={42} strokeWidth={4} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {selectedCustomer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedCustomer(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-[9999] flex justify-end animate-fadeIn cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md md:max-w-lg bg-white h-full flex flex-col shadow-2xl overflow-y-auto cursor-default animate-slideLeft"
            >
              <div className="bg-[#181818] text-white p-4 sm:p-5 border-b border-[#262626] flex items-center justify-between shrink-0 sticky top-0 z-10 shadow-md">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-bk-gold text-black font-black flex items-center justify-center text-base shadow shrink-0">
                    {selectedCustomer.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black text-white truncate">
                      {selectedCustomer.name}
                    </h2>
                    <p className="text-xs text-bk-gold flex items-center gap-1 font-semibold">
                      <Phone size={11} /> {selectedCustomer.phone}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="p-2 rounded-xl bg-[#262626] text-gray-300 hover:text-white hover:bg-bk-red transition active:scale-95 shrink-0"
                  title="Close Analysis"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-5 flex-1 overflow-y-auto bg-[#fffaf2]">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/25 shadow-2xs">
                    <span className="text-[10px] uppercase font-extrabold text-gray-400">
                      Total Spent (CLV)
                    </span>
                    <p className="text-xl font-black text-bk-red mt-1 tabular-nums">
                      ₹{selectedCustomer.totalSpent.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/25 shadow-2xs">
                    <span className="text-[10px] uppercase font-extrabold text-gray-400">
                      Total Visits
                    </span>
                    <p className="text-xl font-black text-bk-charcoal mt-1 tabular-nums">
                      {selectedCustomer.totalOrders} Order(s)
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/25 shadow-2xs">
                    <span className="text-[10px] uppercase font-extrabold text-gray-400">
                      Avg Spend / Bill
                    </span>
                    <p className="text-base font-extrabold text-gray-800 mt-1 tabular-nums">
                      ₹{selectedCustomer.avgOrderValue}
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/25 shadow-2xs">
                    <span className="text-[10px] uppercase font-extrabold text-gray-400">
                      Loyalty Status
                    </span>
                    <p className="text-xs font-black text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full w-fit mt-1 border border-amber-300">
                      {selectedCustomer.tier}
                    </p>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-bk-gold/25 shadow-2xs space-y-2.5">
                  <h4 className="font-extrabold text-xs text-bk-charcoal uppercase tracking-wider flex items-center gap-1.5">
                    <UtensilsCrossed size={14} className="text-bk-gold-dark" /> Most Ordered Dishes
                  </h4>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {Object.entries(selectedCustomer.itemCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([itemName, count]) => (
                        <div
                          key={itemName}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-gray-100 last:border-none"
                        >
                          <span className="font-bold text-gray-800 truncate max-w-[210px]">
                            {itemName}
                          </span>
                          <span className="font-black text-bk-red bg-red-50 px-2 py-0.5 rounded-md text-[11px] shrink-0">
                            {count} times
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="font-extrabold text-xs text-bk-charcoal uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar size={14} className="text-bk-gold-dark" /> Order History Timeline (
                    {selectedCustomer.ordersList.length})
                  </h4>

                  <div className="space-y-2.5">
                    {selectedCustomer.ordersList.map((ord) => (
                      <div
                        key={ord.invoiceNo}
                        className="bg-white p-3.5 rounded-2xl border border-bk-gold/25 shadow-2xs space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-bk-red">Invoice {formatDisplayInvoiceNo(ord.invoiceNo)}</span>
                          <span className="text-gray-400 font-medium text-[11px]">
                            {new Date(ord.date).toLocaleString('en-IN', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>

                        <div className="text-xs text-gray-600 space-y-1 bg-[#fffaf2] p-2.5 rounded-xl">
                          {(ord.items || []).map((it, i) => (
                            <div key={i} className="flex justify-between items-center text-[11px]">
                              <span className="font-semibold text-bk-charcoal">
                                {it.qty}x {it.name}
                              </span>
                              <span className="font-bold text-gray-700 tabular-nums">
                                ₹{it.unitPrice * it.qty}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="pt-1 flex items-center justify-between text-xs">
                          <span className="text-[10.5px] text-gray-600 font-extrabold bg-gray-100 px-2 py-0.5 rounded-md">
                            {isSplitPaymentOrder(ord)
                              ? (() => {
                                  const { cash, upi } = getOrderPaymentAmounts(ord);
                                  return `${ord.paymentMode} (Cash ₹${formatShortAmount(cash)} · UPI ₹${formatShortAmount(upi)})`;
                                })()
                              : `Paid via ${ord.paymentMode}`}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-bk-charcoal tabular-nums">
                              ₹{ord.total}
                            </span>
                            <button
                              type="button"
                              onClick={() => onViewOrder(ord)}
                              className="p-1.5 bg-gray-100 hover:bg-bk-red hover:text-white rounded-lg text-gray-500 transition active:scale-95"
                              title="View Invoice details"
                            >
                              <Eye size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

