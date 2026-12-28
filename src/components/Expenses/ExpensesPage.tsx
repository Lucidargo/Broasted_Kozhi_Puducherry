import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  Wallet,
  Search,
  Calendar,
  Bell,
  RotateCcw,
  CheckCircle2,
  X,
  Pencil,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import { formatShortAmount, roundCurrency } from '../../utils/paymentUtils';
import { exportExpensesReportToExcel } from '../../utils/excelExport';
import CategoryManageModal from './CategoryManageModal';
import ExpensesDashboardView from './ExpensesDashboardView';
import ExpensesBillingView, { type BillingSubMode } from './ExpensesBillingView';
import ExpensesHistoryView from './ExpensesHistoryView';
import type {
  ExpenseRecord,
  ExpensesSubView,
  StockItem,
} from '../../types/billing';

interface ExpensesPageProps {
  activeSubTab: ExpensesSubView;
  setActiveSubTab: (sub: ExpensesSubView) => void;
  onToggleSidebar: () => void;
}

type GlobalPeriod = 'All' | 'Today' | 'Yesterday' | 'Week' | 'Month' | 'Custom';

function getDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function toLocalDateStr(input?: string): string {
  if (!input) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return input.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function normalizeHubTab(tab: ExpensesSubView): 'dashboard' | 'billing' | 'history' {
  if (tab === 'add-expense' || tab === 'stock-overview' || tab === 'billing') {
    return 'billing';
  }
  if (tab === 'expense-history' || tab === 'history') {
    return 'history';
  }
  return 'dashboard';
}

function LiveClockBadge() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const dateText = now.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeText = now
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  return (
    <div className="hidden lg:flex items-center gap-2 bg-white border border-rose-200/80 rounded-full px-3 py-1.5 shadow-2xs shrink-0 select-none">
      <Calendar size={14} className="text-[#DC0914] shrink-0" />
      <div className="leading-tight">
        <p className="text-[10px] font-bold text-[#7A5A4E] leading-none">{dateText}</p>
        <p className="text-[12px] font-black text-[#1B1717] tabular-nums leading-none mt-0.5">
          {timeText}
        </p>
      </div>
    </div>
  );
}

