import { useState, useMemo } from 'react';
import {
  Trash2,
  Download,
  Plus,
  Pencil,
  Clock,
  Minus,
} from 'lucide-react';
import { formatShortAmount, roundCurrency } from '../../utils/paymentUtils';
import {
  getExpenseCategoryEmoji,
  getStockItemEmoji,
} from '../../utils/expenseStockDefaults';
import type {
  ExpenseRecord,
  StockExpenseCategory,
  StockItem,
  StockUsageLog,
} from '../../types/billing';

type GlobalPeriod = 'All' | 'Today' | 'Yesterday' | 'Week' | 'Month' | 'Custom';

interface ExpensesHistoryViewProps {
  curr: string;
  globalPeriod: GlobalPeriod;
  onChangePeriod: (period: GlobalPeriod) => void;
  catFilter: string;
  onChangeCatFilter: (cat: string) => void;
  modeFilter: string;
  onChangeModeFilter: (mode: string) => void;
  filteredExpenses: ExpenseRecord[];
  storedStockSkus: StockItem[];
  stockUsageLogs: StockUsageLog[];
  expenseCategories: StockExpenseCategory[];
  onEditExpense: (exp: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onClearAllStock: () => void;
  onExportCsv: () => void;
  onGoAddStock: () => void;
  onQuickUseOne: (item: StockItem) => void;
  onGoUsageForItem: (itemId: string) => void;
  onDeleteStockItem: (id: string) => void;
}

function formatDateTimeLine(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} • ${timePart.toLowerCase()}`;
}

export default function ExpensesHistoryView({
  curr,
  globalPeriod,
  onChangePeriod,
  catFilter,
  onChangeCatFilter,
  modeFilter,
  onChangeModeFilter,
  filteredExpenses,
  storedStockSkus,
  stockUsageLogs,
  expenseCategories,
  onEditExpense,
  onDeleteExpense,
  onClearAllStock,
  onExportCsv,
  onGoAddStock,
  onQuickUseOne,
  onGoUsageForItem,
  onDeleteStockItem,
}: ExpensesHistoryViewProps) {
  const [histTab, setHistTab] = useState<'expenses' | 'usage' | 'balances'>('expenses');
  const [confirmClearStock, setConfirmClearStock] = useState(false);

  const usageHistoryLogs = useMemo(
    () => stockUsageLogs.filter((l) => l.type === 'use'),
    [stockUsageLogs]
  );

  const allCategoryOptions = useMemo(() => {
    const set = new Set<string>(expenseCategories.map((c) => c.name));
    filteredExpenses.forEach((e) => {
      const c = e.category || e.items[0]?.category;
      if (c) set.add(c);
    });
    return Array.from(set);
  }, [expenseCategories, filteredExpenses]);

  const modeOptions = useMemo(() => {
    const set = new Set<string>(['Cash', 'UPI', 'Card', 'Supplier Credit', 'Bank Transfer']);
    filteredExpenses.forEach((e) => {
      if (e.paymentMode) set.add(e.paymentMode);
    });
    return Array.from(set);
  }, [filteredExpenses]);

  const displayedExpenses = useMemo(() => {
    return filteredExpenses.filter((exp) => {
      const cat = exp.category || exp.items[0]?.category || 'Other';
      if (catFilter !== 'All' && cat !== catFilter) return false;
      if (
        modeFilter !== 'All' &&
        (exp.paymentMode || 'Cash').toLowerCase() !== modeFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [filteredExpenses, catFilter, modeFilter]);

  const displayedStockBalances = useMemo(() => {
    if (catFilter === 'All') return storedStockSkus;
    return storedStockSkus.filter((s) => s.category === catFilter);
  }, [storedStockSkus, catFilter]);

  const displayedUsageLogs = useMemo(() => {
    if (catFilter === 'All') return usageHistoryLogs;
    return usageHistoryLogs.filter((l) => (l.category || 'Other') === catFilter);
  }, [usageHistoryLogs, catFilter]);

  return (
    <section className="rounded-3xl bg-white border border-rose-200/80 p-4 sm:p-5 shadow-[0_10px_30px_rgba(220,9,20,0.06)] space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-rose-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHistTab('expenses')}
            className={`h-9 px-3.5 rounded-xl text-xs font-black transition cursor-pointer ${
              histTab === 'expenses'
                ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-xs'
                : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
            }`}
          >
            All Expenses ({displayedExpenses.length})
          </button>

          <button
            type="button"
            onClick={() => setHistTab('usage')}
            className={`h-9 px-3.5 rounded-xl text-xs font-black transition cursor-pointer ${
              histTab === 'usage'
                ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-xs'
                : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
            }`}
          >
            Stock Usage History ({displayedUsageLogs.length})
          </button>

          <button
            type="button"
            onClick={() => setHistTab('balances')}
            className={`h-9 px-3.5 rounded-xl text-xs font-black transition cursor-pointer ${
              histTab === 'balances'
                ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-xs'
                : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
            }`}
          >
            Live Stock Balances ({displayedStockBalances.length})
          </button>

          <select
            value={catFilter}
            onChange={(e) => onChangeCatFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none cursor-pointer"
          >
            <option value="All">All Categories</option>
            {allCategoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => onChangeModeFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none cursor-pointer"
          >
            <option value="All">All Modes</option>
            {modeOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={globalPeriod}
            onChange={(e) => onChangePeriod(e.target.value as GlobalPeriod)}
            className="h-9 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none cursor-pointer"
          >
            <option value="Today">Today</option>
            <option value="Yesterday">Yesterday</option>
            <option value="Week">This Week</option>
            <option value="Month">This Month</option>
            <option value="Custom">Custom Range</option>
            <option value="All">All Time</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmClearStock ? (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl">
              <span className="text-[11px] font-black text-[#C81020]">Confirm clear?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllStock();
                  setConfirmClearStock(false);
                }}
                className="px-2 py-0.5 rounded-lg bg-[#DC0914] text-white text-[10.5px] font-black cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearStock(false)}
                className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-gray-600 text-[10.5px] font-bold cursor-pointer"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearStock(true)}
              className="h-9 px-3.5 rounded-xl bg-rose-50/70 hover:bg-rose-100 border border-rose-200 text-[#C81020] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Clear All Stock</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            className="h-9 px-3.5 rounded-xl bg-[#0D9448] hover:bg-[#0B7C3C] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Download size={13.5} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onGoAddStock}
            className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#B00610] hover:brightness-110 text-white text-xs font-black flex items-center gap-1 shadow-[0_4px_12px_rgba(220,9,20,0.26)] transition cursor-pointer"
          >
            <Plus size={14} strokeWidth={3} />
            <span>Add Stock</span>
          </button>
        </div>
      </div>

      {/* Tab 1: All Expenses */}
      {histTab === 'expenses' && (
        <div className="overflow-x-auto">
          {displayedExpenses.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <p className="text-xs font-bold">No expense records match the active filter.</p>
            </div>
          ) : (
            <table className="w-full text-xs border-collapse min-w-[820px]">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                  <th className="py-2.5 px-2.5 text-left">DATE &amp; TIME</th>
                  <th className="py-2.5 px-2.5 text-left">ITEM &amp; NOTES</th>
                  <th className="py-2.5 px-2.5 text-left">CATEGORY</th>
                  <th className="py-2.5 px-2.5 text-center">BOUGHT</th>
                  <th className="py-2.5 px-2.5 text-left">LIVE STOCK (USED / LEFT)</th>
                  <th className="py-2.5 px-2.5 text-center">RATE</th>
                  <th className="py-2.5 px-2.5 text-right">TOTAL</th>
                  <th className="py-2.5 px-2.5 text-center">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/75">
                {displayedExpenses.map((exp) => {
                  const first = exp.items[0];
                  const catLabel = exp.category || first?.category || 'Other';
                  const isSalary = exp.entryType === 'salary';
                  const isPerson = exp.entryType === 'person';
                  const isPersonIn = isPerson && exp.direction === 'in';
                  const matchedSku =
                    !isSalary && !isPerson && first
                      ? storedStockSkus.find(
                          (s) =>
                            s.id === first.stockItemId ||
                            s.name.trim().toLowerCase() === first.name.trim().toLowerCase()
                        )
                      : undefined;
                  const usedCount = matchedSku
                    ? roundCurrency(Number(matchedSku.usedTotal) || 0)
                    : 0;
                  const leftCount = matchedSku
                    ? roundCurrency(Number(matchedSku.currentStock) || 0)
                    : 0;

                  return (
                    <tr key={exp.id} className="hover:bg-[#FFF9FA] transition-colors">
                      <td className="py-3 px-2.5 text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={12} className="text-gray-400" />
                          {formatDateTimeLine(exp.createdAt)}
                        </span>
                      </td>
                      <td className="py-3 px-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-base shrink-0 select-none">
                            {getStockItemEmoji(
                              first?.name || exp.personName || '',
                              catLabel,
                              expenseCategories
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#1B1717] truncate max-w-[230px]">
                              {first?.name || exp.personName || 'Expense'}
                            </p>
                            <p className="text-[10.5px] font-semibold text-gray-400 truncate max-w-[230px]">
                              {exp.notes || exp.supplierName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${
                            isSalary
                              ? 'bg-indigo-50 text-indigo-700'
                              : isPersonIn
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-[#C90915]'
                          }`}
                        >
                          {catLabel}
                        </span>
                      </td>
                      <td className="py-3 px-2.5 text-center font-extrabold text-[#1B1717] tabular-nums whitespace-nowrap">
                        {isSalary || isPerson
                          ? 'Manual'
                          : first
                            ? `${first.qty} ${first.unit}`
                            : '—'}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        {isSalary ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50/70 border border-indigo-200/80 text-indigo-700 text-[10.5px] font-black">
                            Salary Entry
                          </span>
                        ) : isPerson ? (
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-black ${
                              isPersonIn
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-rose-50 border-rose-200 text-[#C90915]'
                            }`}
                          >
                            {isPersonIn ? 'Money In' : 'Money Out'}
                          </span>
                        ) : matchedSku ? (
                          <span className="px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-amber-200/90 text-[10.5px] font-black inline-flex items-center gap-1.5 tabular-nums">
                            <span className="text-amber-700">Used {usedCount}</span>
                            <span className="text-gray-300">·</span>
                            <span
                              className={
                                leftCount <= 0
                                  ? 'text-[#DC0914]'
                                  : leftCount <= matchedSku.minStock
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }
                            >
                              Left {leftCount} {matchedSku.unit}
                            </span>
                          </span>
                        ) : (
                          <span className="text-gray-400 font-semibold text-[11px]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-center font-bold text-gray-600 tabular-nums whitespace-nowrap">
                        {isSalary || isPerson
                          ? 'Direct'
                          : first
                            ? `${curr}${formatShortAmount(first.unitPrice)}`
                            : '—'}
                      </td>
                      <td
                        className={`py-3 px-2.5 text-right font-black tabular-nums whitespace-nowrap ${
                          isPersonIn ? 'text-emerald-600' : 'text-[#DC0914]'
                        }`}
                      >
                        {isPersonIn ? '+' : ''}
                        {curr}
                        {formatShortAmount(exp.grandTotal)}
                      </td>
                      <td className="py-3 px-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            className="w-7 h-7 rounded-lg border border-amber-200 bg-amber-50/60 hover:bg-amber-100 text-amber-700 inline-flex items-center justify-center transition cursor-pointer"
                            title="Edit entry"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp.id)}
                            className="w-7 h-7 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-[#DC0914] text-[#DC0914] hover:text-white inline-flex items-center justify-center transition cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 2: Stock Usage History */}
      {histTab === 'usage' && (
        <div className="overflow-x-auto">
          {displayedUsageLogs.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <p className="text-xs font-bold">No stock usage deductions recorded yet.</p>
            </div>
          ) : (
            <table className="w-full text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                  <th className="py-2.5 px-2.5 text-left">DATE &amp; TIME</th>
                  <th className="py-2.5 px-2.5 text-left">STOCK ITEM</th>
                  <th className="py-2.5 px-2.5 text-left">CATEGORY</th>
                  <th className="py-2.5 px-2.5 text-center">USED QTY</th>
                  <th className="py-2.5 px-2.5 text-center">USED VALUE</th>
                  <th className="py-2.5 px-2.5 text-left">BEFORE → LEFT</th>
                  <th className="py-2.5 px-2.5 text-left">NOTE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/75">
                {displayedUsageLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFF9FA]">
                    <td className="py-2.5 px-2.5 text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                      {formatDateTimeLine(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-2.5 font-extrabold text-[#1B1717]">
                      {log.itemName}
                    </td>
                    <td className="py-2.5 px-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[#C90915] text-[10px] font-black">
                        {log.category || 'Kitchen Stock'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-black text-[#DC0914] tabular-nums">
                      -{log.qty} {log.unit}
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-bold text-gray-700 tabular-nums">
                      {curr}
                      {formatShortAmount(log.totalValue || 0)}
                    </td>
                    <td className="py-2.5 px-2.5 font-extrabold text-gray-700 tabular-nums">
                      {log.prevStock} →{' '}
                      <span className="text-emerald-700">
                        {log.newStock} {log.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-gray-500 font-medium">
                      {log.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 3: Live Stock Balances */}
      {histTab === 'balances' && (
        <div className="overflow-x-auto">
          {displayedStockBalances.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <p className="text-xs font-bold">
                No stored stock items yet. Add Stock Item expenses to track live stock balances.
              </p>
            </div>
          ) : (
            <table className="w-full text-xs border-collapse min-w-[740px]">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                  <th className="py-2.5 px-2.5 text-left">STOCK ITEM</th>
                  <th className="py-2.5 px-2.5 text-left">CATEGORY</th>
                  <th className="py-2.5 px-2.5 text-center">PURCHASED</th>
                  <th className="py-2.5 px-2.5 text-center">USED</th>
                  <th className="py-2.5 px-2.5 text-center">REMAINING</th>
                  <th className="py-2.5 px-2.5 text-right">VALUE</th>
                  <th className="py-2.5 px-2.5 text-center">STATUS</th>
                  <th className="py-2.5 px-2.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100/75">
                {displayedStockBalances.map((sku) => {
                  const used = roundCurrency(Number(sku.usedTotal) || 0);
                  const purchased = roundCurrency(
                    Number(sku.purchasedTotal ?? sku.currentStock + used) || 0
                  );
                  const val = roundCurrency(sku.currentStock * sku.unitCost);
                  const isOut = sku.currentStock <= 0;
                  const isLow = !isOut && sku.currentStock <= sku.minStock;
                  return (
                    <tr key={sku.id} className="hover:bg-[#FFF9FA]">
                      <td className="py-2.5 px-2.5 font-extrabold text-[#1B1717]">
                        <span className="inline-flex items-center gap-2">
                          <span>
                            {getExpenseCategoryEmoji(sku.category, expenseCategories)}
                          </span>
                          <span>{sku.name}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[#C90915] text-[10px] font-black">
                          {sku.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-extrabold tabular-nums">
                        {purchased} {sku.unit}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-extrabold text-amber-700 tabular-nums">
                        {used} {sku.unit}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-center font-black tabular-nums ${
                          isOut
                            ? 'text-[#DC0914]'
                            : isLow
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {sku.currentStock} {sku.unit}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-black tabular-nums">
                        {curr}
                        {formatShortAmount(val)}
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        {isOut ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#C81020] text-[10px] font-black">
                            ⚠ Out
                          </span>
                        ) : isLow ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black">
                            ⚠ Low
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black">
                            OK
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={sku.currentStock <= 0}
                            onClick={() => onQuickUseOne(sku)}
                            className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-[#DC0914] text-[#DC0914] hover:text-white disabled:opacity-35 text-[10.5px] font-black inline-flex items-center gap-0.5 transition cursor-pointer"
                          >
                            <Minus size={10} strokeWidth={3} />1
                          </button>
                          <button
                            type="button"
                            onClick={() => onGoUsageForItem(sku.id)}
                            className="px-2 py-1 rounded-lg bg-[#1B1717] hover:bg-black text-white text-[10.5px] font-black transition cursor-pointer"
                          >
                            Use
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStockItem(sku.id)}
                            className="w-7 h-7 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-gray-400 hover:text-[#DC0914] inline-flex items-center justify-center transition cursor-pointer"
                            title="Delete stock SKU"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}

