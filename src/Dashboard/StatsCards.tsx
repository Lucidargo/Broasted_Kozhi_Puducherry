import { useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  IndianRupee,
  BarChart2,
  Wallet,
  Banknote,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getOrderPaymentAmounts, formatShortAmount } from '../utils/paymentUtils';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';
import type { Order } from '../types/billing';

interface GaugeSegment {
  pct: number;
  color: string;
}

interface CircularGaugeProps {
  size?: number;
  strokeWidth?: number;
  percent?: number;
  color?: string;
  trackColor?: string;
  centerLabel?: string;
  subColor?: string;
  segments?: GaugeSegment[];
  animKey?: string;
}

function CircularGauge({
  size = 46,
  strokeWidth = 4.5,
  percent = 0,
  color = '#E4212B',
  trackColor = '#f3ede4',
  centerLabel,
  subColor,
  segments,
  animKey,
}: CircularGaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  let cumulativePct = 0;

  return (
    <div
      key={animKey}
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />

        {segments && segments.length > 0 ? (
          segments.map((seg, i) => {
            const pct = Math.max(0, Math.min(100, seg.pct || 0));
            if (pct <= 0) return null;
            const segLength = (pct / 100) * circumference;
            const startRotation = (cumulativePct / 100) * 360;
            cumulativePct += pct;
            const segOffset = circumference - segLength;

            return (
              <circle
                key={`${seg.color}-${i}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={segOffset}
                className="animate-circle-ring"
                style={
                  {
                    '--ring-circ': circumference,
                    '--ring-offset': segOffset,
                    transformOrigin: '50% 50%',
                    transform: `rotate(${startRotation}deg)`,
                    animationDelay: `${i * 100}ms`,
                  } as CSSProperties
                }
              />
            );
          })
        ) : (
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
        )}
      </svg>

      {centerLabel !== undefined && (
        <span
          className="absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums leading-none"
          style={{ color: subColor || color }}
        >
          {centerLabel}
        </span>
      )}
    </div>
  );
}

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value?: string;
  sub?: string;
  badge?: ReactNode;
  rightContent?: ReactNode;
  accent: string;
  delay: string;
  children?: ReactNode;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  badge,
  rightContent,
  accent,
  delay,
  children,
}: StatCardProps) {
  return (
    <div
      className="relative bg-white rounded-2xl px-4 py-3.5 shadow-sm border border-bk-gold/20 border-l-4 overflow-hidden animate-fadeSlideUp hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 group flex flex-col justify-between h-full"
      style={{ borderLeftColor: accent, animationDelay: delay }}
    >
      <div
        className="absolute -right-5 -top-5 w-20 h-20 rounded-full opacity-10 group-hover:scale-110 transition-transform duration-500 pointer-events-none"
        style={{ background: accent }}
      />

      <div className="relative z-10 flex-1 flex flex-col justify-between gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[10.5px] font-bold uppercase tracking-widest text-gray-400">
                {label}
              </p>
              {badge}
            </div>
          </div>
          <div
            className="w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
            style={{ background: `${accent}18` }}
          >
            <Icon size={17} style={{ color: accent }} />
          </div>
        </div>

        {(value !== undefined || rightContent) && (
          <div className="flex items-center justify-between gap-2">
            {value !== undefined && (
              <p className="text-xl sm:text-2xl font-black text-bk-charcoal leading-tight tracking-tight truncate">
                {value}
              </p>
            )}
            {rightContent}
          </div>
        )}

        {children && <div>{children}</div>}
      </div>

      {sub && (
        <p className="relative z-10 text-[11.5px] text-gray-500 font-medium mt-2 pt-1.5 border-t border-gray-100/90 truncate">
          {sub}
        </p>
      )}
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

    const totalOrders = ordersToUse.length;
    const avg = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    let totalItems = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let cardTotal = 0;
    let maxOrder: Order | null = null;

    ordersToUse.forEach((o) => {
      const { cash, upi, card } = getOrderPaymentAmounts(o);
      cashTotal += cash;
      upiTotal += upi;
      cardTotal += card;
      (o.items || []).forEach((it) => {
        totalItems += Number(it.qty) || 0;
      });
      if (!maxOrder || (Number(o.total) || 0) > (Number(maxOrder.total) || 0)) {
        maxOrder = o;
      }
    });

    const avgItems = totalOrders > 0 ? (totalItems / totalOrders).toFixed(1) : '0';
    const vsYesterdayPct =
      yesterdayRevenue > 0
        ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
        : null;

    return {
      totalRevenue,
      todayRevenue,
      yesterdayRevenue,
      vsYesterdayPct,
      totalOrders,
      totalItems,
      avgItems,
      avg,
      cashTotal,
      upiTotal,
      cardTotal,
      maxOrder: maxOrder as Order | null,
    };
  }, [ordersToUse, allOrders]);

  const fmt = (n: number) =>
    `₹${Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const rawCollection = stats.cashTotal + stats.upiTotal + stats.cardTotal;
  const collectionSum = rawCollection || 1;
  const cashPct = rawCollection > 0 ? Math.round((stats.cashTotal / collectionSum) * 100) : 0;
  const upiPct = rawCollection > 0 ? Math.round((stats.upiTotal / collectionSum) * 100) : 0;
  const cardPct = rawCollection > 0 ? Math.max(0, 100 - cashPct - upiPct) : 0;

  const basketRingPct =
    stats.totalOrders > 0
      ? Math.min(100, Math.max(18, Math.round(Number(stats.avgItems) * 18)))
      : 0;

  const avgVsPeakPct =
    stats.maxOrder && Number(stats.maxOrder.total) > 0
      ? Math.min(100, Math.round((stats.avg / Number(stats.maxOrder.total)) * 100))
      : 0;

  const revenueBadge =
    timeFilter === 'Today' && stats.vsYesterdayPct !== null ? (
      <span
        className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
          stats.vsYesterdayPct >= 0
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            : 'bg-rose-50 text-rose-700 border border-rose-200'
        }`}
      >
        {stats.vsYesterdayPct >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
        {stats.vsYesterdayPct >= 0 ? '+' : ''}
        {stats.vsYesterdayPct}% vs yest
      </span>
    ) : null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        icon={IndianRupee}
        label={timeFilter === 'All Time' ? 'Total Revenue' : `${timeFilter} Revenue`}
        value={fmt(stats.totalRevenue)}
        badge={revenueBadge}
        sub={
          timeFilter === 'Today'
            ? stats.yesterdayRevenue > 0
              ? `Yesterday: ${fmt(stats.yesterdayRevenue)}`
              : `${stats.totalOrders} order${stats.totalOrders !== 1 ? 's' : ''} today`
            : `Today so far: ${fmt(stats.todayRevenue)}`
        }
        accent="#E4212B"
        delay="0ms"
      />

      <StatCard
        icon={Wallet}
        label="Cash & UPI Drawer"
        accent="#10B981"
        delay="60ms"
        sub={
          stats.cardTotal > 0
            ? `Card: ₹${formatShortAmount(stats.cardTotal)} (${cardPct}%)`
            : 'Includes split Cash + UPI bills'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                <Banknote size={10.5} /> Cash
              </span>
              <p className="text-base sm:text-lg font-black text-bk-charcoal leading-tight">
                ₹{formatShortAmount(stats.cashTotal)}
              </p>
            </div>
            <span className="text-gray-300 font-light">/</span>
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700">
                <Smartphone size={10.5} /> UPI
              </span>
              <p className="text-base sm:text-lg font-black text-bk-charcoal leading-tight">
                ₹{formatShortAmount(stats.upiTotal)}
              </p>
            </div>
          </div>

          <CircularGauge
            animKey={`split-${timeFilter}-${cashPct}-${upiPct}-${cardPct}`}
            size={38}
            strokeWidth={4}
            centerLabel={`${rawCollection > 0 ? cashPct : 0}%`}
            subColor="#059669"
            segments={[
              { pct: cashPct, color: '#10B981' },
              { pct: upiPct, color: '#6366F1' },
              { pct: cardPct, color: '#8B5CF6' },
            ]}
          />
        </div>
      </StatCard>

      <StatCard
        icon={ShoppingBag}
        label="Orders & Volume"
        value={`${stats.totalOrders.toLocaleString()} Orders`}
        badge={
          <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            ~{stats.avgItems}/bill
          </span>
        }
        rightContent={
          <CircularGauge
            animKey={`vol-${timeFilter}-${stats.totalItems}-${stats.totalOrders}`}
            size={38}
            strokeWidth={4}
            percent={basketRingPct}
            color="#F4B324"
            subColor="#2A1B1B"
            centerLabel={`${stats.avgItems}`}
          />
        }
        sub={`${stats.totalItems.toLocaleString()} items across ${stats.totalOrders} bills`}
        accent="#2A1B1B"
        delay="120ms"
      />

      <StatCard
        icon={BarChart2}
        label="Avg Order Value"
        value={fmt(stats.avg)}
        badge={
          stats.maxOrder ? (
            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
              Peak ₹{formatShortAmount(stats.maxOrder.total)}
            </span>
          ) : null
        }
        rightContent={
          <CircularGauge
            animKey={`avg-${timeFilter}-${avgVsPeakPct}-${Math.round(stats.avg)}`}
            size={38}
            strokeWidth={4}
            percent={avgVsPeakPct}
            color="#7C3AED"
            centerLabel={`${avgVsPeakPct}%`}
          />
        }
        sub={
          stats.maxOrder
            ? `Highest bill: ${formatDisplayInvoiceNo(stats.maxOrder.invoiceNo)} (₹${formatShortAmount(stats.maxOrder.total)})`
            : 'Per transaction in period'
        }
        accent="#7C3AED"
        delay="160ms"
      />
    </div>
  );
}