export default function ExpensesPage({
  activeSubTab,
  setActiveSubTab,
  onToggleSidebar,
}: ExpensesPageProps) {
  const {
    stockItems,
    expenses,
    stockUsageLogs,
    expenseCategories,
    staffList,
    storeSettings,
    saveExpenseCategory,
    deleteExpenseCategory,
    resetExpenseCategories,
    addExpenseRecord,
    updateExpenseRecord,
    deleteExpenseRecord,
    deductStockItem,
    upsertStockItem,
    deleteStockItem,
    clearAllStockData,
  } = useBilling();

  const curr = storeSettings?.currencySymbol || '₹';
  const hubTab = normalizeHubTab(activeSubTab);

  // ── Billing Sub-mode (+ Expenses vs Billing Stock Usage) ──
  const [billingSubMode, setBillingSubMode] = useState<BillingSubMode>(() =>
    activeSubTab === 'stock-overview' ? 'usage-billing' : 'expenses'
  );
  const [preselectedUsageItemId, setPreselectedUsageItemId] = useState<string | null>(
    null
  );

  // ── Global Search & Date Range Filter (Default: Today) ──
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalPeriod, setGlobalPeriod] = useState<GlobalPeriod>('Today');
  const [customStart, setCustomStart] = useState(() => getDateStr(-7));
  const [customEnd, setCustomEnd] = useState(() => getDateStr(0));
  const [showCustomBar, setShowCustomBar] = useState(false);
  const [histCatFilter, setHistCatFilter] = useState('All');
  const [histModeFilter, setHistModeFilter] = useState('All');

  const isFilterChanged =
    globalPeriod !== 'Today' ||
    globalSearch.trim().length > 0 ||
    (hubTab === 'history' && (histCatFilter !== 'All' || histModeFilter !== 'All'));

  // ── Modals & Popovers ──
  const [manageCatsOpen, setManageCatsOpen] = useState(false);
  const [alertPopoverOpen, setAlertPopoverOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [editExpForm, setEditExpForm] = useState({
    itemName: '',
    category: '',
    qty: '1',
    unitPrice: '0',
    total: '0',
    purchaseDate: '',
    paymentMode: 'Cash',
    notes: '',
  });

  // ── Toast Notification ──
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 2800);
  };

  // Stored stock SKUs = any item that was added via stock expense or adjusted/used manually
  const storedStockSkus = useMemo(
    () =>
      stockItems.filter(
        (s) =>
          s.currentStock > 0 ||
          (Number(s.purchasedTotal) || 0) > 0 ||
          (Number(s.usedTotal) || 0) > 0
      ),
    [stockItems]
  );

  const lowStockSkus = useMemo(
    () => storedStockSkus.filter((s) => s.currentStock <= s.minStock),
    [storedStockSkus]
  );

  // Filtered stock items when global search is typed
  const searchFilteredStockSkus = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return storedStockSkus;
    return storedStockSkus.filter(
      (s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [storedStockSkus, globalSearch]);

  const matchesPeriod = useMemo(() => {
    const todayStr = getDateStr(0);
    const yesterdayStr = getDateStr(-1);
    const weekStartStr = getDateStr(-6);
    const now = new Date();
    const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-01`;

    return (rawDate?: string): boolean => {
      const pDate = toLocalDateStr(rawDate);
      if (!pDate) return globalPeriod === 'All';
      if (globalPeriod === 'Today') return pDate === todayStr;
      if (globalPeriod === 'Yesterday') return pDate === yesterdayStr;
      if (globalPeriod === 'Week') return pDate >= weekStartStr && pDate <= todayStr;
      if (globalPeriod === 'Month') return pDate >= monthStartStr && pDate <= todayStr;
      if (globalPeriod === 'Custom') {
        if (customStart && pDate < customStart) return false;
        if (customEnd && pDate > customEnd) return false;
      }
      return true;
    };
  }, [globalPeriod, customStart, customEnd]);

  // Global Date + Search filtered Expenses
  const filteredExpenses = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (!matchesPeriod(exp.purchaseDate || exp.createdAt)) return false;
      if (q) {
        const matchSup = exp.supplierName.toLowerCase().includes(q);
        const matchCat = (exp.category || '').toLowerCase().includes(q);
        const matchNote = (exp.notes || '').toLowerCase().includes(q);
        const matchItem = exp.items.some((i) => i.name.toLowerCase().includes(q));
        if (!matchSup && !matchCat && !matchNote && !matchItem) return false;
      }
      return true;
    });
  }, [expenses, matchesPeriod, globalSearch]);

  // Global Date + Search filtered Usage Logs
  const filteredUsageLogs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return stockUsageLogs.filter((log) => {
      if (!matchesPeriod(log.usageDate || log.createdAt)) return false;
      if (q) {
        const matchItem = log.itemName.toLowerCase().includes(q);
        const matchCat = (log.category || '').toLowerCase().includes(q);
        const matchNote = (log.reason || '').toLowerCase().includes(q);
        if (!matchItem && !matchCat && !matchNote) return false;
      }
      return true;
    });
  }, [stockUsageLogs, matchesPeriod, globalSearch]);

  const handleOpenEditExpense = (exp: ExpenseRecord) => {
    const first = exp.items[0];
    setEditExpForm({
      itemName: first?.name || exp.personName || 'Expense',
      category: exp.category || first?.category || 'Other',
      qty: String(first?.qty ?? 1),
      unitPrice: String(first?.unitPrice ?? exp.grandTotal),
      total: String(exp.grandTotal),
      purchaseDate: exp.purchaseDate || getDateStr(0),
      paymentMode: exp.paymentMode || 'Cash',
      notes: exp.notes || '',
    });
    setEditingExpense(exp);
  };

  const handleSaveEditExpense = () => {
    if (!editingExpense) return;
    const qty = Math.max(0, parseFloat(editExpForm.qty) || 0);
    const total = Math.max(0, parseFloat(editExpForm.total) || 0);
    const unitPrice =
      parseFloat(editExpForm.unitPrice) > 0
        ? parseFloat(editExpForm.unitPrice)
        : qty > 0
          ? roundCurrency(total / qty)
          : total;

    updateExpenseRecord(editingExpense.id, {
      itemName: editExpForm.itemName,
      category: editExpForm.category,
      qty,
      unitPrice,
      total,
      purchaseDate: editExpForm.purchaseDate,
      paymentMode: editExpForm.paymentMode,
      notes: editExpForm.notes,
    });
    notify(`Updated "${editExpForm.itemName}" expense`);
    setEditingExpense(null);
  };

  const handleQuickUseOne = (item: StockItem) => {
    const deductAmt = Math.min(1, item.currentStock);
    if (deductAmt <= 0) return;
    deductStockItem(item.id, deductAmt, 'Quick -1 deduction', getDateStr(0));
    notify(`Used ${deductAmt} ${item.unit} of ${item.name}`);
  };

  const handleUpdateMinAlert = (item: StockItem, nextMin: number) => {
    upsertStockItem({
      id: item.id,
      name: item.name,
      category: item.category,
      unit: item.unit,
      minStock: nextMin,
    });
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-gradient-to-br from-[#FFFDFB] via-[#FFF4F6] to-[#FFECEF] relative">
      {/* ── Top Utility Header Bar matching Screenshots ── */}
      <header className="relative z-30 px-4 sm:px-6 py-2.5 bg-white/95 backdrop-blur-md border-b border-rose-100 flex flex-wrap items-center justify-between gap-2.5 shrink-0 shadow-[0_2px_10px_rgba(220,9,20,0.03)]">
        <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 rounded-xl bg-gradient-to-br from-[#EE1D2A] to-[#C80815] text-white shadow-sm cursor-pointer shrink-0"
            aria-label="Open Navigation"
          >
            <Menu size={18} />
          </button>

          <div className="relative flex-1 max-w-sm">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search anything... (items, categories, notes, vendor)"
              className="w-full h-9 pl-9 pr-8 rounded-full border border-rose-200/80 bg-[#FFFDFD] text-xs font-semibold text-[#1B1717] outline-none focus:border-[#DC0914] transition"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#DC0914] cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Center Segmented Hub Switcher (Dashboard | Billing | History) */}
        <div className="inline-flex items-center bg-[#FFF8F9] border border-rose-200/80 rounded-xl p-0.5 gap-0.5 shadow-2xs">
          {(
            [
              { id: 'dashboard', label: 'Dashboard' },
              { id: 'billing', label: 'Billing' },
              { id: 'history', label: 'History' },
            ] as const
          ).map((tab) => {
            const active = hubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative px-4 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-gray-700 hover:text-[#DC0914]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="expensesHubSegmentedPill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#DC0914] to-[#B00610] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Status Pills */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-xs font-extrabold text-emerald-700 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Online
          </span>

          <LiveClockBadge />

          <div className="relative">
            <button
              type="button"
              onClick={() => setAlertPopoverOpen((v) => !v)}
              className="relative w-9 h-9 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center transition cursor-pointer"
              title="Low stock alerts"
            >
              <Bell size={16} />
              {lowStockSkus.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#DC0914] text-white text-[9.5px] font-black flex items-center justify-center shadow">
                  {lowStockSkus.length}
                </span>
              )}
            </button>

            <AnimatePresence>
              {alertPopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-rose-200 shadow-xl p-3 z-50 space-y-2"
                >
                  <div className="flex items-center justify-between border-b border-rose-100 pb-1.5">
                    <span className="text-xs font-black text-[#1B1717]">
                      Low Stock Alerts ({lowStockSkus.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAlertPopoverOpen(false)}
                      className="text-gray-400 hover:text-[#DC0914] cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  {lowStockSkus.length === 0 ? (
                    <p className="text-xs text-gray-400 font-semibold py-2 text-center">
                      All stored stock items are healthy!
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {lowStockSkus.map((sku) => (
                        <button
                          key={sku.id}
                          type="button"
                          onClick={() => {
                            setAlertPopoverOpen(false);
                            setPreselectedUsageItemId(sku.id);
                            setBillingSubMode('usage-billing');
                            setActiveSubTab('billing');
                          }}
                          className="w-full px-2.5 py-2 rounded-xl bg-rose-50/70 hover:bg-rose-100 border border-rose-200/80 text-left text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-extrabold text-[#1B1717] truncate">
                            {sku.name}
                          </span>
                          <span className="font-black text-[#DC0914] shrink-0">
                            {sku.currentStock} {sku.unit}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ── Main Scrollable Hub Content ── */}
      <div className="token-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Sub-Header Row: Title Badge + Global Period Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EE1B28] to-[#B00610] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(220,9,20,0.28)] shrink-0">
              <Wallet size={21} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-[#1B1717] tracking-tight leading-none">
                  Expenses Management
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-[#DC0914] text-[10px] font-black uppercase tracking-wider">
                  {hubTab}
                </span>
              </div>
              <p className="text-xs font-semibold text-gray-500 mt-1">
                Track your daily expenses, vendor bills, and manage kitchen stock costs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'Today', label: 'Today' },
                { id: 'Yesterday', label: 'Yesterday' },
                { id: 'Week', label: 'This Week' },
                { id: 'Month', label: 'This Month' },
              ] as const
            ).map((btn) => {
              const active = globalPeriod === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    setGlobalPeriod(btn.id);
                    setShowCustomBar(false);
                  }}
                  className={`h-8.5 px-3.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    active
                      ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                      : 'bg-white hover:bg-rose-50 text-gray-700 border-rose-200/80'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setGlobalPeriod('Custom');
                setShowCustomBar((v) => !v);
              }}
              className={`h-8.5 px-3.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition cursor-pointer ${
                globalPeriod === 'Custom'
                  ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                  : 'bg-white hover:bg-rose-50 text-gray-700 border-rose-200/80'
              }`}
            >
              <Calendar size={12.5} />
              <span>Custom Range</span>
            </button>

            <AnimatePresence initial={false}>
              {isFilterChanged && (
                <motion.button
                  key="expenses-filter-reset-btn"
                  type="button"
                  initial={{ opacity: 0, scale: 0.9, width: 0 }}
                  animate={{ opacity: 1, scale: 1, width: 'auto' }}
                  exit={{ opacity: 0, scale: 0.9, width: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => {
                    setGlobalPeriod('Today');
                    setGlobalSearch('');
                    setShowCustomBar(false);
                    setHistCatFilter('All');
                    setHistModeFilter('All');
                  }}
                  className="h-8.5 px-3 rounded-xl text-xs font-extrabold border flex items-center gap-1 transition cursor-pointer bg-white hover:bg-rose-50 text-[#DC0914] border-rose-200 shadow-2xs overflow-hidden whitespace-nowrap"
                >
                  <RotateCcw size={12} />
                  <span>Reset</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Custom Range Bar */}
        {showCustomBar && (
          <div className="rounded-2xl bg-white border border-rose-200 px-4 py-2.5 flex flex-wrap items-center gap-3 shadow-2xs">
            <span className="text-xs font-black text-[#1B1717]">Custom Date Range:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-rose-200 text-xs font-bold"
            />
            <span className="text-xs font-bold text-gray-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-rose-200 text-xs font-bold"
            />
          </div>
        )}

        {/* Toast Feedback */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="px-4 py-2.5 rounded-xl bg-[#1B1717] text-white text-xs font-extrabold flex items-center justify-between shadow-lg"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                {toastMsg}
              </span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={13} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Hub View */}
        <AnimatePresence mode="wait">
          {hubTab === 'dashboard' && (
            <motion.div
              key="hub-dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              <ExpensesDashboardView
                curr={curr}
                filteredExpenses={filteredExpenses}
                allExpenses={expenses}
                stockItems={searchFilteredStockSkus}
                expenseCategories={expenseCategories}
                onGoAddStockExpense={() => {
                  setBillingSubMode('expenses');
                  setActiveSubTab('billing');
                }}
                onGoStockUsageBilling={(itemId) => {
                  if (itemId) setPreselectedUsageItemId(itemId);
                  setBillingSubMode('usage-billing');
                  setActiveSubTab('billing');
                }}
                onGoHistory={() => setActiveSubTab('history')}
              />
            </motion.div>
          )}

          {hubTab === 'billing' && (
            <motion.div
              key="hub-billing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              <ExpensesBillingView
                curr={curr}
                subMode={billingSubMode}
                setSubMode={setBillingSubMode}
                preselectedUsageItemId={preselectedUsageItemId}
                clearPreselectedUsageItem={() => setPreselectedUsageItemId(null)}
                filteredExpenses={filteredExpenses}
                stockItems={stockItems}
                storedStockSkus={searchFilteredStockSkus}
                stockUsageLogs={filteredUsageLogs}
                expenseCategories={expenseCategories}
                staffList={staffList}
                onOpenManageCategories={() => setManageCatsOpen(true)}
                onSaveExpense={(payload) => {
                  const rec = addExpenseRecord({
                    purchaseDate: payload.purchaseDate,
                    supplierName:
                      payload.personName ||
                      payload.employeeName ||
                      payload.notes ||
                      'Market Purchase',
                    paymentMode: payload.paymentMode,
                    notes: payload.notes,
                    entryType: payload.entryType,
                    direction: payload.direction,
                    category: payload.category,
                    employeeName: payload.employeeName,
                    salaryType: payload.salaryType,
                    personName: payload.personName,
                    purpose: payload.purpose,
                    items: [
                      {
                        stockItemId: payload.stockItemId,
                        name: payload.itemName,
                        category: payload.category,
                        unit: payload.unit,
                        unitPrice: payload.unitPrice,
                        qty: payload.qty,
                        total: payload.total,
                        updateStock: payload.entryType === 'stock',
                      },
                    ],
                  });
                  notify(
                    payload.entryType === 'stock'
                      ? `Saved ${curr}${formatShortAmount(rec.grandTotal)} & added +${payload.qty} ${payload.unit} to "${payload.itemName}"`
                      : `Saved ${curr}${formatShortAmount(rec.grandTotal)} (${payload.itemName})`
                  );
                }}
                onEditExpense={handleOpenEditExpense}
                onDeleteExpense={(id) => {
                  deleteExpenseRecord(id);
                  notify('Expense entry deleted');
                }}
                onRecordUsage={(stockId, qtyUsed, note, date) => {
                  const sku = stockItems.find((s) => s.id === stockId);
                  if (deductStockItem(stockId, qtyUsed, note, date) && sku) {
                    notify(
                      `Deducted -${qtyUsed} ${sku.unit} from ${sku.name} (Left: ${Math.max(
                        0,
                        roundCurrency(sku.currentStock - qtyUsed)
                      )} ${sku.unit})`
                    );
                  }
                }}
                onQuickUseOne={handleQuickUseOne}
                onUpdateMinAlert={handleUpdateMinAlert}
                onDeleteStockSku={(id) => {
                  deleteStockItem(id);
                  notify('Removed stock SKU from inventory');
                }}
                onExportCsv={() => exportExpensesReportToExcel(filteredExpenses, storedStockSkus)}
                onGoHistory={() => setActiveSubTab('history')}
              />
            </motion.div>
          )}

          {hubTab === 'history' && (
            <motion.div
              key="hub-history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              <ExpensesHistoryView
                curr={curr}
                globalPeriod={globalPeriod}
                onChangePeriod={(p) => {
                  setGlobalPeriod(p);
                  setShowCustomBar(p === 'Custom');
                }}
                catFilter={histCatFilter}
                onChangeCatFilter={setHistCatFilter}
                modeFilter={histModeFilter}
                onChangeModeFilter={setHistModeFilter}
                filteredExpenses={filteredExpenses}
                storedStockSkus={searchFilteredStockSkus}
                stockUsageLogs={filteredUsageLogs}
                expenseCategories={expenseCategories}
                onEditExpense={handleOpenEditExpense}
                onDeleteExpense={(id) => {
                  deleteExpenseRecord(id);
                  notify('Deleted expense record');
                }}
                onClearAllStock={() => {
                  clearAllStockData();
                  notify('Cleared all stored stock SKUs & usage history');
                }}
                onExportCsv={() => exportExpensesReportToExcel(filteredExpenses, storedStockSkus)}
                onGoAddStock={() => {
                  setBillingSubMode('expenses');
                  setActiveSubTab('billing');
                }}
                onQuickUseOne={handleQuickUseOne}
                onGoUsageForItem={(itemId) => {
                  setPreselectedUsageItemId(itemId);
                  setBillingSubMode('usage-billing');
                  setActiveSubTab('billing');
                }}
                onDeleteStockItem={(id) => {
                  deleteStockItem(id);
                  notify('Deleted stock SKU');
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Manage Stock Expense Categories Modal ── */}
      <CategoryManageModal
        open={manageCatsOpen}
        onClose={() => setManageCatsOpen(false)}
        categories={expenseCategories}
        onSaveCategory={(payload) => {
          saveExpenseCategory(payload);
          notify(payload.id ? `Updated category "${payload.name}"` : `Added category "${payload.name}"`);
        }}
        onDeleteCategory={(id) => {
          deleteExpenseCategory(id);
          notify('Removed expense category');
        }}
        onResetDefaults={() => {
          resetExpenseCategories();
          notify('Reset default categories');
        }}
      />

      {/* ── Edit Expense Entry Modal ── */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {editingExpense && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setEditingExpense(null)}
                  className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs cursor-pointer"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[460px] z-[130] rounded-3xl bg-white border border-rose-200 shadow-2xl overflow-hidden"
                >
                  <div className="bg-gradient-to-r from-[#DF0E1B] to-[#B00610] px-5 py-3.5 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Pencil size={16} />
                      <h3 className="text-sm font-black">Edit Expense Entry</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingExpense(null)}
                      className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  <div className="p-5 space-y-3">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                        Item / Entry Title
                      </label>
                      <input
                        type="text"
                        value={editExpForm.itemName}
                        onChange={(e) =>
                          setEditExpForm((p) => ({ ...p, itemName: e.target.value }))
                        }
                        className="w-full h-9.5 px-3 rounded-xl border border-rose-200 text-xs font-extrabold outline-none focus:border-[#DC0914]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                          Quantity
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={editExpForm.qty}
                          onChange={(e) => {
                            const q = parseFloat(e.target.value) || 0;
                            const r = parseFloat(editExpForm.unitPrice) || 0;
                            setEditExpForm((p) => ({
                              ...p,
                              qty: e.target.value,
                              total: r > 0 ? String(roundCurrency(q * r)) : p.total,
                            }));
                          }}
                          className="w-full h-9.5 px-2.5 rounded-xl border border-rose-200 text-xs font-black outline-none focus:border-[#DC0914]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                          Rate ({curr})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={editExpForm.unitPrice}
                          onChange={(e) => {
                            const r = parseFloat(e.target.value) || 0;
                            const q = parseFloat(editExpForm.qty) || 0;
                            setEditExpForm((p) => ({
                              ...p,
                              unitPrice: e.target.value,
                              total: q > 0 ? String(roundCurrency(q * r)) : p.total,
                            }));
                          }}
                          className="w-full h-9.5 px-2.5 rounded-xl border border-rose-200 text-xs font-black outline-none focus:border-[#DC0914]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                          Total ({curr})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={editExpForm.total}
                          onChange={(e) => {
                            const t = parseFloat(e.target.value) || 0;
                            const q = parseFloat(editExpForm.qty) || 0;
                            setEditExpForm((p) => ({
                              ...p,
                              total: e.target.value,
                              unitPrice: q > 0 ? String(roundCurrency(t / q)) : p.unitPrice,
                            }));
                          }}
                          className="w-full h-9.5 px-2.5 rounded-xl border border-rose-200 text-xs font-black text-[#DC0914] outline-none focus:border-[#DC0914]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          value={editExpForm.purchaseDate}
                          onChange={(e) =>
                            setEditExpForm((p) => ({ ...p, purchaseDate: e.target.value }))
                          }
                          className="w-full h-9.5 px-2.5 rounded-xl border border-rose-200 text-xs font-bold outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                          Payment Mode
                        </label>
                        <select
                          value={editExpForm.paymentMode}
                          onChange={(e) =>
                            setEditExpForm((p) => ({ ...p, paymentMode: e.target.value }))
                          }
                          className="w-full h-9.5 px-2.5 rounded-xl border border-rose-200 text-xs font-bold outline-none"
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="Card">Card</option>
                          <option value="Supplier Credit">Supplier Credit</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-600 mb-1">
                        Notes
                      </label>
                      <input
                        type="text"
                        value={editExpForm.notes}
                        onChange={(e) =>
                          setEditExpForm((p) => ({ ...p, notes: e.target.value }))
                        }
                        className="w-full h-9.5 px-3 rounded-xl border border-rose-200 text-xs font-bold outline-none focus:border-[#DC0914]"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingExpense(null)}
                        className="flex-1 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-extrabold text-gray-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEditExpense}
                        className="flex-1 h-10 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white text-xs font-black shadow-md cursor-pointer"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
