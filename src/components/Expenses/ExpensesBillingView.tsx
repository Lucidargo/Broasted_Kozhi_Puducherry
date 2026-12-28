import { useState, useMemo } from 'react';
import {
  Wallet,
  Boxes,
  Plus,
  Minus,
  Tag,
  ShoppingBasket,
  ArrowRight,
  Pencil,
  Trash2,
  AlertTriangle,
  Download,
  RotateCcw,
  Save,
  X,
  BarChart3,
  FileSpreadsheet,
  Package,
} from 'lucide-react';
import { formatShortAmount, roundCurrency } from '../../utils/paymentUtils';
import {
  STOCK_UNITS,
  getExpenseCategoryEmoji,
  getStockItemEmoji,
} from '../../utils/expenseStockDefaults';
import type {
  ExpenseEntryType,
  ExpenseRecord,
  StaffMember,
  StockExpenseCategory,
  StockItem,
  StockUsageLog,
} from '../../types/billing';

export type BillingSubMode = 'expenses' | 'usage-billing';

interface ExpensesBillingViewProps {
  curr: string;
  subMode: BillingSubMode;
  setSubMode: (mode: BillingSubMode) => void;
  preselectedUsageItemId?: string | null;
  clearPreselectedUsageItem?: () => void;
  filteredExpenses: ExpenseRecord[];
  stockItems: StockItem[];
  storedStockSkus: StockItem[];
  stockUsageLogs: StockUsageLog[];
  expenseCategories: StockExpenseCategory[];
  staffList: StaffMember[];
  onOpenManageCategories: () => void;
  onSaveExpense: (payload: {
    entryType: ExpenseEntryType;
    direction?: 'in' | 'out';
    category: string;
    itemName: string;
    qty: number;
    unit: string;
    unitPrice: number;
    total: number;
    purchaseDate: string;
    paymentMode: string;
    notes: string;
    employeeName?: string;
    salaryType?: string;
    personName?: string;
    purpose?: string;
    stockItemId?: string;
  }) => void;
  onEditExpense: (exp: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onRecordUsage: (stockItemId: string, qtyUsed: number, note: string, date: string) => void;
  onQuickUseOne: (item: StockItem) => void;
  onUpdateMinAlert: (item: StockItem, nextMin: number) => void;
  onDeleteStockSku: (itemId: string) => void;
  onExportCsv: () => void;
  onGoHistory: () => void;
}

function getTodayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDateTimeShort(iso: string): string {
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

export default function ExpensesBillingView({
  curr,
  subMode,
  setSubMode,
  preselectedUsageItemId,
  clearPreselectedUsageItem,
  filteredExpenses,
  stockItems,
  storedStockSkus,
  stockUsageLogs,
  expenseCategories,
  staffList,
  onOpenManageCategories,
  onSaveExpense,
  onEditExpense,
  onDeleteExpense,
  onRecordUsage,
  onQuickUseOne,
  onUpdateMinAlert,
  onDeleteStockSku,
  onExportCsv,
  onGoHistory,
}: ExpensesBillingViewProps) {
  // ── Left Form State: + Expenses ──
  const [entryType, setEntryType] = useState<ExpenseEntryType>('stock');
  const [category, setCategory] = useState<string>(
    () => expenseCategories[0]?.name || 'Vegetables'
  );
  const [itemName, setItemName] = useState('');
  const [qtyStr, setQtyStr] = useState('0');
  const [unit, setUnit] = useState('Kg');
  const [rateStr, setRateStr] = useState('');
  const [totalStr, setTotalStr] = useState('');
  const [lastEditedField, setLastEditedField] = useState<'rate' | 'total'>('rate');
  const [purchaseDate, setPurchaseDate] = useState(getTodayDateStr);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [notes, setNotes] = useState('');

  // Salary Form State
  const [employeeName, setEmployeeName] = useState(
    () => staffList[0]?.name || 'Admin Manager (Store Owner)'
  );
  const [salaryType, setSalaryType] = useState('Salary Credit');
  const [salaryAmountStr, setSalaryAmountStr] = useState('');
  const [salaryPaymentMode, setSalaryPaymentMode] = useState('Supplier Credit');

  // Person / Amount Form State
  const [personDirection, setPersonDirection] = useState<'in' | 'out'>('in');
  const [personName, setPersonName] = useState('');
  const [personPurpose, setPersonPurpose] = useState('');
  const [personAmountStr, setPersonAmountStr] = useState('');

  // Right Tabs inside + Expenses mode
  const [rightExpTab, setRightExpTab] = useState<'history' | 'stock-overview' | 'report'>(
    'history'
  );
  const [showAllTimeStock, setShowAllTimeStock] = useState(false);

  // ── Left Form State: Stock Usage Billing ──
  const [usageItemQuery, setUsageItemQuery] = useState<string | null>(null);
  const [selectedUsageId, setSelectedUsageId] = useState<string>('');
  const [usageQtyStr, setUsageQtyStr] = useState('1');
  const [usageDate, setUsageDate] = useState(getTodayDateStr);
  const [usageNote, setUsageNote] = useState('');
  const [usageDropdownOpen, setUsageDropdownOpen] = useState(false);
  const [rightUsageTab, setRightUsageTab] = useState<'all' | 'low' | 'used'>('all');

  const effectiveCategory = useMemo(() => {
    if (expenseCategories.some((c) => c.name === category)) return category;
    return expenseCategories[0]?.name || 'Vegetables';
  }, [expenseCategories, category]);

  const effectiveUsageId = useMemo(() => {
    if (
      preselectedUsageItemId &&
      storedStockSkus.some((s) => s.id === preselectedUsageItemId)
    ) {
      return preselectedUsageItemId;
    }
    if (selectedUsageId && storedStockSkus.some((s) => s.id === selectedUsageId)) {
      return selectedUsageId;
    }
    const firstAvail =
      storedStockSkus.find((s) => s.currentStock > 0) || storedStockSkus[0];
    return firstAvail?.id || '';
  }, [preselectedUsageItemId, selectedUsageId, storedStockSkus]);

  const activeUsageSku = useMemo(() => {
    return storedStockSkus.find((s) => s.id === effectiveUsageId) || null;
  }, [storedStockSkus, effectiveUsageId]);

  const displayedUsageInput =
    usageItemQuery !== null ? usageItemQuery : activeUsageSku?.name || '';

  const lowStockSkus = useMemo(
    () => storedStockSkus.filter((s) => s.currentStock <= s.minStock),
    [storedStockSkus]
  );

  // Bidirectional calculation for Stock Item form
  const numericQty = Math.max(0, parseFloat(qtyStr) || 0);
  const numericRate = Math.max(0, parseFloat(rateStr) || 0);
  const numericTotal = Math.max(0, parseFloat(totalStr) || 0);

  const handleQtyChange = (nextStr: string) => {
    setQtyStr(nextStr);
    const q = Math.max(0, parseFloat(nextStr) || 0);
    if (lastEditedField === 'rate' && numericRate > 0) {
      setTotalStr(q > 0 ? String(roundCurrency(q * numericRate)) : '');
    } else if (lastEditedField === 'total' && numericTotal > 0 && q > 0) {
      setRateStr(String(roundCurrency(numericTotal / q)));
    }
  };

  const handleRateChange = (nextStr: string) => {
    setLastEditedField('rate');
    setRateStr(nextStr);
    const r = Math.max(0, parseFloat(nextStr) || 0);
    if (numericQty > 0 && r > 0) {
      setTotalStr(String(roundCurrency(numericQty * r)));
    } else if (!nextStr) {
      setTotalStr('');
    }
  };

  const handleTotalChange = (nextStr: string) => {
    setLastEditedField('total');
    setTotalStr(nextStr);
    const t = Math.max(0, parseFloat(nextStr) || 0);
    if (numericQty > 0 && t > 0) {
      setRateStr(String(roundCurrency(t / numericQty)));
    } else if (!nextStr) {
      setRateStr('');
    }
  };

  const handleStockNameChange = (val: string) => {
    setItemName(val);
    const matched = stockItems.find(
      (s) => s.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setCategory(matched.category);
      setUnit(matched.unit);
      if (matched.unitCost > 0 && !rateStr) {
        setRateStr(String(matched.unitCost));
        if (numericQty > 0) {
          setTotalStr(String(roundCurrency(numericQty * matched.unitCost)));
        }
      }
    }
  };

  const handleSubmitExpense = () => {
    if (entryType === 'stock') {
      const cleanName = itemName.trim();
      const qty = Math.max(0, parseFloat(qtyStr) || 0);
      const total =
        numericTotal > 0 ? numericTotal : roundCurrency(qty * numericRate);
      const rate =
        numericRate > 0 ? numericRate : qty > 0 ? roundCurrency(total / qty) : 0;
      if (!cleanName || qty <= 0) return;

      const matched = stockItems.find(
        (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      onSaveExpense({
        entryType: 'stock',
        category: effectiveCategory,
        itemName: cleanName,
        qty,
        unit,
        unitPrice: rate,
        total,
        purchaseDate,
        paymentMode,
        notes,
        stockItemId: matched?.id,
      });
      setItemName('');
      setQtyStr('0');
      setRateStr('');
      setTotalStr('');
      setNotes('');
      return;
    }

    if (entryType === 'salary') {
      const amt = Math.max(0, parseFloat(salaryAmountStr) || 0);
      if (!employeeName.trim() || amt <= 0) return;
      onSaveExpense({
        entryType: 'salary',
        category: 'Employee Salary',
        itemName: `${employeeName.trim()} — ${salaryType}`,
        qty: 1,
        unit: 'Direct',
        unitPrice: amt,
        total: amt,
        purchaseDate,
        paymentMode: salaryPaymentMode,
        notes: notes || `${salaryType} (${salaryPaymentMode})`,
        employeeName: employeeName.trim(),
        salaryType,
      });
      setSalaryAmountStr('');
      setNotes('');
      return;
    }

    const pAmt = Math.max(0, parseFloat(personAmountStr) || 0);
    if (!personName.trim() || pAmt <= 0) return;
    onSaveExpense({
      entryType: 'person',
      direction: personDirection,
      category: personDirection === 'in' ? 'Money In' : 'Person / Expense',
      itemName: `${personName.trim()}${personPurpose.trim() ? ` — ${personPurpose.trim()}` : ''}`,
      qty: 1,
      unit: 'Manual',
      unitPrice: pAmt,
      total: pAmt,
      purchaseDate,
      paymentMode,
      notes,
      personName: personName.trim(),
      purpose: personPurpose.trim(),
    });
    setPersonName('');
    setPersonPurpose('');
    setPersonAmountStr('');
    setNotes('');
  };

  // Right Stock Overview items in + Expenses mode (respects active period + search unless Show All-Time is toggled)
  const stockOverviewRows = useMemo(() => {
    if (showAllTimeStock) return storedStockSkus;
    const activeIds = new Set<string>();
    filteredExpenses.forEach((e) => {
      e.items.forEach((ln) => {
        if (ln.stockItemId) activeIds.add(ln.stockItemId);
      });
    });
    stockUsageLogs.forEach((l) => {
      if (l.stockItemId) activeIds.add(l.stockItemId);
    });
    return storedStockSkus.filter((s) => activeIds.has(s.id));
  }, [showAllTimeStock, storedStockSkus, filteredExpenses, stockUsageLogs]);

  // Expense Report category summary
  const categoryReport = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    let grand = 0;
    filteredExpenses.forEach((e) => {
      const cat = e.category || e.items[0]?.category || 'Other';
      const amt = Number(e.grandTotal) || 0;
      grand = roundCurrency(grand + amt);
      const prev = map.get(cat) || { amount: 0, count: 0 };
      map.set(cat, { amount: roundCurrency(prev.amount + amt), count: prev.count + 1 });
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({
        name,
        amount: d.amount,
        count: d.count,
        pct: grand > 0 ? Math.round((d.amount / grand) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  // Active SKU already resolved above; filter suggestions from displayed query
  const usageFilterSuggestions = useMemo(() => {
    const q = (usageItemQuery ?? '').trim().toLowerCase();
    return storedStockSkus.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [storedStockSkus, usageItemQuery]);

  const parsedUsageQty = Math.max(0, parseFloat(usageQtyStr) || 0);
  const clampedUsageQty = activeUsageSku
    ? Math.min(parsedUsageQty, activeUsageSku.currentStock)
    : parsedUsageQty;
  const usageValueAmt = activeUsageSku
    ? roundCurrency(clampedUsageQty * (Number(activeUsageSku.unitCost) || 0))
    : 0;
  const skuPurchasedTotal = activeUsageSku
    ? roundCurrency(
        Number(
          activeUsageSku.purchasedTotal ??
            activeUsageSku.currentStock + (Number(activeUsageSku.usedTotal) || 0)
        ) || 0
      )
    : 0;
  const skuUsedBefore = activeUsageSku ? roundCurrency(Number(activeUsageSku.usedTotal) || 0) : 0;
  const skuUsedAfter = roundCurrency(skuUsedBefore + clampedUsageQty);
  const skuRemainingAfter = activeUsageSku
    ? Math.max(0, roundCurrency(activeUsageSku.currentStock - clampedUsageQty))
    : 0;

  const usageLogsOnly = useMemo(
    () => stockUsageLogs.filter((l) => l.type === 'use'),
    [stockUsageLogs]
  );

  const displayedUsageTableSkus =
    rightUsageTab === 'low' ? lowStockSkus : storedStockSkus;

  const handleJumpRestock = (sku: StockItem) => {
    setSubMode('expenses');
    setEntryType('stock');
    setCategory(sku.category);
    setItemName(sku.name);
    setUnit(sku.unit);
    setRateStr(sku.unitCost > 0 ? String(sku.unitCost) : '');
    setQtyStr('5');
    if (sku.unitCost > 0) {
      setTotalStr(String(roundCurrency(5 * sku.unitCost)));
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Sub-Mode Banner (+ Expenses vs Billing [N Low]) */}
      <div className="rounded-2xl bg-white border border-rose-200/80 px-4 py-3 shadow-[0_4px_16px_rgba(220,9,20,0.04)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-[#DC0914] flex items-center justify-center shrink-0">
            {subMode === 'expenses' ? <Wallet size={19} /> : <Boxes size={19} />}
          </div>
          <div>
            <h2 className="text-sm font-black text-[#1B1717]">
              {subMode === 'expenses'
                ? 'Stock Expense Entry & History'
                : 'Stock Usage Billing & Low Stock Monitor'}
            </h2>
            <p className="text-[11px] font-semibold text-gray-500">
              {subMode === 'expenses'
                ? 'Add purchased stock items to automatically update inventory'
                : 'Select stored stock item & enter used quantity to calculate used and remaining stock'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode('expenses')}
            className={`h-9 px-4 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              subMode === 'expenses'
                ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-[0_4px_12px_rgba(220,9,20,0.28)]'
                : 'bg-rose-50/70 hover:bg-rose-100 text-[#1B1717] border border-rose-200/80'
            }`}
          >
            <Plus size={14} strokeWidth={3} />
            <span>Expenses</span>
          </button>

          <button
            type="button"
            onClick={() => setSubMode('usage-billing')}
            className={`h-9 px-4 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer ${
              subMode === 'usage-billing'
                ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-[0_4px_12px_rgba(220,9,20,0.28)]'
                : 'bg-rose-50/70 hover:bg-rose-100 text-[#1B1717] border border-rose-200/80'
            }`}
          >
            <Boxes size={14} />
            <span>Billing</span>
            {lowStockSkus.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#5C3100] text-[10px] font-black leading-none">
                {lowStockSkus.length} Low
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ══════════════ SUB-MODE A: + EXPENSES (Add New Expense + History/Stock/Report) ══════════════ */}
      {subMode === 'expenses' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left 4 Cols: Add New Expense */}
          <section className="xl:col-span-4 rounded-3xl bg-white border border-rose-200/80 shadow-[0_12px_32px_rgba(220,9,20,0.08)] overflow-hidden">
            <div className="bg-gradient-to-r from-[#DF0E1B] via-[#C90915] to-[#B00610] px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Plus size={14} strokeWidth={3} />
                </div>
                <h3 className="text-sm font-black tracking-tight">Add New Expense</h3>
              </div>
              <ArrowRight size={15} className="text-white/80" />
            </div>

            <div className="p-4 space-y-3.5">
              {/* 3-Mode Selector */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-rose-50/75 border border-rose-200/70">
                {(
                  [
                    { id: 'stock', label: 'Stock Item' },
                    { id: 'salary', label: 'Employee Salary' },
                    { id: 'person', label: 'Person / Amount' },
                  ] as const
                ).map((t) => {
                  const active = entryType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEntryType(t.id)}
                      className={`py-2 px-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#DC0914] to-[#B00610] text-white shadow-xs'
                          : 'text-gray-600 hover:text-[#DC0914]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {entryType === 'stock' && (
                <>
                  <datalist id="bk-stock-name-autocomplete">
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-extrabold text-gray-700">
                          Category *
                        </label>
                        <button
                          type="button"
                          onClick={onOpenManageCategories}
                          className="px-1.5 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#DC0914] text-[10px] font-black inline-flex items-center gap-0.5 transition cursor-pointer"
                        >
                          <Tag size={10} />
                          <span>Manage</span>
                        </button>
                      </div>
                      <select
                        value={effectiveCategory}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        {expenseCategories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.icon} {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Item Name *
                      </label>
                      <input
                        type="text"
                        list="bk-stock-name-autocomplete"
                        value={itemName}
                        onChange={(e) => handleStockNameChange(e.target.value)}
                        placeholder="e.g. Chicken, Oil, Onion..."
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold text-[#1B1717] outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Quantity *
                      </label>
                      <div className="flex items-center gap-1">
                        <div className="flex-1 h-9.5 rounded-xl border border-amber-200/90 bg-white flex items-center overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              handleQtyChange(String(Math.max(0, roundCurrency(numericQty - 1))))
                            }
                            className="w-7 h-full flex items-center justify-center text-gray-500 hover:bg-rose-50 hover:text-[#DC0914] cursor-pointer"
                          >
                            <Minus size={12} />
                          </button>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={qtyStr}
                            onChange={(e) => handleQtyChange(e.target.value)}
                            className="w-full text-center text-xs font-black text-[#1B1717] outline-none tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleQtyChange(String(roundCurrency(numericQty + 1)))
                            }
                            className="w-7 h-full flex items-center justify-center text-gray-500 hover:bg-rose-50 hover:text-[#DC0914] cursor-pointer"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <select
                          value={unit}
                          onChange={(e) => setUnit(e.target.value)}
                          className="h-9.5 px-2 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                        >
                          {STOCK_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Rate per Unit ({curr})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={rateStr}
                        onChange={(e) => handleRateChange(e.target.value)}
                        placeholder="Auto or enter rate"
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold text-[#1B1717] outline-none focus:border-[#DC0914] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Total Amount ({curr}){' '}
                        <span className="text-[10px] font-semibold text-gray-400">
                          (calculates rate)
                        </span>
                      </label>
                      <div className="h-10 px-3 rounded-xl bg-gradient-to-r from-[#FFE7EB] to-[#FFD8E0] border border-rose-200 flex items-center gap-1.5">
                        <span className="text-sm">
                          {getExpenseCategoryEmoji(effectiveCategory, expenseCategories)}
                        </span>
                        <span className="text-xs font-black text-[#C90915]">{curr}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={totalStr}
                          onChange={(e) => handleTotalChange(e.target.value)}
                          placeholder="0"
                          className="w-full bg-transparent text-right text-sm font-black text-[#C90915] outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Card">Card</option>
                        <option value="Supplier Credit">Supplier Credit</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Fresh stock / market"
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold text-[#1B1717] outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>
                </>
              )}

              {entryType === 'salary' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Select Employee *
                      </label>
                      <select
                        value={employeeName}
                        onChange={(e) => setEmployeeName(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        {staffList.map((st) => (
                          <option key={st.id} value={`${st.name} (${st.role})`}>
                            {st.name} ({st.role})
                          </option>
                        ))}
                        {staffList.length === 0 && (
                          <option value="Admin Manager (Store Owner)">
                            Admin Manager (Store Owner)
                          </option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Salary Type *
                      </label>
                      <select
                        value={salaryType}
                        onChange={(e) => setSalaryType(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        <option value="Salary Credit">Salary Credit</option>
                        <option value="Monthly Salary">Monthly Salary</option>
                        <option value="Weekly Wage">Weekly Wage</option>
                        <option value="Advance">Advance</option>
                        <option value="Bonus">Bonus</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                      Salary Amount ({curr}) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={salaryAmountStr}
                      onChange={(e) => setSalaryAmountStr(e.target.value)}
                      placeholder="3000"
                      className="w-full h-10 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-black text-[#1B1717] outline-none focus:border-[#DC0914] tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Total Amount ({curr})
                      </label>
                      <div className="h-10 px-3 rounded-xl bg-gradient-to-r from-[#FFE7EB] to-[#FFD8E0] border border-rose-200 flex items-center justify-between">
                        <span className="text-sm">💼</span>
                        <span className="text-sm font-black text-[#C90915] tabular-nums">
                          {curr}
                          {formatShortAmount(parseFloat(salaryAmountStr) || 0)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={salaryPaymentMode}
                        onChange={(e) => setSalaryPaymentMode(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        <option value="Supplier Credit">Supplier Credit</option>
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Fresh stock / market"
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold text-[#1B1717] outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>
                </>
              )}

              {entryType === 'person' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPersonDirection('in')}
                      className={`h-9 rounded-xl text-[11.5px] font-black border transition cursor-pointer ${
                        personDirection === 'in'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      + Person Gave Me (In)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPersonDirection('out')}
                      className={`h-9 rounded-xl text-[11.5px] font-black border transition cursor-pointer ${
                        personDirection === 'out'
                          ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                          : 'bg-white text-gray-700 border-amber-200 hover:bg-rose-50'
                      }`}
                    >
                      - Paid / Expense (Out)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Person / Party Name *
                      </label>
                      <input
                        type="text"
                        value={personName}
                        onChange={(e) => setPersonName(e.target.value)}
                        placeholder="e.g. Ramesh, Owner..."
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold outline-none focus:border-[#DC0914]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Purpose / Title *
                      </label>
                      <input
                        type="text"
                        value={personPurpose}
                        onChange={(e) => setPersonPurpose(e.target.value)}
                        placeholder="e.g. Hand Cash, Rent..."
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                      Manual Amount ({curr}) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={personAmountStr}
                      onChange={(e) => setPersonAmountStr(e.target.value)}
                      placeholder="Enter amount..."
                      className="w-full h-10 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-black outline-none focus:border-[#DC0914] tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        {personDirection === 'in'
                          ? `Received Amount (${curr})`
                          : `Paid Amount (${curr})`}
                      </label>
                      <div
                        className={`h-10 px-3 rounded-xl border flex items-center justify-between ${
                          personDirection === 'in'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-rose-50 border-rose-200 text-[#C90915]'
                        }`}
                      >
                        <span className="text-sm">💰</span>
                        <span className="text-sm font-black tabular-nums">
                          {personDirection === 'in' ? '+' : '-'}
                          {curr}
                          {formatShortAmount(parseFloat(personAmountStr) || 0)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value)}
                        className="w-full h-9.5 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold outline-none focus:border-[#DC0914] cursor-pointer"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Card">Card</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                        Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Fresh stock / market"
                        className="w-full h-9.5 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold outline-none focus:border-[#DC0914]"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Save Footer Button */}
              <div className="pt-1 flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <ShoppingBasket size={17} />
                </div>
                <button
                  type="button"
                  onClick={handleSubmitExpense}
                  className="btn-sheen flex-1 h-10 px-4 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#B00610] hover:brightness-110 text-white text-xs font-black flex items-center justify-between shadow-[0_6px_16px_rgba(220,9,20,0.3)] cursor-pointer transition active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2">
                    <Save size={14} />
                    <span>Save Expense</span>
                  </span>
                  <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                    <ArrowRight size={13} />
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* Right 8 Cols: Tabbed Workspace (Stock & Expense History | Stock Overview | Expense Report) */}
          <section className="xl:col-span-8 rounded-3xl bg-white border border-rose-200/80 p-4 sm:p-5 shadow-[0_10px_28px_rgba(220,9,20,0.06)] flex flex-col min-w-0">
            {/* Top Tab Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-rose-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRightExpTab('history')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightExpTab === 'history'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <BarChart3 size={13} />
                  <span>Stock &amp; Expense History</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRightExpTab('stock-overview')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightExpTab === 'stock-overview'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <Boxes size={13} />
                  <span>Stock Overview</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRightExpTab('report')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightExpTab === 'report'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <FileSpreadsheet size={13} />
                  <span>Expense Report</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onGoHistory}
                className="h-8 px-3 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-[#DC0914] text-[11px] font-black flex items-center gap-1 transition cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {/* Tab 1: Stock & Expense History */}
            {rightExpTab === 'history' && (
              <div className="pt-3 overflow-x-auto">
                {filteredExpenses.length === 0 ? (
                  <div className="py-16 text-center text-gray-400">
                    <p className="text-xs font-bold">
                      No expenses recorded yet. Enter an expense on the left to start!
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-xs border-collapse min-w-[680px]">
                    <thead>
                      <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                        <th className="py-2.5 px-2 text-left">DATE</th>
                        <th className="py-2.5 px-2 text-left">ITEM</th>
                        <th className="py-2.5 px-2 text-left">CATEGORY</th>
                        <th className="py-2.5 px-2 text-center">QTY</th>
                        <th className="py-2.5 px-2 text-center">RATE</th>
                        <th className="py-2.5 px-2 text-right">TOTAL</th>
                        <th className="py-2.5 px-2 text-center">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100/70">
                      {filteredExpenses.slice(0, 10).map((exp) => {
                        const first = exp.items[0];
                        const catLabel =
                          exp.category || first?.category || 'Other';
                        const isSalary = exp.entryType === 'salary';
                        const isPersonIn =
                          exp.entryType === 'person' && exp.direction === 'in';
                        return (
                          <tr key={exp.id} className="hover:bg-[#FFF9FA] transition-colors">
                            <td className="py-2.5 px-2 text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                              {formatDateTimeShort(exp.createdAt)}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-sm shrink-0 select-none">
                                  {getStockItemEmoji(
                                    first?.name || exp.personName || '',
                                    catLabel,
                                    expenseCategories
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-extrabold text-[#1B1717] truncate max-w-[175px]">
                                    {first?.name || exp.personName || 'Expense'}
                                  </p>
                                  {exp.notes && (
                                    <p className="text-[10px] font-semibold text-gray-400 truncate max-w-[175px]">
                                      {exp.notes}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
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
                            <td className="py-2.5 px-2 text-center font-extrabold text-[#1B1717] tabular-nums whitespace-nowrap">
                              {isSalary
                                ? 'Direct'
                                : exp.entryType === 'person'
                                  ? 'Manual'
                                  : first
                                    ? `${first.qty} ${first.unit}`
                                    : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-center font-bold text-gray-500 tabular-nums whitespace-nowrap">
                              {isSalary
                                ? exp.paymentMode || 'Credit'
                                : exp.entryType === 'person'
                                  ? 'Direct'
                                  : first
                                    ? `${curr}${formatShortAmount(first.unitPrice)}`
                                    : '—'}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-black tabular-nums whitespace-nowrap ${
                                isPersonIn ? 'text-emerald-600' : 'text-[#DC0914]'
                              }`}
                            >
                              {isPersonIn ? '+' : ''}
                              {curr}
                              {formatShortAmount(exp.grandTotal)}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditExpense(exp)}
                                  className="w-7 h-7 rounded-lg border border-amber-200 bg-amber-50/60 hover:bg-amber-100 text-amber-700 inline-flex items-center justify-center transition cursor-pointer"
                                  title="Edit expense"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteExpense(exp.id)}
                                  className="w-7 h-7 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-[#DC0914] text-[#DC0914] hover:text-white inline-flex items-center justify-center transition cursor-pointer"
                                  title="Delete expense"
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

            {/* Tab 2: Stock Overview inside + Expenses */}
            {rightExpTab === 'stock-overview' && (
              <div className="pt-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-500">
                    Showing stored kitchen stock ({stockOverviewRows.length} items)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllTimeStock((v) => !v)}
                    className="text-[#DC0914] font-black hover:underline cursor-pointer"
                  >
                    {showAllTimeStock
                      ? 'Show Period Stock'
                      : `Show All-Time Stock (${storedStockSkus.length})`}
                  </button>
                </div>

                {stockOverviewRows.length === 0 ? (
                  <div className="py-12 text-center text-gray-400">
                    <p className="text-xs font-bold">
                      No stored stock items yet. Save a Stock Item expense on the left!
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse min-w-[600px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                          <th className="py-2 px-2 text-left">ITEM</th>
                          <th className="py-2 px-2 text-center">PURCHASED</th>
                          <th className="py-2 px-2 text-center">USED</th>
                          <th className="py-2 px-2 text-left">REMAINING</th>
                          <th className="py-2 px-2 text-center">STATUS</th>
                          <th className="py-2 px-2 text-right">QUICK USE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100/70">
                        {stockOverviewRows.map((item) => {
                          const used = roundCurrency(Number(item.usedTotal) || 0);
                          const purchased = roundCurrency(
                            Number(item.purchasedTotal ?? item.currentStock + used) || 0
                          );
                          const remVal = roundCurrency(item.currentStock * item.unitCost);
                          const isOut = item.currentStock <= 0;
                          const isLow = !isOut && item.currentStock <= item.minStock;
                          return (
                            <tr key={item.id} className="hover:bg-[#FFF9FA]">
                              <td className="py-2.5 px-2 font-extrabold text-[#1B1717]">
                                <span className="inline-flex items-center gap-2">
                                  <span>
                                    {getExpenseCategoryEmoji(
                                      item.category,
                                      expenseCategories
                                    )}
                                  </span>
                                  <span>{item.name}</span>
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-center font-extrabold tabular-nums">
                                {purchased} {item.unit}
                              </td>
                              <td className="py-2.5 px-2 text-center font-semibold text-gray-500 tabular-nums">
                                {used} {item.unit}
                              </td>
                              <td
                                className={`py-2.5 px-2 font-black tabular-nums ${
                                  isOut
                                    ? 'text-[#DC0914]'
                                    : isLow
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {item.currentStock} {item.unit} ({curr}
                                {formatShortAmount(remVal)})
                              </td>
                              <td className="py-2.5 px-2 text-center">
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
                              <td className="py-2.5 px-2 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={item.currentStock <= 0}
                                    onClick={() => onQuickUseOne(item)}
                                    className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-[#DC0914] text-[#DC0914] hover:text-white disabled:opacity-35 text-[10.5px] font-black transition cursor-pointer"
                                  >
                                    -1 {item.unit}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteStockSku(item.id)}
                                    className="w-7 h-7 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-gray-400 hover:text-[#DC0914] inline-flex items-center justify-center transition cursor-pointer"
                                    title="Remove stock item"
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
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Expense Report */}
            {rightExpTab === 'report' && (
              <div className="pt-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-black text-[#1B1717]">
                    Category Spend Breakdown ({filteredExpenses.length} entries)
                  </h4>
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="h-8 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Export CSV</span>
                  </button>
                </div>

                {categoryReport.length === 0 ? (
                  <p className="py-12 text-center text-xs font-semibold text-gray-400">
                    No category expenses in this date range.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {categoryReport.map((cat) => (
                      <div
                        key={cat.name}
                        className="rounded-2xl border border-rose-100 bg-[#FFFCFC] px-3.5 py-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-[#1B1717] flex items-center gap-1.5">
                            <span>
                              {getExpenseCategoryEmoji(cat.name, expenseCategories)}
                            </span>
                            <span>{cat.name}</span>
                            <span className="text-[10.5px] font-semibold text-gray-400">
                              ({cat.count} bills)
                            </span>
                          </span>
                          <span className="font-black text-[#DC0914] tabular-nums">
                            {curr}
                            {formatShortAmount(cat.amount)} ({cat.pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-rose-100/75 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#DC0914] via-[#EF4444] to-[#F59E0B] transition-all duration-500"
                            style={{ width: `${Math.max(cat.pct, 4)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ══════════════ SUB-MODE B: BILLING (Stock Usage Billing & Low Stock Monitor) ══════════════ */}
      {subMode === 'usage-billing' && (
        <div className="space-y-3.5">
          {/* Low Stock Alert Strip */}
          {lowStockSkus.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-[#FFF1F3] to-[#FFE7EB] px-4 py-2.5 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#C90915]">
                <AlertTriangle size={14} />
                <span>Low Stock Alert ({lowStockSkus.length}):</span>
              </span>
              {lowStockSkus.map((sku) => (
                <button
                  key={sku.id}
                  type="button"
                  onClick={() => handleJumpRestock(sku)}
                  className="px-3 py-1 rounded-full bg-white hover:bg-[#DC0914] hover:text-white border border-rose-200 text-xs font-extrabold text-[#1B1717] inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer group"
                >
                  <span>{getExpenseCategoryEmoji(sku.category, expenseCategories)}</span>
                  <span>
                    {sku.name}: {sku.currentStock} {sku.unit}
                  </span>
                  <span className="text-[#DC0914] group-hover:text-white font-black">
                    + Restock
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left 4 Cols: Stock Usage Billing Form */}
            <section className="xl:col-span-4 rounded-3xl bg-white border border-rose-200/80 shadow-[0_12px_32px_rgba(220,9,20,0.08)] overflow-hidden">
              <div className="bg-gradient-to-r from-[#DF0E1B] via-[#C90915] to-[#B00610] px-4 py-3 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Boxes size={17} />
                  <h3 className="text-sm font-black tracking-tight">Stock Usage Billing</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10.5px] font-black">
                  {storedStockSkus.length} Stock SKUs
                </span>
              </div>

              <div className="p-4 space-y-3.5">
                {storedStockSkus.length === 0 ? (
                  <div className="py-8 text-center space-y-2.5">
                    <Package size={28} className="mx-auto text-rose-300" />
                    <p className="text-xs font-bold text-gray-600">
                      No stored stock items available yet.
                    </p>
                    <p className="text-[11px] text-gray-400">
                      Add stock item expenses first — they will automatically appear here for manual daily usage deduction.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubMode('expenses')}
                      className="px-4 py-2 rounded-xl bg-[#DC0914] text-white text-xs font-black cursor-pointer"
                    >
                      + Add Stock Item Expense
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Stock Item Name Combobox */}
                    <div className="relative">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-extrabold text-gray-700">
                          Stock Item Name *
                        </label>
                        {activeUsageSku && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              activeUsageSku.currentStock <= activeUsageSku.minStock
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {activeUsageSku.currentStock} {activeUsageSku.unit} left
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={displayedUsageInput}
                          onFocus={() => setUsageDropdownOpen(true)}
                          onBlur={() => setTimeout(() => setUsageDropdownOpen(false), 180)}
                          onChange={(e) => {
                            const val = e.target.value;
                            clearPreselectedUsageItem?.();
                            setUsageItemQuery(val);
                            setUsageDropdownOpen(true);
                            const exact = storedStockSkus.find(
                              (s) => s.name.trim().toLowerCase() === val.trim().toLowerCase()
                            );
                            if (exact) {
                              setSelectedUsageId(exact.id);
                              setUsageItemQuery(null);
                            }
                          }}
                          placeholder="Select or search stored stock item..."
                          className="w-full h-10 pl-3 pr-8 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold text-[#1B1717] outline-none focus:border-[#DC0914]"
                        />
                        {displayedUsageInput && (
                          <button
                            type="button"
                            onClick={() => {
                              clearPreselectedUsageItem?.();
                              setUsageItemQuery('');
                              setSelectedUsageId('');
                              setUsageDropdownOpen(true);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#DC0914] cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {usageDropdownOpen && usageFilterSuggestions.length > 0 && (
                        <div className="absolute left-0 right-0 mt-1 rounded-xl bg-white border border-rose-200 shadow-xl z-40 max-h-48 overflow-y-auto py-1">
                          {usageFilterSuggestions.map((sku) => (
                            <button
                              key={sku.id}
                              type="button"
                              onMouseDown={() => {
                                clearPreselectedUsageItem?.();
                                setSelectedUsageId(sku.id);
                                setUsageItemQuery(null);
                                setUsageQtyStr(sku.currentStock >= 1 ? '1' : String(sku.currentStock));
                                setUsageDropdownOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-rose-50 cursor-pointer"
                            >
                              <span className="font-extrabold text-[#1B1717] flex items-center gap-1.5">
                                <span>
                                  {getExpenseCategoryEmoji(sku.category, expenseCategories)}
                                </span>
                                <span>{sku.name}</span>
                              </span>
                              <span
                                className={`text-[11px] font-black tabular-nums ${
                                  sku.currentStock <= 0
                                    ? 'text-[#DC0914]'
                                    : sku.currentStock <= sku.minStock
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {sku.currentStock} {sku.unit} left
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Used Quantity + Used Value */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                          Used Quantity *
                        </label>
                        <div className="flex items-center gap-1">
                          <div className="flex-1 h-10 rounded-xl border border-amber-200/90 bg-white flex items-center overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                setUsageQtyStr(
                                  String(Math.max(0, roundCurrency(parsedUsageQty - 1)))
                                )
                              }
                              className="w-7 h-full flex items-center justify-center text-gray-500 hover:bg-rose-50 hover:text-[#DC0914] cursor-pointer"
                            >
                              <Minus size={12} />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={activeUsageSku ? activeUsageSku.currentStock : undefined}
                              step="any"
                              value={usageQtyStr}
                              onChange={(e) => setUsageQtyStr(e.target.value)}
                              className="w-full text-center text-xs font-black text-[#1B1717] outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const maxVal = activeUsageSku
                                  ? activeUsageSku.currentStock
                                  : Infinity;
                                setUsageQtyStr(
                                  String(
                                    Math.min(maxVal, roundCurrency(parsedUsageQty + 1))
                                  )
                                );
                              }}
                              className="w-7 h-full flex items-center justify-center text-gray-500 hover:bg-rose-50 hover:text-[#DC0914] cursor-pointer"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <span className="h-10 px-2.5 rounded-xl border border-amber-200/90 bg-[#FFF9FA] text-xs font-black text-[#1B1717] flex items-center">
                            {activeUsageSku?.unit || 'Kg'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                          Used Value ({curr})
                        </label>
                        <div className="h-10 px-3 rounded-xl bg-gradient-to-r from-[#FFE7EB] to-[#FFD8E0] border border-rose-200 flex items-center justify-between">
                          <span className="text-sm">
                            {activeUsageSku
                              ? getExpenseCategoryEmoji(
                                  activeUsageSku.category,
                                  expenseCategories
                                )
                              : '📦'}
                          </span>
                          <span className="text-sm font-black text-[#C90915] tabular-nums">
                            {curr}
                            {formatShortAmount(usageValueAmt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Live Stock Calculation Box */}
                    {activeUsageSku && (
                      <div className="rounded-2xl border border-amber-200/80 bg-[#FFFBF2] p-3 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-[#1B1717] flex items-center gap-1.5">
                            <span>
                              {getExpenseCategoryEmoji(
                                activeUsageSku.category,
                                expenseCategories
                              )}
                            </span>
                            <span>
                              {activeUsageSku.name} ({activeUsageSku.category})
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-gray-500">
                            Min Alert: {activeUsageSku.minStock} {activeUsageSku.unit}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-xl bg-white border border-rose-100 py-2 px-1">
                            <p className="text-[9px] font-black uppercase text-gray-400">
                              TOTAL STOCK
                            </p>
                            <p className="text-xs font-black text-[#1B1717] tabular-nums mt-0.5">
                              {skuPurchasedTotal} {activeUsageSku.unit}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#FEF7E6] border border-amber-200/80 py-2 px-1">
                            <p className="text-[9px] font-black uppercase text-amber-700">
                              TOTAL USED
                            </p>
                            <p className="text-xs font-black text-amber-900 tabular-nums mt-0.5">
                              {skuUsedAfter} {activeUsageSku.unit}
                            </p>
                          </div>
                          <div
                            className={`rounded-xl border py-2 px-1 ${
                              skuRemainingAfter <= activeUsageSku.minStock
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            }`}
                          >
                            <p className="text-[9px] font-black uppercase">REMAINING</p>
                            <p className="text-xs font-black tabular-nums mt-0.5">
                              {skuRemainingAfter} {activeUsageSku.unit}
                            </p>
                          </div>
                        </div>

                        {skuRemainingAfter <= activeUsageSku.minStock && (
                          <p className="text-[11px] font-extrabold text-[#C90915] flex items-center gap-1">
                            <AlertTriangle size={12} />
                            <span>
                              {skuRemainingAfter <= 0
                                ? 'Reaches 0 (Out of Stock)!'
                                : `Drops to Low Stock (≤ ${activeUsageSku.minStock} ${activeUsageSku.unit})!`}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Date & Note */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                          Date *
                        </label>
                        <input
                          type="date"
                          value={usageDate}
                          onChange={(e) => setUsageDate(e.target.value)}
                          className="w-full h-10 px-2.5 rounded-xl border border-amber-200/90 bg-white text-xs font-extrabold outline-none focus:border-[#DC0914]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-extrabold text-gray-700 mb-1">
                          Usage Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={usageNote}
                          onChange={(e) => setUsageNote(e.target.value)}
                          placeholder="Kitchen prep / dinner"
                          className="w-full h-10 px-3 rounded-xl border border-amber-200/90 bg-white text-xs font-bold outline-none focus:border-[#DC0914]"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!activeUsageSku || clampedUsageQty <= 0}
                      onClick={() => {
                        if (!activeUsageSku || clampedUsageQty <= 0) return;
                        onRecordUsage(
                          activeUsageSku.id,
                          clampedUsageQty,
                          usageNote || 'Daily Kitchen Usage',
                          usageDate
                        );
                        setUsageNote('');
                        setUsageQtyStr('1');
                      }}
                      className="btn-sheen w-full h-10.5 px-4 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#B00610] disabled:opacity-45 hover:brightness-110 text-white text-xs font-black flex items-center justify-between shadow-[0_6px_16px_rgba(220,9,20,0.3)] cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2">
                        <Save size={14} />
                        <span>Record Stock Usage</span>
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* Right 8 Cols: All Stocks | Low Stock | Used Stocks */}
            <section className="xl:col-span-8 rounded-3xl bg-white border border-rose-200/80 p-4 sm:p-5 shadow-[0_10px_28px_rgba(220,9,20,0.06)]">
              <div className="flex flex-wrap items-center gap-1.5 pb-3.5 border-b border-rose-100">
                <button
                  type="button"
                  onClick={() => setRightUsageTab('all')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightUsageTab === 'all'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <Boxes size={13} />
                  <span>All Stocks ({storedStockSkus.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRightUsageTab('low')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightUsageTab === 'low'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <AlertTriangle size={13} />
                  <span>Low Stock ({lowStockSkus.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRightUsageTab('used')}
                  className={`h-8.5 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    rightUsageTab === 'used'
                      ? 'bg-[#DC0914] text-white shadow-xs'
                      : 'bg-rose-50/60 hover:bg-rose-100 text-gray-700 border border-rose-200/70'
                  }`}
                >
                  <BarChart3 size={13} />
                  <span>Used Stocks ({usageLogsOnly.length})</span>
                </button>
              </div>

              {rightUsageTab === 'used' ? (
                <div className="pt-3 overflow-x-auto">
                  {usageLogsOnly.length === 0 ? (
                    <div className="py-14 text-center text-gray-400">
                      <p className="text-xs font-bold">No stock usage deductions recorded yet.</p>
                    </div>
                  ) : (
                    <table className="w-full text-xs border-collapse min-w-[600px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                          <th className="py-2 px-2 text-left">DATE &amp; TIME</th>
                          <th className="py-2 px-2 text-left">STOCK ITEM</th>
                          <th className="py-2 px-2 text-center">USED QTY</th>
                          <th className="py-2 px-2 text-center">VALUE ({curr})</th>
                          <th className="py-2 px-2 text-center">LEFT AFTER</th>
                          <th className="py-2 px-2 text-left">NOTE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100/70">
                        {usageLogsOnly.slice(0, 40).map((log) => (
                          <tr key={log.id} className="hover:bg-[#FFF9FA]">
                            <td className="py-2.5 px-2 text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                              {formatDateTimeShort(log.createdAt)}
                            </td>
                            <td className="py-2.5 px-2 font-extrabold text-[#1B1717]">
                              {log.itemName}
                            </td>
                            <td className="py-2.5 px-2 text-center font-black text-[#DC0914] tabular-nums">
                              -{log.qty} {log.unit}
                            </td>
                            <td className="py-2.5 px-2 text-center font-bold text-gray-700 tabular-nums">
                              {curr}
                              {formatShortAmount(log.totalValue || 0)}
                            </td>
                            <td className="py-2.5 px-2 text-center font-extrabold text-emerald-700 tabular-nums">
                              {log.newStock} {log.unit}
                            </td>
                            <td className="py-2.5 px-2 text-gray-600 font-medium">
                              {log.reason || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ) : (
                <div className="pt-3 overflow-x-auto">
                  {displayedUsageTableSkus.length === 0 ? (
                    <div className="py-14 text-center text-gray-400">
                      <p className="text-xs font-bold">
                        {rightUsageTab === 'low'
                          ? 'No low stock alerts right now!'
                          : 'No stored stock SKUs yet.'}
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-xs border-collapse min-w-[650px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-rose-100">
                          <th className="py-2 px-2 text-left">STOCK ITEM</th>
                          <th className="py-2 px-2 text-center">PURCHASED</th>
                          <th className="py-2 px-2 text-center">USED</th>
                          <th className="py-2 px-2 text-center">REMAINING</th>
                          <th className="py-2 px-2 text-center">MIN ALERT</th>
                          <th className="py-2 px-2 text-center">STATUS</th>
                          <th className="py-2 px-2 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100/70">
                        {displayedUsageTableSkus.map((sku) => {
                          const used = roundCurrency(Number(sku.usedTotal) || 0);
                          const purchased = roundCurrency(
                            Number(sku.purchasedTotal ?? sku.currentStock + used) || 0
                          );
                          const isOut = sku.currentStock <= 0;
                          const isLow = !isOut && sku.currentStock <= sku.minStock;
                          const isSelected = activeUsageSku?.id === sku.id;
                          return (
                            <tr
                              key={sku.id}
                              className={`transition-colors ${
                                isSelected ? 'bg-[#FFF5F6]' : 'hover:bg-[#FFF9FA]'
                              }`}
                            >
                              <td className="py-2.5 px-2">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-base shrink-0 select-none">
                                    {getStockItemEmoji(
                                      sku.name,
                                      sku.category,
                                      expenseCategories
                                    )}
                                  </span>
                                  <div>
                                    <p className="font-extrabold text-[#1B1717]">{sku.name}</p>
                                    <p className="text-[10px] font-bold text-[#DC0914] bg-rose-50 inline-block px-1.5 py-0.2 rounded">
                                      {sku.category}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center font-extrabold tabular-nums">
                                {purchased} {sku.unit}
                              </td>
                              <td className="py-2.5 px-2 text-center font-extrabold text-amber-700 tabular-nums">
                                {used} {sku.unit}
                              </td>
                              <td
                                className={`py-2.5 px-2 text-center font-black tabular-nums ${
                                  isOut
                                    ? 'text-[#DC0914]'
                                    : isLow
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {sku.currentStock} {sku.unit}
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={sku.minStock}
                                  onChange={(e) =>
                                    onUpdateMinAlert(
                                      sku,
                                      Math.max(0, parseFloat(e.target.value) || 0)
                                    )
                                  }
                                  className="w-12 h-7 text-center rounded-lg border border-amber-200 bg-white text-xs font-black outline-none focus:border-[#DC0914] tabular-nums"
                                  title="Minimum stock alert threshold"
                                />
                              </td>
                              <td className="py-2.5 px-2 text-center">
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
                              <td className="py-2.5 px-2 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      clearPreselectedUsageItem?.();
                                      setSelectedUsageId(sku.id);
                                      setUsageItemQuery(null);
                                      setUsageQtyStr(
                                        sku.currentStock >= 1
                                          ? '1'
                                          : String(sku.currentStock)
                                      );
                                    }}
                                    className="w-7 h-7 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-gray-600 hover:text-[#DC0914] inline-flex items-center justify-center transition cursor-pointer"
                                    title="Select in Stock Usage Billing"
                                  >
                                    <RotateCcw size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleJumpRestock(sku)}
                                    className="h-7 px-2.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-[#DC0914] text-[#DC0914] hover:text-white text-[10.5px] font-black transition cursor-pointer"
                                  >
                                    + Stock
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
          </div>
        </div>
      )}
    </div>
  );
}
