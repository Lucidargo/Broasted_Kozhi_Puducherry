import { useMemo, useState } from 'react';
import {
  TrendingUp,
  BarChart3,
  Flame,
  IndianRupee,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getOrderPaymentAmounts, formatShortAmount } from '../utils/paymentUtils';

function formatHourRange(hourStart) {
  const fmt = (h) => {
    const normalized = ((h % 24) + 24) % 24;
    const hr12 = normalized % 12 === 0 ? 12 : normalized % 12;
    const ampm = normalized >= 12 ? 'PM' : 'AM';
    return `${hr12}:00 ${ampm}`;
  };
  return `${fmt(hourStart)} – ${fmt(hourStart + 2)}`;
}

function formatHourShort(h) {
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${hr12}${ampm}`;
}

function toDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyBucket(base) {
  return {
    ...base,
    revenue: 0,
    orders: 0,
    cash: 0,
    upi: 0,
    card: 0,
  };
}

function addOrderToBucket(bucket, order) {
  if (!bucket) return;
  const { cash, upi, card } = getOrderPaymentAmounts(order);
  bucket.revenue += Number(order.total) || 0;
  bucket.orders += 1;
  bucket.cash += cash;
  bucket.upi += upi;
  bucket.card += card;
}

/**
 * Monotone cubic interpolation (Fritsch-Carlson) so smooth area curves
 * never overshoot below the zero baseline or above true peaks.
 */
function buildMonotonePath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    const [p0, p1] = points;
    const cx = (p0.x + p1.x) / 2;
    return `M ${p0.x} ${p0.y} C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }

  const n = points.length;
  const dx = new Array(n - 1);
  const dy = new Array(n - 1);
  const slopes = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1].x - points[i].x || 1;
    dy[i] = points[i + 1].y - points[i].y;
    slopes[i] = dy[i] / dx[i];
  }

  const tangents = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const m0 = slopes[i - 1];
      const m1 = slopes[i];
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / m0 + w2 / m1);
    }
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const h = dx[i] / 3;
    const cp1x = p0.x + h;
    const cp1y = p0.y + tangents[i] * h;
    const cp2x = p1.x - h;
    const cp2y = p1.y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export default function RevenueChart({
  ordersProp,
  timeFilter = 'Today',
  startDate,
  endDate,
}) {
  const { orders: allOrders } = useBilling();
  const ordersToUse = ordersProp !== undefined ? ordersProp : allOrders;

  const [chartType, setChartType] = useState('area'); // 'area' | 'bar'
  const [metric, setMetric] = useState('revenue'); // 'revenue' | 'orders'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const { buckets, subtitle } = useMemo(() => {
    const now = new Date();

    // 1. Hourly distribution for Today or Yesterday (covers full 0-24h without dropping late-night/early orders)
    if (timeFilter === 'Today' || timeFilter === 'Yesterday') {
      const minOrderHour = ordersToUse.reduce((min, o) => {
        const h = new Date(o.date).getHours();
        return h < min ? h : min;
      }, 8);
      const startHour = Math.min(8, Math.floor(minOrderHour / 2) * 2);
      const slots = [];
      for (let h = startHour; h <= 22; h += 2) {
        slots.push(
          createEmptyBucket({
            key: `hour-${h}`,
            label: formatHourShort(h),
            fullLabel: formatHourRange(h),
            hourStart: h,
            hourEnd: h + 2,
            isCurrent:
              timeFilter === 'Today' &&
              now.getHours() >= h &&
              now.getHours() < h + 2,
          })
        );
      }
      ordersToUse.forEach((o) => {
        const hr = new Date(o.date).getHours();
        const slot = slots.find((s) => hr >= s.hourStart && hr < s.hourEnd);
        addOrderToBucket(slot, o);
      });
      return {
        buckets: slots,
        subtitle:
          timeFilter === 'Today'
            ? 'Full-day 2-hour distribution (includes late evening)'
            : "Yesterday's 2-hour sales distribution",
      };
    }

    // 2. Date-based bucketing for Week, Month, Custom, and All Time
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let rangeStart = new Date(todayEnd);
    let rangeEnd = new Date(todayEnd);

    if (timeFilter === 'Week') {
      rangeStart.setDate(rangeStart.getDate() - 7);
    } else if (timeFilter === 'Month') {
      rangeStart.setDate(rangeStart.getDate() - 30);
    } else if (timeFilter === 'Custom') {
      rangeStart = startDate ? new Date(startDate) : new Date(todayEnd);
      rangeEnd = endDate ? new Date(endDate) : new Date(todayEnd);
      if (rangeStart > rangeEnd) {
        const tmp = rangeStart;
        rangeStart = rangeEnd;
        rangeEnd = tmp;
      }
    } else {
      // All Time: span from earliest order to latest order (or last 7 days if empty)
      if (ordersToUse.length === 0) {
        rangeStart.setDate(rangeStart.getDate() - 6);
      } else {
        const timestamps = ordersToUse.map((o) => new Date(o.date).getTime());
        rangeStart = new Date(Math.min(...timestamps));
        rangeEnd = new Date(Math.max(...timestamps, todayEnd.getTime()));
      }
    }

    rangeStart.setHours(0, 0, 0, 0);
    rangeEnd.setHours(0, 0, 0, 0);

    const daySpan = Math.max(
      1,
      Math.round((rangeEnd.getTime() - rangeStart.getTime()) / 86400000) + 1
    );

    // Use monthly buckets for long ranges (> 60 days)
    if (daySpan > 60) {
      const monthMap = new Map();
      const cursor = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), 1);
      const endMonth = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), 1);
      while (cursor <= endMonth) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
        const label = cursor.toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        });
        const fullLabel = cursor.toLocaleDateString('en-IN', {
          month: 'long',
          year: 'numeric',
        });
        monthMap.set(
          key,
          createEmptyBucket({
            key,
            label,
            fullLabel,
            isCurrent:
              cursor.getMonth() === now.getMonth() &&
              cursor.getFullYear() === now.getFullYear(),
          })
        );
        cursor.setMonth(cursor.getMonth() + 1);
      }

      ordersToUse.forEach((o) => {
        const d = new Date(o.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        addOrderToBucket(monthMap.get(key), o);
      });

      return {
        buckets: Array.from(monthMap.values()),
        subtitle: 'Monthly sales trajectory across selected period',
      };
    }

    // Daily buckets
    const dayMap = new Map();
    const cursor = new Date(rangeStart);
    const todayKey = toDayKey(now);
    while (cursor <= rangeEnd) {
      const key = toDayKey(cursor);
      const label =
        daySpan <= 10
          ? cursor.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
          : cursor.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const fullLabel = cursor.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      dayMap.set(
        key,
        createEmptyBucket({
          key,
          label,
          fullLabel,
          isCurrent: key === todayKey,
        })
      );
      cursor.setDate(cursor.getDate() + 1);
    }

    ordersToUse.forEach((o) => {
      const d = new Date(o.date);
      const key = toDayKey(d);
      addOrderToBucket(dayMap.get(key), o);
    });

    return {
      buckets: Array.from(dayMap.values()),
      subtitle:
        timeFilter === 'Week'
          ? 'Daily sales performance over the last 7 days'
          : timeFilter === 'Month'
          ? 'Daily sales performance over the last 30 days'
          : 'Daily revenue breakdown for selected range',
    };
  }, [ordersToUse, timeFilter, startDate, endDate]);

  const values = buckets.map((b) => (metric === 'revenue' ? b.revenue : b.orders));
  const totalRevenue = buckets.reduce((s, b) => s + b.revenue, 0);
  const totalOrdersCount = buckets.reduce((s, b) => s + b.orders, 0);
  const maxVal = Math.max(...values, 1);

  const peakBucket = useMemo(() => {
    let best = null;
    buckets.forEach((b, i) => {
      const v = metric === 'revenue' ? b.revenue : b.orders;
      const bestV = best ? (metric === 'revenue' ? best.revenue : best.orders) : -1;
      if (v > bestV) best = { ...b, idx: i };
    });
    return best && (metric === 'revenue' ? best.revenue > 0 : best.orders > 0) ? best : null;
  }, [buckets, metric]);

  // SVG Layout Constants
  const W = 760;
  const H = 230;
  const PAD_L = 56;
  const PAD_R = 22;
  const PAD_T = 26;
  const PAD_B = 42;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const baselineY = PAD_T + chartH;

  const count = Math.max(buckets.length, 1);
  const colStep = chartW / count;
  const barW = Math.min(44, Math.max(10, colStep * 0.56));

  const points = buckets.map((b, i) => {
    const val = metric === 'revenue' ? b.revenue : b.orders;
    const x =
      count === 1
        ? PAD_L + chartW / 2
        : chartType === 'area'
        ? PAD_L + (i / (count - 1)) * chartW
        : PAD_L + i * colStep + colStep / 2;
    const ratio = val / maxVal;
    const y = baselineY - ratio * chartH;
    return { x, y, val, bucket: b, idx: i };
  });

  const linePath = buildMonotonePath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baselineY} L ${points[0].x.toFixed(2)} ${baselineY} Z`
      : '';

  const yTicks = useMemo(() => {
    if (metric === 'orders' && maxVal <= 4) {
      const steps = [];
      for (let v = 0; v <= maxVal; v++) {
        steps.push({
          y: PAD_T + chartH * (1 - v / maxVal),
          label: String(v),
        });
      }
      return steps;
    }

    const seen = new Set();
    return [0, 0.25, 0.5, 0.75, 1]
      .map((t) => {
        const raw = maxVal * t;
        const label =
          metric === 'revenue'
            ? t === 0
              ? '₹0'
              : `₹${Math.round(raw).toLocaleString('en-IN')}`
            : String(Math.round(raw));
        return { y: PAD_T + chartH * (1 - t), label };
      })
      .filter((item) => {
        if (metric === 'orders' && seen.has(item.label)) return false;
        seen.add(item.label);
        return true;
      });
  }, [metric, maxVal, PAD_T, chartH]);

  // Thin X-axis labels cleanly when there are many days (e.g. 30-day Month view)
  const labelStride = count > 16 ? Math.ceil(count / 8) : count > 10 ? 2 : 1;
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const animKey = `${chartType}-${metric}-${timeFilter}-${count}-${Math.round(totalRevenue)}`;

  return (
    <div
      className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-bk-gold/25 hover:shadow-md transition-all duration-300 animate-fadeSlideUp relative overflow-hidden"
      style={{ animationDelay: '180ms' }}
    >
      {/* Top Warm Gradient Accent Line */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red opacity-85" />

      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-sm shrink-0">
            {chartType === 'area' ? <TrendingUp size={20} /> : <BarChart3 size={20} />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-bk-charcoal text-base sm:text-lg tracking-tight">
                Revenue Trajectory
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                <Sparkles size={10} /> Live Sync
              </span>
            </div>
            <p className="text-xs text-gray-500 font-medium mt-0.5">{subtitle}</p>
          </div>
        </div>

        {/* Right Insights & Mode Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Peak Insight Pill */}
          {peakBucket && (
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-amber-50 text-amber-900 border border-bk-gold/50 px-3 py-1.5 rounded-xl">
              <Flame size={13} className="text-bk-red shrink-0" />
              <span>
                Peak {peakBucket.label}:{' '}
                {metric === 'revenue'
                  ? `₹${formatShortAmount(peakBucket.revenue)}`
                  : `${peakBucket.orders} order${peakBucket.orders !== 1 ? 's' : ''}`}
              </span>
            </div>
          )}

          {/* Period Total Pill */}
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-bk-red/10 text-bk-red border border-bk-red/20 px-3 py-1.5 rounded-xl">
            <span>
              {metric === 'revenue'
                ? `₹${totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} total`
                : `${totalOrdersCount} order${totalOrdersCount !== 1 ? 's' : ''} total`}
            </span>
          </div>

          {/* Metric Switcher: Revenue vs Orders */}
          <div className="flex items-center bg-bk-cream p-1 rounded-xl border border-bk-gold/30">
            <button
              type="button"
              onClick={() => setMetric('revenue')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition-all active:scale-95 ${
                metric === 'revenue'
                  ? 'bg-bk-charcoal text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <IndianRupee size={11} />
              <span>Revenue</span>
            </button>
            <button
              type="button"
              onClick={() => setMetric('orders')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition-all active:scale-95 ${
                metric === 'orders'
                  ? 'bg-bk-charcoal text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <ShoppingBag size={11} />
              <span>Orders</span>
            </button>
          </div>

          {/* Chart Style Switcher: Area Curve vs Gradient Bars */}
          <div className="flex items-center bg-bk-cream p-1 rounded-xl border border-bk-gold/30">
            <button
              type="button"
              onClick={() => setChartType('area')}
              title="Smooth Area Wave Chart"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition-all active:scale-95 ${
                chartType === 'area'
                  ? 'bg-bk-red text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <TrendingUp size={12} />
              <span>Wave</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('bar')}
              title="Animated Gradient Bars"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition-all active:scale-95 ${
                chartType === 'bar'
                  ? 'bg-bk-red text-white shadow-xs'
                  : 'text-bk-charcoal/65 hover:text-bk-charcoal'
              }`}
            >
              <BarChart3 size={12} />
              <span>Bars</span>
            </button>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div
        className="relative w-full overflow-x-auto select-none"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <div className="relative" style={{ minWidth: 340 }}>
          {/* Floating Interactive Hover Tooltip */}
          {activePoint && (
            <div
              className="pointer-events-none absolute z-30 top-1 bg-[#2A1B1B]/95 backdrop-blur-md text-white rounded-2xl px-3.5 py-2.5 shadow-xl border border-bk-gold/40 text-xs transition-all duration-150"
              style={{
                left: `${Math.min(82, Math.max(18, (activePoint.x / W) * 100))}%`,
                transform: 'translateX(-50%)',
                minWidth: 185,
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1 mb-1">
                <span className="font-extrabold text-bk-gold text-[11px]">
                  {activePoint.bucket.fullLabel}
                </span>
                <span className="text-[10px] font-bold bg-white/10 px-1.5 py-0.5 rounded-md">
                  {activePoint.bucket.orders} bill{activePoint.bucket.orders !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] text-gray-300">Revenue</span>
                <span className="text-sm font-black text-white">
                  ₹{activePoint.bucket.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              {activePoint.bucket.revenue > 0 && (
                <div className="flex items-center gap-2 mt-1 pt-1 border-t border-white/10 text-[10px] text-gray-300">
                  {activePoint.bucket.cash > 0 && (
                    <span className="text-emerald-300 font-bold">
                      Cash ₹{formatShortAmount(activePoint.bucket.cash)}
                    </span>
                  )}
                  {activePoint.bucket.upi > 0 && (
                    <span className="text-sky-300 font-bold">
                      UPI ₹{formatShortAmount(activePoint.bucket.upi)}
                    </span>
                  )}
                  {activePoint.bucket.card > 0 && (
                    <span className="text-purple-300 font-bold">
                      Card ₹{formatShortAmount(activePoint.bucket.card)}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ maxHeight: 250 }}>
            <defs>
              {/* Area Fill Gradient */}
              <linearGradient id="bkAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E4212B" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#FFC72C" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#FFF8EE" stopOpacity="0.0" />
              </linearGradient>

              {/* Stroke Line Gradient */}
              <linearGradient id="bkLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#E8A800" />
                <stop offset="50%" stopColor="#E4212B" />
                <stop offset="100%" stopColor="#B8151E" />
              </linearGradient>

              {/* Peak/Active Bar Gradient */}
              <linearGradient id="bkBarPeakGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E4212B" />
                <stop offset="100%" stopColor="#9E1119" />
              </linearGradient>

              {/* Normal Bar Gradient */}
              <linearGradient id="bkBarWarmGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFC72C" />
                <stop offset="100%" stopColor="#E89A00" />
              </linearGradient>

              {/* Soft Glow Filter */}
              <filter id="bkGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Y-Axis Gridlines */}
            {yTicks.map((t) => (
              <g key={t.y}>
                <line
                  x1={PAD_L}
                  y1={t.y}
                  x2={W - PAD_R}
                  y2={t.y}
                  stroke="#f1e7dc"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <text
                  x={PAD_L - 8}
                  y={t.y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fontWeight={600}
                  fill="#9ca3af"
                >
                  {t.label}
                </text>
              </g>
            ))}

            {/* Baseline */}
            <line
              x1={PAD_L}
              y1={baselineY}
              x2={W - PAD_R}
              y2={baselineY}
              stroke="#e5d7c8"
              strokeWidth={1.5}
            />

            {/* Hover Vertical Guide Line */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={PAD_T}
                x2={activePoint.x}
                y2={baselineY}
                stroke="#E4212B"
                strokeOpacity={0.35}
                strokeDasharray="3 3"
                strokeWidth={1.5}
              />
            )}

            {/* Animated Chart Content */}
            <g key={animKey}>
              {chartType === 'area' ? (
                <>
                  {/* Gradient Area Fill */}
                  <path
                    d={areaPath}
                    fill="url(#bkAreaGrad)"
                    className="animate-chart-area"
                  />

                  {/* Smooth Curve Line (Normalized pathLength for uniform wave draw) */}
                  <path
                    d={linePath}
                    pathLength={1}
                    fill="none"
                    stroke="url(#bkLineGrad)"
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-chart-line"
                  />

                  {/* Data Nodes & Peak Callouts */}
                  {points.map((pt, i) => {
                    const isPeak = peakBucket && peakBucket.idx === i;
                    const isHovered = hoveredIdx === i;
                    const hasValue = pt.val > 0;
                    if (!hasValue && !isHovered && !pt.bucket.isCurrent) return null;

                    return (
                      <g key={pt.bucket.key}>
                        {(isPeak || isHovered) && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 11 : 9}
                            fill="#E4212B"
                            fillOpacity={0.16}
                            className="animate-pulse"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 6 : isPeak ? 5.5 : 4}
                          fill={isPeak || isHovered ? '#E4212B' : '#FFC72C'}
                          stroke="#ffffff"
                          strokeWidth={2.2}
                          filter={isPeak || isHovered ? 'url(#bkGlow)' : undefined}
                          className="animate-chart-point"
                          style={{ animationDelay: `${Math.min(i * 45, 450)}ms` }}
                        />
                        {isPeak && !isHovered && (
                          <text
                            x={pt.x}
                            y={Math.max(14, pt.y - 12)}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={800}
                            fill="#E4212B"
                          >
                            {metric === 'revenue'
                              ? `₹${formatShortAmount(pt.val)}`
                              : `${pt.val}`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </>
              ) : (
                /* Animated Gradient Bars Mode */
                points.map((pt, i) => {
                  const barH = Math.max(0, baselineY - pt.y);
                  const x = pt.x - barW / 2;
                  const isPeak = peakBucket && peakBucket.idx === i;
                  const isHovered = hoveredIdx === i;
                  const highlight = isPeak || isHovered || pt.bucket.isCurrent;

                  return (
                    <g key={pt.bucket.key}>
                      {/* Track Pillar */}
                      <rect
                        x={x}
                        y={PAD_T}
                        width={barW}
                        height={chartH}
                        rx={Math.min(8, barW / 2)}
                        fill="#FFF6EA"
                      />

                      {/* Animated Value Bar */}
                      {barH > 0 && (
                        <rect
                          x={x}
                          y={pt.y}
                          width={barW}
                          height={Math.max(barH, 4)}
                          rx={Math.min(8, barW / 2)}
                          fill={highlight ? 'url(#bkBarPeakGrad)' : 'url(#bkBarWarmGrad)'}
                          opacity={hoveredIdx !== null && !isHovered ? 0.65 : 1}
                          className="animate-chart-bar transition-opacity duration-200"
                          style={{ animationDelay: `${Math.min(i * 40, 400)}ms` }}
                        />
                      )}

                      {/* Top Value Label for Non-zero Bars */}
                      {pt.val > 0 && (count <= 14 || isPeak || isHovered) && (
                        <text
                          x={pt.x}
                          y={Math.max(14, pt.y - 6)}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontWeight={800}
                          fill={highlight ? '#E4212B' : '#B47B00'}
                        >
                          {metric === 'revenue'
                            ? `₹${formatShortAmount(pt.val)}`
                            : `${pt.val}`}
                        </text>
                      )}
                    </g>
                  );
                })
              )}
            </g>

            {/* X-Axis Labels */}
            {points.map((pt, i) => {
              const showLabel =
                i % labelStride === 0 || i === points.length - 1 || hoveredIdx === i;
              if (!showLabel) return null;
              const isHighlighted =
                hoveredIdx === i || pt.bucket.isCurrent || (peakBucket && peakBucket.idx === i);
              return (
                <text
                  key={`x-${pt.bucket.key}`}
                  x={pt.x}
                  y={H - 12}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isHighlighted ? 800 : 600}
                  fill={hoveredIdx === i || pt.bucket.isCurrent ? '#E4212B' : '#78716c'}
                >
                  {pt.bucket.label}
                </text>
              );
            })}

            {/* Full-Height Interactive Hover Zones */}
            {points.map((pt, i) => {
              const zoneW = chartType === 'area' ? chartW / Math.max(count - 1, 1) : colStep;
              const zoneX = pt.x - zoneW / 2;
              return (
                <rect
                  key={`hit-${pt.bucket.key}`}
                  x={Math.max(PAD_L - 8, zoneX)}
                  y={PAD_T - 10}
                  width={Math.max(zoneW, 18)}
                  height={chartH + 28}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onTouchStart={() => setHoveredIdx(i)}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-bk-cream text-xs text-gray-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-bk-gold inline-block" />
            Standard Sales
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-bk-red inline-block" />
            {timeFilter === 'Today' ? 'Current / Peak Slot' : 'Peak / Today'}
          </span>
        </div>
        <span className="text-[11px] text-gray-400">
          Hover any point or bar for Cash / UPI breakdown
        </span>
      </div>
    </div>
  );
}
