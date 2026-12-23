import { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Wallet,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getOrderPaymentAmounts, formatShortAmount } from '../utils/paymentUtils';
import type { Order } from '../types/billing';

interface KpiCardProps {
  icon: LucideIcon;
  title: string;
  value: string;
  trendText: string;
  isPositive?: boolean;
  accentColor: string;
  tintBg: string;
  barHeights: number[];
  delay: string;
  tooltip?: string;
}

function KpiCard({
  icon: Icon,
  title,
  value,
  trendText,
  isPositive = true,
  accentColor,
  tintBg,
  barHeights,
  delay,
  tooltip,
}: KpiCardProps) {
  return (
    <div
      title={tooltip}
      className="relative bg-white rounded-2xl px-4 py-3.5 border border-bk-gold/25 shadow-sm overflow-hidden animate-fadeSlideUp hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 flex items-center justify-between gap-2"
      style={{
        animationDelay: delay,
        backgroundImage: `linear-gradient(135deg, #ffffff 45%, ${tintBg} 100%)`,
        borderBottom: `2px solid ${accentColor}30`,
      }}
    >
      <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
        <div
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white shadow-sm shrink-0"
          style={{ background: accentColor }}
        >
          <Icon size={19} strokeWidth={2.2} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-gray-500 truncate">{title}</p>
          <p className="text-lg sm:text-[21px] font-black text-bk-charcoal leading-tight tracking-tight truncate tabular-nums">
            {value}
          </p>
          <p
            className={`text-[10.5px] font-extrabold mt-0.5 flex items-center gap-0.5 truncate ${
              isPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {isPositive ? (
              <TrendingUp size={10.5} className="shrink-0" />
            ) : (
              <TrendingDown size={10.5} className="shrink-0" />
            )}
            <span className="truncate">{trendText}</span>
          </p>
        </div>
      </div>

      {/* Decorative rising mini bars */}
      <div
        aria-hidden="true"
        className="relative z-0 flex items-end gap-1 h-11 opacity-20 shrink-0 pointer-events-none"
      >
        {barHeights.map((h, i) => (
          <span
            key={i}
            className="w-1.5 rounded-t-sm"
            style={{ height: `${h}%`, backgroundColor: accentColor }}
          />
        ))}
      </div>
    </div>
  );
}

export default function StatsCards({
  ordersProp,
  timeFilter = 'Today',
}: {
  ordersProp?: Order[];
  timeFilter?: string;
}) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yesterdayStr = yest.toDateString();

    const totalRevenue = ordersToUse.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const todayRevenue = allOrders
      .filter((o) => new Date(o.date).toDateString() === todayStr)
      .reduce((s, o) => s + (Number(o.total) || 0), 0);
    const yesterdayRevenue = allOrders
      .filter((o) => new Date(o.date).toDateString() === yesterdayStr)
      .reduce((s, o) => s + (Number(o.total) || 0), 0);
    const yesterdayOrdersCount = allOrders.filter(
      (o) => new Date(o.date).toDateString() === yesterdayStr
    ).length;

    const totalOrders = ordersToUse.length;
    const avg = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    let totalItems = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let maxBill = 0;

    ordersToUse.forEach((o) => {
      const { cash, upi } = getOrderPaymentAmounts(o);
      cashTotal += cash;
      upiTotal += upi;
      (o.items || []).forEach((it) => {
        totalItems += Number(it.qty) || 0;
      });
      const ordTotal = Number(o.total) || 0;
      if (ordTotal > maxBill) maxBill = ordTotal;
    });

    const cashUpiTotal = cashTotal + upiTotal;
    const cashUpiShare =
      totalRevenue > 0 ? Math.min(100, Math.round((cashUpiTotal / totalRevenue) * 100)) : 0;

    const revDeltaPct =
      timeFilter === 'Today' && yesterdayRevenue > 0
        ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 1000) / 10
        : null;

    const ordersDeltaPct =
      timeFilter === 'Today' && yesterdayOrdersCount > 0
        ? Math.round(((totalOrders - yesterdayOrdersCount) / yesterdayOrdersCount) * 100)
        : null;

    return {
      totalRevenue,
      yesterdayRevenue,
      revDeltaPct,
      cashUpiTotal,
      cashTotal,
      upiTotal,
      cashUpiShare,
      totalOrders,
      ordersDeltaPct,
      totalItems,
      avg,
      maxBill,
    };
  }, [ordersToUse, allOrders, timeFilter]);

  const fmtFull = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      <KpiCard
        icon={TrendingUp}
        title={timeFilter === 'All Time' ? 'Total Revenue' : `${timeFilter} Revenue`}
        value={fmtFull(stats.totalRevenue)}
        trendText={
          stats.revDeltaPct !== null
            ? `${Math.abs(stats.revDeltaPct)}% vs yesterday`
            : `${stats.totalOrders} order${stats.totalOrders !== 1 ? 's' : ''} in view`
        }
        isPositive={stats.revDeltaPct === null || stats.revDeltaPct >= 0}
        accentColor="#DC0914"
        tintBg="#FFF1F2"
        barHeights={[32, 52, 42, 74, 96]}
        delay="0ms"
      />

      <KpiCard
        icon={Wallet}
        title="Cash & UPI Received"
        value={`₹${formatShortAmount(stats.cashUpiTotal)}`}
        trendText={`${stats.cashUpiShare}% of total`}
        tooltip={`Cash: ₹${formatShortAmount(stats.cashTotal)} · UPI: ₹${formatShortAmount(stats.upiTotal)}`}
        isPositive
        accentColor="#059669"
        tintBg="#ECFDF5"
        barHeights={[28, 46, 62, 78, 94]}
        delay="50ms"
      />

      <KpiCard
        icon={ShoppingBag}
        title="Total Orders"
        value={`${stats.totalOrders.toLocaleString()} Orders`}
        trendText={
          stats.ordersDeltaPct !== null
            ? `${Math.abs(stats.ordersDeltaPct)}% vs yesterday`
            : `${stats.totalItems} items billed`
        }
        isPositive={stats.ordersDeltaPct === null || stats.ordersDeltaPct >= 0}
        accentColor="#F59E0B"
        tintBg="#FFFBEB"
        barHeights={[40, 56, 48, 80, 92]}
        delay="100ms"
      />

      <KpiCard
        icon={Trophy}
        title="Average Order Value"
        value={fmtFull(stats.avg)}
        trendText={
          stats.maxBill > 0 ? `Peak bill ₹${formatShortAmount(stats.maxBill)}` : 'No bills yet'
        }
        isPositive
        accentColor="#7C3AED"
        tintBg="#F5F3FF"
        barHeights={[36, 60, 52, 82, 95]}
        delay="150ms"
      />
    </div>
  );
}
