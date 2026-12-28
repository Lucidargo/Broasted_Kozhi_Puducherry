import { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Boxes,
  Link2,
  PieChart,
  TrendingUp,
  Wallet,
  Plus,
  FileSpreadsheet,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import { formatShortAmount, roundCurrency } from '../../utils/paymentUtils';
import {
  getExpenseCategoryEmoji,
  getStockItemEmoji,
} from '../../utils/expenseStockDefaults';
import type { ExpenseRecord, StockExpenseCategory, StockItem } from '../../types/billing';

interface ExpensesDashboardViewProps {
  curr: string;
  filteredExpenses: ExpenseRecord[];
  allExpenses: ExpenseRecord[];
  stockItems: StockItem[];
  expenseCategories: StockExpenseCategory[];
  onGoAddStockExpense: () => void;
  onGoStockUsageBilling: (itemId?: string) => void;
  onGoHistory: () => void;
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export default function ExpensesDashboardView({
  curr,
  filteredExpenses,
  allExpenses,
  stockItems,
  expenseCategories,
  onGoAddStockExpense,
  onGoStockUsageBilling,
  onGoHistory,
}: ExpensesDashboardViewProps) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const totalExpenses = roundCurrency(
      filteredExpenses.reduce((s, e) => s + (Number(e.grandTotal) || 0), 0)
    );
    const stockSkus = stockItems.filter(
      (s) => s.currentStock > 0 || (s.purchasedTotal || 0) > 0 || (s.usedTotal || 0) > 0
    );
    const manualCount = filteredExpenses.filter(
      (e) => e.entryType === 'salary' || e.entryType === 'person'
    ).length;

    const totalStockValue = roundCurrency(
      filteredExpenses
        .filter((e) => (e.entryType || 'stock') === 'stock')
        .reduce((s, e) => s + (Number(e.grandTotal) || 0), 0)
    );

    const remainingStockVal = roundCurrency(
      stockSkus.reduce(
        (s, it) => s + (Number(it.currentStock) || 0) * (Number(it.unitCost) || 0),
        0
      )
    );
    const lowStockCount = stockSkus.filter((it) => it.currentStock <= it.minStock).length;
    const totalPurchasedQty = stockSkus.reduce(
      (s, it) => s + (Number(it.purchasedTotal ?? it.currentStock) || 0),
      0
    );
    const totalRemainingQty = stockSkus.reduce(
      (s, it) => s + (Number(it.currentStock) || 0),
      0
    );
    const pctLeft =
      totalPurchasedQty > 0
        ? Math.round((totalRemainingQty / totalPurchasedQty) * 100)
        : 0;

    return {
      totalExpenses,
      itemsPurchased: filteredExpenses.length,
      stockSkuCount: stockSkus.length,
      manualCount,
      totalStockValue,
      remainingStockVal,
      lowStockCount,
      pctLeft,
      stockSkus,
    };
  }, [filteredExpenses, stockItems]);

  // Monthly chart series (Jan-Dec)
  const monthlySeries = useMemo(() => {
    const year = new Date().getFullYear();
    const expByMonth = Array(12).fill(0);
    const stockByMonth = Array(12).fill(0);

    allExpenses.forEach((e) => {
      const d = new Date(e.purchaseDate || e.createdAt);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== year) return;
      const m = d.getMonth();
      expByMonth[m] = roundCurrency(expByMonth[m] + (Number(e.grandTotal) || 0));
      if ((e.entryType || 'stock') === 'stock') {
        stockByMonth[m] = roundCurrency(stockByMonth[m] + (Number(e.grandTotal) || 0));
      }
    });

    // Make latest active month stock value reflect remaining inventory if single month
    const maxVal = Math.max(
      1000,
      ...expByMonth,
      ...stockByMonth,
      metrics.remainingStockVal
    );
    return { expByMonth, stockByMonth, maxVal };
  }, [allExpenses, metrics.remainingStockVal]);

  // Category spend breakdown
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filteredExpenses.forEach((e) => {
      const cat =
        e.category ||
        e.items[0]?.category ||
        (e.entryType === 'salary' ? 'Employee Salary' : 'Other');
      map.set(cat, roundCurrency((map.get(cat) || 0) + (Number(e.grandTotal) || 0)));
    });
    const list = Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct:
          metrics.totalExpenses > 0
            ? Math.round((amount / metrics.totalExpenses) * 100)
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    return list;
  }, [filteredExpenses, metrics.totalExpenses]);

  // Chart coordinates
  const W = 540;
  const H = 165;
  const PAD_L = 42;
  const PAD_R = 14;
  const PAD_T = 14;
  const PAD_B = 26;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const expPoints = monthlySeries.expByMonth.map((val, i) => ({
    x: PAD_L + (i / 11) * plotW,
    y: PAD_T + plotH - (val / monthlySeries.maxVal) * plotH,
    val,
  }));
  const stkPoints = monthlySeries.stockByMonth.map((val, i) => ({
    x: PAD_L + (i / 11) * plotW,
    y: PAD_T + plotH - (val / monthlySeries.maxVal) * plotH,
    val,
  }));

  const expLinePath = buildSmoothPath(expPoints);
  const expAreaPath =
    expLinePath +
    ` L ${expPoints[expPoints.length - 1].x} ${PAD_T + plotH} L ${expPoints[0].x} ${PAD_T + plotH} Z`;
  const stkLinePath = buildSmoothPath(stkPoints);

  return (
    <div className="space-y-4">
      {/* Top 4 Pastel Wave KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Total Expenses (Red) */}
        <div className="relative overflow-hidden rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white via-[#FFF5F6] to-[#FFE1E6] px-4 py-4 shadow-[0_6px_20px_rgba(220,9,20,0.06)] flex items-center gap-3.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 w-36 h-12 opacity-40"
          >
            <path d="M0,55 Q50,15 110,40 T200,15 L200,60 L0,60 Z" fill="#F43F5E" fillOpacity="0.22" />
          </svg>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EA1D2A] to-[#B00610] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(220,9,20,0.28)] shrink-0">
            <ShoppingCart size={21} />
          </div>
          <div className="relative z-10 min-w-0">
            <p className="text-[11px] font-bold text-gray-500">Total Expenses</p>
            <p className="text-2xl font-black text-[#1B1717] tabular-nums leading-tight mt-0.5 truncate">
              {curr}
              {formatShortAmount(metrics.totalExpenses)}
            </p>
            <p className="text-[10.5px] font-extrabold text-emerald-600 mt-0.5">
              ↑ Live tracked spend
            </p>
          </div>
        </div>

        {/* KPI 2: Items Purchased (Emerald) */}
        <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white via-[#F2FBF6] to-[#DCF6E9] px-4 py-4 shadow-[0_6px_20px_rgba(16,185,129,0.07)] flex items-center gap-3.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 w-36 h-12 opacity-40"
          >
            <path d="M0,55 Q50,15 110,40 T200,15 L200,60 L0,60 Z" fill="#10B981" fillOpacity="0.22" />
          </svg>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#16A34A] to-[#0D9448] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(22,163,74,0.28)] shrink-0">
            <Boxes size={21} />
          </div>
          <div className="relative z-10 min-w-0">
            <p className="text-[11px] font-bold text-gray-500">Items Purchased</p>
            <p className="text-2xl font-black text-[#1B1717] tabular-nums leading-tight mt-0.5">
              {metrics.itemsPurchased}
            </p>
            <p className="text-[10.5px] font-bold text-emerald-700 mt-0.5 truncate">
              {metrics.stockSkuCount} stock SKUs · {metrics.manualCount} manual/salary
            </p>
          </div>
        </div>

        {/* KPI 3: Total Stock Value (Purple) */}
        <div className="relative overflow-hidden rounded-2xl border border-violet-200/80 bg-gradient-to-br from-white via-[#F7F3FF] to-[#EAE2FF] px-4 py-4 shadow-[0_6px_20px_rgba(124,58,237,0.07)] flex items-center gap-3.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 w-36 h-12 opacity-40"
          >
            <path d="M0,55 Q50,15 110,40 T200,15 L200,60 L0,60 Z" fill="#7C3AED" fillOpacity="0.2" />
          </svg>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(124,58,237,0.28)] shrink-0">
            <Link2 size={21} />
          </div>
          <div className="relative z-10 min-w-0">
            <p className="text-[11px] font-bold text-gray-500">Total Stock Value</p>
            <p className="text-2xl font-black text-[#1B1717] tabular-nums leading-tight mt-0.5 truncate">
              {curr}
              {formatShortAmount(metrics.totalStockValue)}
            </p>
            <p className="text-[10.5px] font-bold text-violet-700 mt-0.5">
              Cumulative inventory value
            </p>
          </div>
        </div>

        {/* KPI 4: Remaining Stock (Amber / Orange) */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-200/85 bg-gradient-to-br from-white via-[#FFF7ED] to-[#FFDFC2] px-4 py-4 shadow-[0_6px_20px_rgba(245,158,11,0.09)] flex items-center gap-3.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 w-36 h-12 opacity-40"
          >
            <path d="M0,55 Q50,15 110,40 T200,15 L200,60 L0,60 Z" fill="#F97316" fillOpacity="0.22" />
          </svg>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(249,115,22,0.28)] shrink-0">
            <PieChart size={21} />
          </div>
          <div className="relative z-10 min-w-0">
            <p className="text-[11px] font-bold text-gray-500">Remaining Stock</p>
            <p className="text-2xl font-black text-[#1B1717] tabular-nums leading-tight mt-0.5 truncate">
              {curr}
              {formatShortAmount(metrics.remainingStockVal)}
            </p>
            <p className="text-[10.5px] font-extrabold text-[#C2410C] mt-0.5">
              {metrics.lowStockCount > 0 ? `⚠ ${metrics.lowStockCount} low stock · ` : ''}
              {metrics.pctLeft}% left
            </p>
          </div>
        </div>
      </div>

      {/* Middle Row: Stock Summary (Left) + Expenses Analytics (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Stock Summary */}
        <section className="xl:col-span-6 rounded-3xl bg-white border border-rose-200/75 p-4 sm:p-5 shadow-[0_8px_24px_rgba(220,9,20,0.05)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center">
                  <Boxes size={15} />
                </div>
                <h3 className="text-sm font-black text-[#1B1717]">Stock Summary</h3>
              </div>

              <button
                type="button"
                onClick={() => onGoStockUsageBilling()}
                className="px-3 py-1 rounded-full bg-white hover:bg-rose-50 text-[#DC0914] border border-rose-200 text-[11px] font-black flex items-center gap-1 shadow-2xs transition cursor-pointer"
              >
                <span>Use Stock</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {metrics.stockSkus.length === 0 ? (
              <div className="py-10 text-center rounded-2xl border border-dashed border-rose-200 bg-[#FFF9FA]">
                <p className="text-xs font-bold text-gray-500">
                  No stock items stored yet.
                </p>
                <button
                  type="button"
                  onClick={onGoAddStockExpense}
                  className="mt-2.5 px-4 py-1.5 rounded-full bg-[#DC0914] text-white text-xs font-black cursor-pointer"
                >
                  + Add First Stock Expense
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {metrics.stockSkus.slice(0, 8).map((item) => {
                  const isOut = item.currentStock <= 0;
                  const isLow = !isOut && item.currentStock <= item.minStock;
                  const val = roundCurrency(item.currentStock * item.unitCost);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onGoStockUsageBilling(item.id)}
                      className="relative group rounded-2xl border border-rose-100 bg-gradient-to-b from-[#FFF9FA] to-[#FFF0F3] hover:border-[#DC0914]/50 p-3 text-center shadow-2xs hover:shadow-sm transition cursor-pointer flex flex-col items-center"
                    >
                      {(isOut || isLow) && (
                        <span
                          className={`absolute -top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-black tracking-wide text-white shadow-xs ${
                            isOut ? 'bg-[#DC0914]' : 'bg-amber-500'
                          }`}
                        >
                          {isOut ? 'OUT' : 'LOW'}
                        </span>
                      )}
                      <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100/90 flex items-center justify-center mb-1.5 shadow-[0_4px_12px_rgba(220,9,20,0.08)] group-hover:scale-110 transition-transform text-2xl select-none">
                        {getStockItemEmoji(item.name, item.category, expenseCategories)}
                      </div>
                      <p className="text-xs font-black text-[#1B1717] truncate w-full">
                        {item.name}
                      </p>
                      <p className="text-[11px] font-bold text-gray-500 tabular-nums mt-0.5">
                        {item.currentStock} {item.unit}
                      </p>
                      <p className="text-xs font-black text-[#1B1717] tabular-nums mt-0.5">
                        {curr}
                        {formatShortAmount(val)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Expenses Analytics Chart */}
        <section className="xl:col-span-6 rounded-3xl bg-white border border-rose-200/75 p-4 sm:p-5 shadow-[0_8px_24px_rgba(220,9,20,0.05)]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center">
                <BarChart3 size={15} />
              </div>
              <h3 className="text-sm font-black text-[#1B1717]">Expenses Analytics</h3>
            </div>

            <div className="flex items-center gap-4 text-[11px] font-bold text-gray-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC0914]" />
                Expenses
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Stock Value
              </span>
            </div>
          </div>

          <div className="relative w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-[185px] overflow-visible select-none"
            >
              <defs>
                <linearGradient id="bkExpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#DC0914" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#DC0914" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines + Y Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = PAD_T + plotH - t * plotH;
                const val = Math.round(t * monthlySeries.maxVal);
                const label =
                  val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val);
                return (
                  <g key={t}>
                    <line
                      x1={PAD_L}
                      y1={y}
                      x2={W - PAD_R}
                      y2={y}
                      stroke="#F5D7DC"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                      strokeWidth="1"
                    />
                    <text
                      x={PAD_L - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#9D8587"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Area + Lines */}
              <path d={expAreaPath} fill="url(#bkExpAreaGrad)" />
              <path
                d={stkLinePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d={expLinePath}
                fill="none"
                stroke="#DC0914"
                strokeWidth="2.6"
                strokeLinecap="round"
              />

              {/* Month Dots + Labels */}
              {expPoints.map((pt, idx) => (
                <g
                  key={MONTH_LABELS[idx]}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={stkPoints[idx].x}
                    cy={stkPoints[idx].y}
                    r={hoveredMonthIdx === idx ? 4.5 : 2.8}
                    fill="#F59E0B"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredMonthIdx === idx ? 5 : 3.2}
                    fill="#DC0914"
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                  />
                  <text
                    x={pt.x}
                    y={H - 6}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={hoveredMonthIdx === idx ? '900' : '700'}
                    fill={hoveredMonthIdx === idx ? '#DC0914' : '#8A7375'}
                  >
                    {MONTH_LABELS[idx]}
                  </text>
                </g>
              ))}
            </svg>

            {hoveredMonthIdx !== null && (
              <div className="absolute top-1 right-2 px-3 py-1.5 rounded-xl bg-[#1B1717] text-white text-[11px] font-bold shadow-lg pointer-events-none flex items-center gap-3">
                <span className="font-black text-rose-300">
                  {MONTH_LABELS[hoveredMonthIdx]}
                </span>
                <span>
                  Exp: {curr}
                  {formatShortAmount(monthlySeries.expByMonth[hoveredMonthIdx])}
                </span>
                <span className="text-amber-300">
                  Stock: {curr}
                  {formatShortAmount(monthlySeries.stockByMonth[hoveredMonthIdx])}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Category Spend + Quick Expense & Stock Shortcuts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Category Spend */}
        <section className="xl:col-span-6 rounded-3xl bg-white border border-rose-200/75 p-4 sm:p-5 shadow-[0_8px_24px_rgba(220,9,20,0.05)]">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center">
                <TrendingUp size={15} />
              </div>
              <h3 className="text-sm font-black text-[#1B1717]">Category Spend</h3>
            </div>

            <button
              type="button"
              onClick={onGoHistory}
              className="px-3 py-1 rounded-full bg-white hover:bg-rose-50 text-[#DC0914] border border-rose-200 text-[11px] font-black flex items-center gap-1 shadow-2xs transition cursor-pointer"
            >
              <span>History</span>
              <ArrowRight size={12} />
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-xs font-semibold text-gray-400">
              No category spend recorded in this period.
            </p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.slice(0, 5).map((cat) => (
                <div key={cat.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#1B1717] flex items-center gap-1.5">
                      <span>{getExpenseCategoryEmoji(cat.name, expenseCategories)}</span>
                      <span>{cat.name}</span>
                    </span>
                    <span className="font-black text-[#C90915] tabular-nums">
                      {curr}
                      {formatShortAmount(cat.amount)} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-rose-100/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#DC0914] via-[#EF4444] to-[#F59E0B] transition-all duration-500"
                      style={{ width: `${Math.max(cat.pct, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quick Expense & Stock Shortcuts */}
        <section className="xl:col-span-6 rounded-3xl bg-white border border-rose-200/75 p-4 sm:p-5 shadow-[0_8px_24px_rgba(220,9,20,0.05)]">
          <div className="flex items-center gap-2 mb-3.5">
            <div className="w-7 h-7 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center">
              <Wallet size={15} />
            </div>
            <h3 className="text-sm font-black text-[#1B1717]">
              Quick Expense &amp; Stock Shortcuts
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onGoAddStockExpense}
              className="rounded-2xl border border-rose-200 bg-gradient-to-br from-[#FFF4F5] to-[#FFE7EA] hover:brightness-97 p-4 text-left transition cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <span className="inline-flex items-center gap-1 text-xs font-black text-[#C90915]">
                <Plus size={14} strokeWidth={3} />
                Add Stock Expense
              </span>
              <span className="text-[11px] font-semibold text-[#7A5558] leading-snug mt-2">
                Purchase items &amp; increase kitchen stock
              </span>
            </button>

            <button
              type="button"
              onClick={() => onGoStockUsageBilling()}
              className="rounded-2xl border border-amber-200 bg-gradient-to-br from-[#FFFBF0] to-[#FEF0C7] hover:brightness-97 p-4 text-left transition cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#92400E]">
                <Boxes size={14} />
                Stock Usage Billing
              </span>
              <span className="text-[11px] font-semibold text-[#855A18] leading-snug mt-2">
                Enter used qty &amp; monitor low stock alerts
              </span>
            </button>

            <button
              type="button"
              onClick={onGoHistory}
              className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#F2FCF6] to-[#D8F5E5] hover:brightness-97 p-4 text-left transition cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#065F46]">
                <FileSpreadsheet size={14} />
                Full Stock History
              </span>
              <span className="text-[11px] font-semibold text-[#2E6B53] leading-snug mt-2">
                View expenses, used qty &amp; remaining balance
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

