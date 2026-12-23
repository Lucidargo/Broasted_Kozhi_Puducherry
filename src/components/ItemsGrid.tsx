import { useState, useRef, useMemo, useEffect, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Search,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Menu,
  Check,
  Sparkles,
  Calendar,
  Clock,
  EyeOff,
  Eye,
  UtensilsCrossed,
  Package,
  Play,
  ArrowRight,
  User,
  Phone,
  ChevronDown,
  CreditCard,
  Users,
  Trash2,
  Minus,
  ArrowLeft,
  ArrowLeftRight,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getVariantIconComponent } from '../utils/variantConfig';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';
import { calculateDiscount, formatShortAmount, roundCurrency } from '../utils/paymentUtils';
import UpdateNotification from './UpdateNotification';
import ZoomControl from './ZoomControl';
import ComboOfferCard from './ComboOfferCard';
import type {
  MenuCategory,
  MenuItem,
  Order,
  PricingMode,
  TableOrderSection,
} from '../types/billing';

type GridCols = 3 | 4 | 5 | 6;

const GRID_COL_OPTIONS: Array<{
  cols: GridCols;
  label: string;
  title: string;
  viewBox: string;
  bars: Array<{ x: number; width: number; rx: number }>;
}> = [
  {
    cols: 3,
    label: '3 Cols',
    title: '3 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 2, width: 4.5, rx: 1 },
      { x: 7.75, width: 4.5, rx: 1 },
      { x: 13.5, width: 4.5, rx: 1 },
    ],
  },
  {
    cols: 4,
    label: '4 Cols',
    title: '4 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 1.5, width: 3.25, rx: 0.75 },
      { x: 6, width: 3.25, rx: 0.75 },
      { x: 10.5, width: 3.25, rx: 0.75 },
      { x: 15, width: 3.25, rx: 0.75 },
    ],
  },
  {
    cols: 5,
    label: '5 Cols',
    title: '5 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 1.5, width: 2.2, rx: 0.6 },
      { x: 5.2, width: 2.2, rx: 0.6 },
      { x: 8.9, width: 2.2, rx: 0.6 },
      { x: 12.6, width: 2.2, rx: 0.6 },
      { x: 16.3, width: 2.2, rx: 0.6 },
    ],
  },
  {
    cols: 6,
    label: '6 Cols',
    title: '6 Columns Product Grid View',
    viewBox: '0 0 22 20',
    bars: [
      { x: 1.75, width: 2, rx: 0.5 },
      { x: 5.05, width: 2, rx: 0.5 },
      { x: 8.35, width: 2, rx: 0.5 },
      { x: 11.65, width: 2, rx: 0.5 },
      { x: 14.95, width: 2, rx: 0.5 },
      { x: 18.25, width: 2, rx: 0.5 },
    ],
  },
];

const GRID_CLASSES: Record<GridCols, string> = {
  3: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-6',
  4: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 pb-6',
  5: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pb-6',
  6: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5 pb-6',
};

function LiveDateTimePill() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const weekday = now.toLocaleDateString('en-IN', { weekday: 'short' });
  const dayNum = now.toLocaleDateString('en-IN', { day: '2-digit' });
  const monthShort = now.toLocaleDateString('en-IN', { month: 'short' });
  const compactDate = `${weekday}, ${dayNum} ${monthShort}`;
  const timePart = now
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  return (
    <div
      className="hidden lg:flex items-center gap-2.5 bg-gradient-to-r from-[#fff8f0] via-[#fffdf8] to-[#fff5ea] border border-bk-gold/45 rounded-2xl px-3 py-1.5 shadow-[0_2px_10px_rgba(42,27,27,0.04)] shrink-0 select-none"
      title="Live Store Date & Time"
    >
      <Calendar size={16} className="text-[#DC0914] shrink-0" />
      <div className="leading-tight">
        <p className="text-[10.5px] font-bold text-[#7a5a4e] whitespace-nowrap leading-none">
          {compactDate}
        </p>
        <p className="text-[13px] font-black text-[#431418] tabular-nums tracking-tight whitespace-nowrap leading-none mt-1">
          {timePart}
        </p>
      </div>
    </div>
  );
}

function GridColsToggle({
  gridCols,
  onChange,
}: {
  gridCols: GridCols;
  onChange: (cols: GridCols) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-[#fdf6ea]/95 p-1 rounded-2xl border border-bk-gold/40 shadow-sm shrink-0">
      {GRID_COL_OPTIONS.map((opt) => {
        const active = gridCols === opt.cols;
        return (
          <button
            key={opt.cols}
            type="button"
            onClick={() => onChange(opt.cols)}
            title={opt.title}
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all duration-300 active:scale-95 ${
              active
                ? 'btn-sheen bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-[0_4px_12px_rgba(228,33,43,0.28)] scale-[1.02]'
                : 'text-bk-charcoal/65 hover:text-bk-charcoal hover:bg-white hover:shadow-2xs'
            }`}
          >
            <svg className="w-4 h-4 fill-current shrink-0 transition-transform duration-200" viewBox={opt.viewBox}>
              {opt.bars.map((b, i) => (
                <rect key={i} x={b.x} y="3" width={b.width} height="14" rx={b.rx} />
              ))}
            </svg>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ItemsGridProps {
  activeCategory: string;
  setActiveCategory: (catId: string) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
  onViewOrder: (order: Order) => void;
  onOpenTableManagement?: (section?: TableOrderSection) => void;
}

export default function ItemsGrid({
  activeCategory,
  setActiveCategory,
  onToggleSidebar,
  onViewOrder: _onViewOrder,
  onOpenTableManagement,
}: ItemsGridProps) {
  const {
    cart,
    addToCart,
    categories,
    cartCount,
    cartTotal,
    setIsCartOpen,
    editingOrder,
    cancelEditOrder,
    pricingModes,
    comboOffers,
    addComboToCart,
    orderType,
    requestOrderTypeSwitch,
    tables,
    selectedTableId,
    setSelectedTableId,
    heldBills,
    parcelCharge,
    parcelConfig,
    resumeHeldBill,
    deleteHeldBill,
    clearCart,
    customerName,
    customerPhone,
    orders,
    updateQty,
    activeTokenNo,
    switchHeldTable,
    convertHeldToTakeAway,
    assignDineInCustomerAndTable,
    dineInGateTrigger,
  } = useBilling();
  const itemImageMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        if (it.image) {
          map.set(it.id, it.image);
          map.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return map;
  }, [categories]);

  const { savedCustomerByPhone, savedOrderCustomers } = useMemo(() => {
    const byPhone = new Map<string, string>();
    const listMap = new Map<string, { name: string; phoneDigits: string; orderCount: number }>();
    (orders || []).forEach((o) => {
      const pDigits = String(o.customerPhone || '').replace(/\D/g, '').trim();
      const n = String(o.customerName || '').trim();
      if (pDigits && n && n.toLowerCase() !== 'walk-in customer') {
        if (!byPhone.has(pDigits)) byPhone.set(pDigits, n);
        const existing = listMap.get(pDigits);
        if (existing) {
          existing.orderCount += 1;
        } else {
          listMap.set(pDigits, { name: n, phoneDigits: pDigits, orderCount: 1 });
        }
      }
    });
    return {
      savedCustomerByPhone: byPhone,
      savedOrderCustomers: Array.from(listMap.values()),
    };
  }, [orders]);

  const [showDineInGateModal, setShowDineInGateModal] = useState(false);
  const [gateStep, setGateStep] = useState<'customer' | 'table'>('customer');
  const [gatePhone, setGatePhone] = useState('');
  const [gateName, setGateName] = useState('');
  const [gateTableId, setGateTableId] = useState<string>('');
  const [gateError, setGateError] = useState('');
  const [gateSuggestField, setGateSuggestField] = useState<'phone' | 'name' | null>(null);
  const [gateFilterQuery, setGateFilterQuery] = useState('');
  const [gateSuggestIndex, setGateSuggestIndex] = useState(-1);

  const [showHoldCustomersDropdown, setShowHoldCustomersDropdown] = useState(false);
  const [holdSearchQuery, setHoldSearchQuery] = useState('');
  const [expandedHoldCustomerId, setExpandedHoldCustomerId] = useState<string | null>(null);
  const [confirmDeleteHoldId, setConfirmDeleteHoldId] = useState<string | null>(null);
  const holdDropdownRef = useRef<HTMLDivElement | null>(null);

  const [showActiveCustomerPopover, setShowActiveCustomerPopover] = useState(false);
  const [showSwitchTablePanel, setShowSwitchTablePanel] = useState(false);
  const activeCustRef = useRef<HTMLDivElement | null>(null);

  const hasDineInCustomer = Boolean(customerPhone.trim() && customerName.trim());

  const cleanGatePhone = gatePhone.replace(/\D/g, '').trim();
  const duplicateHeldCustomer = useMemo(() => {
    if (cleanGatePhone.length < 5) return null;
    return (
      heldBills.find(
        (h) =>
          (h.customerPhone || '').replace(/\D/g, '').trim() === cleanGatePhone &&
          (!hasDineInCustomer || h.tokenNo !== activeTokenNo)
      ) || null
    );
  }, [heldBills, cleanGatePhone, hasDineInCustomer, activeTokenNo]);

  const activeHeldBill = useMemo(() => {
    if (!hasDineInCustomer) return null;
    const cleanPhone = customerPhone.trim();
    return (
      (activeTokenNo !== null && heldBills.find((h) => h.tokenNo === activeTokenNo)) ||
      heldBills.find((h) => (h.customerPhone || '').trim() === cleanPhone) ||
      null
    );
  }, [heldBills, hasDineInCustomer, activeTokenNo, customerPhone]);

  const gateFilteredCustomers = useMemo(() => {
    if (!gateSuggestField || !gateFilterQuery.trim()) return [];
    const qName = gateFilterQuery.trim().toLowerCase();
    const qDigits = gateFilterQuery.replace(/\D/g, '').trim();
    return savedOrderCustomers
      .filter((c) => {
        const isHeld = heldBills.some(
          (h) =>
            (h.customerPhone || '').replace(/\D/g, '').trim() === c.phoneDigits &&
            (!hasDineInCustomer || h.tokenNo !== activeTokenNo)
        );
        if (isHeld) return false;
        if (gateSuggestField === 'phone') {
          return qDigits ? c.phoneDigits.startsWith(qDigits) : false;
        }
        return c.name.toLowerCase().startsWith(qName);
      })
      .slice(0, 8);
  }, [
    savedOrderCustomers,
    gateSuggestField,
    gateFilterQuery,
    heldBills,
    hasDineInCustomer,
    activeTokenNo,
  ]);

  const applyGateSuggestion = (cust: { name: string; phoneDigits: string }, closeAfter = true) => {
    setGatePhone(cust.phoneDigits);
    setGateName(cust.name);
    setGateError('');
    if (closeAfter) {
      setGateSuggestField(null);
      setGateSuggestIndex(-1);
    }
  };

  const handleGateSuggestKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && gateFilteredCustomers.length > 0) {
      e.preventDefault();
      const nextIdx = gateSuggestIndex < gateFilteredCustomers.length - 1 ? gateSuggestIndex + 1 : 0;
      setGateSuggestIndex(nextIdx);
      applyGateSuggestion(gateFilteredCustomers[nextIdx], false);
      return;
    }
    if (e.key === 'ArrowUp' && gateFilteredCustomers.length > 0) {
      e.preventDefault();
      const prevIdx = gateSuggestIndex > 0 ? gateSuggestIndex - 1 : gateFilteredCustomers.length - 1;
      setGateSuggestIndex(prevIdx);
      applyGateSuggestion(gateFilteredCustomers[prevIdx], false);
      return;
    }
    if (e.key === 'Escape' && gateSuggestField) {
      e.preventDefault();
      e.stopPropagation();
      setGateSuggestField(null);
      setGateSuggestIndex(-1);
      return;
    }
    if (e.key === 'Tab' && gateSuggestField && gateFilteredCustomers.length > 0 && gateSuggestIndex >= 0) {
      setGateSuggestField(null);
      setGateSuggestIndex(-1);
      return;
    }
    if (e.key === 'Enter') {
      if (gateSuggestField && gateFilteredCustomers.length > 0 && gateSuggestIndex >= 0) {
        e.preventDefault();
        setGateSuggestField(null);
        setGateSuggestIndex(-1);
        return;
      }
      handleGateNextToTables();
    }
  };

  const openDineInGate = () => {
    setGatePhone(customerPhone.replace(/\D/g, ''));
    setGateName(customerName);
    const firstFreeTable =
      tables.find((t) => !heldBills.some((h) => h.tableId === t.id))?.id ||
      tables[0]?.id ||
      '';
    setGateTableId(selectedTableId || firstFreeTable);
    setGateError('');
    setGateSuggestField(null);
    setGateFilterQuery('');
    setGateSuggestIndex(-1);
    setGateStep('customer');
    setShowDineInGateModal(true);
  };

  const [prevGateTrigger, setPrevGateTrigger] = useState(dineInGateTrigger);
  if (dineInGateTrigger !== prevGateTrigger) {
    setPrevGateTrigger(dineInGateTrigger);
    if (dineInGateTrigger > 0) {
      openDineInGate();
    }
  }

  const handleSelectOrderMode = (mode: 'dine-in' | 'take-away') => {
    if (mode === orderType) return;
    requestOrderTypeSwitch(mode);
  };

  const guardedAddToCart = (item: MenuItem, variant: string | null, price: number) => {
    if (orderType === 'dine-in' && !hasDineInCustomer) {
      openDineInGate();
      return;
    }
    addToCart(item, variant, price);
  };

  const activeCombos = useMemo(
    () => (comboOffers || []).filter((c) => c.active),
    [comboOffers]
  );
  const [addingComboId, setAddingComboId] = useState<string | null>(null);
  const handleAddComboWithProgress = (combo: (typeof activeCombos)[number]) => {
    if (addingComboId === combo.id) return;
    if (orderType === 'dine-in' && !hasDineInCustomer) {
      openDineInGate();
      return;
    }
    setAddingComboId(combo.id);
    setTimeout(() => {
      addComboToCart(combo);
      setAddingComboId((curr) => (curr === combo.id ? null : curr));
    }, 400);
  };

  const activeTableName = useMemo(
    () => tables.find((t) => t.id === selectedTableId)?.name || 'Table 1',
    [tables, selectedTableId]
  );

  const handleGateNextToTables = () => {
    const cleanPhone = gatePhone.replace(/\D/g, '').trim();
    const cleanName = gateName.trim();
    if (cleanPhone.length < 5) {
      setGateError('Please enter a valid customer phone number before continuing.');
      return;
    }
    if (!cleanName) {
      setGateError('Please enter the customer name so orders can be tracked per table.');
      return;
    }

    // Reject duplicate phone numbers if this customer is already holding an active Dine-In order
    if (duplicateHeldCustomer) {
      setGateError(
        `${duplicateHeldCustomer.customerName || 'Guest'} (${
          duplicateHeldCustomer.customerPhone
        }) is already holding on ${duplicateHeldCustomer.tableName}. Same mobile number cannot be repeated.`
      );
      return;
    }

    setGateError('');
    setGateStep('table');
  };

  const confirmDineInWithTable = (tableIdOverride?: string) => {
    const cleanPhone = gatePhone.replace(/\D/g, '').trim();
    const cleanName = gateName.trim();
    if (cleanPhone.length < 5) {
      setGateStep('customer');
      setGateError('Please enter a valid customer phone number before adding Dine-In items.');
      return;
    }
    if (!cleanName) {
      setGateStep('customer');
      setGateError('Please enter the customer name so orders can be tracked per table.');
      return;
    }

    if (activeHeldBill && customerPhone.trim() && customerPhone.trim() !== cleanPhone) {
      clearCart();
    }
    const chosenTableId =
      tableIdOverride || gateTableId || selectedTableId || tables[0]?.id || null;
    assignDineInCustomerAndTable(cleanPhone, cleanName, chosenTableId);

    setShowDineInGateModal(false);
    setGateError('');
  };

  const filteredHoldCustomers = useMemo(() => {
    const q = holdSearchQuery.trim().toLowerCase();
    if (!q) return heldBills;
    return heldBills.filter(
      (h) =>
        (h.customerName || '').toLowerCase().includes(q) ||
        (h.customerPhone || '').toLowerCase().includes(q) ||
        h.tableName.toLowerCase().includes(q) ||
        String(h.tokenNo).includes(q) ||
        h.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [heldBills, holdSearchQuery]);
  const [showCombos, setShowCombos] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bk_show_combos') !== '0';
    } catch {
      return true;
    }
  });
  const handleToggleCombos = () => {
    setShowCombos((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('bk_show_combos', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const itemsGridScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showHoldCustomersDropdown && !showActiveCustomerPopover) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        showHoldCustomersDropdown &&
        holdDropdownRef.current &&
        !holdDropdownRef.current.contains(e.target as Node)
      ) {
        setShowHoldCustomersDropdown(false);
      }
      if (
        showActiveCustomerPopover &&
        activeCustRef.current &&
        !activeCustRef.current.contains(e.target as Node)
      ) {
        setShowActiveCustomerPopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHoldCustomersDropdown, showActiveCustomerPopover]);

  const cartQtyByItemId = useMemo(() => {
    const map: Record<string, number> = {};
    (cart || []).forEach((c) => {
      const id = c.itemId || String(c.key).split('__')[0];
      map[id] = (map[id] || 0) + (c.qty || 0);
    });
    return map;
  }, [cart]);

  const menuCategories: MenuCategory[] = categories && categories.length > 0 ? categories : [];
  const category: MenuCategory =
    menuCategories.find((c) => c.id === activeCategory) ||
    menuCategories[0] || { id: 'menu', name: 'Menu', items: [] };

  const isSearching = query.trim().length > 0;
  const searchResults = isSearching
    ? menuCategories.flatMap((cat) =>
        cat.items
          .filter((item) => item.name.toLowerCase().includes(query.toLowerCase()))
          .map((item) => ({ ...item, categoryName: cat.name }))
      )
    : [];

  const scrollCats = (dir: number) => {
    catScrollRef.current?.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  useEffect(() => {
    if (isSearching || !activeCategory) return;

    const strip = catScrollRef.current;
    if (strip) {
      const activePill = strip.querySelector<HTMLElement>(`[data-pos-cat="${activeCategory}"]`);
      if (activePill) {
        const sRect = strip.getBoundingClientRect();
        const pRect = activePill.getBoundingClientRect();
        const targetLeft =
          pRect.left - sRect.left + strip.scrollLeft + pRect.width / 2 - sRect.width / 2;
        strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      }
    }

    if (itemsGridScrollRef.current) {
      itemsGridScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeCategory, isSearching]);

  const [gridCols, setGridCols] = useState<GridCols>(() => {
    try {
      const saved = Number(localStorage.getItem('bk_pos_grid_cols'));
      return saved === 3 || saved === 4 || saved === 5 || saved === 6 ? saved : 3;
    } catch {
      return 3;
    }
  });

  const handleSetGridCols = (cols: GridCols) => {
    setGridCols(cols);
    try {
      localStorage.setItem('bk_pos_grid_cols', String(cols));
    } catch {
      // ignore
    }
  };

  const gridClass = GRID_CLASSES[gridCols] || GRID_CLASSES[3];
  const gridAnimKey = `${isSearching ? 'search' : category.id}-${gridCols}`;

  return (
    <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden animate-pos-enter bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6]">
      {editingOrder && (
        <div className="bg-[#282828] text-white px-4 py-2 border-b border-bk-gold/40 flex items-center justify-between text-xs shrink-0 animate-fadeSlideUp">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="font-extrabold text-bk-gold">
              Currently Editing Invoice {formatDisplayInvoiceNo(editingOrder.invoiceNo)}
            </span>
            <span className="text-gray-300 hidden sm:inline">
              · Adding items from menu will update this bill
            </span>
          </div>
          <button
            type="button"
            onClick={cancelEditOrder}
            className="btn-sheen bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-black text-[11px] font-black px-3 py-1 rounded-lg transition active:scale-95 shadow-sm"
          >
            Cancel Edit
          </button>
        </div>
      )}

      <div className="relative z-30 px-3 sm:px-5 pt-3 sm:pt-4 pb-3 bg-white/95 backdrop-blur-md border-b border-bk-gold/30 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 shrink-0 shadow-[0_2px_12px_rgba(42,27,27,0.03)]">
        {/* Left Side: Search + [Dine In | Take Away] + Mode Icons */}
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-2 w-[180px] sm:w-[215px]">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 sm:p-2.5 rounded-xl bg-[#282828] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/20"
            title="Open Navigation Menu"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>

          <div className="relative flex-1">
            <div
              className="relative flex items-center transition-all duration-300"
              style={{
                filter: focused ? 'drop-shadow(0 6px 18px rgba(228,33,43,0.14))' : 'none',
              }}
            >
              <span
                className="absolute left-3.5 transition-colors duration-200"
                style={{ color: focused ? '#E4212B' : '#aaa' }}
              >
                <Search size={18} />
              </span>

              <input
                ref={inputRef}
                id="items-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Search items…"
                className="w-full pl-10 pr-9 py-2 sm:py-2.5 rounded-xl border text-xs sm:text-sm font-medium text-bk-charcoal bg-[#fdf8f0] outline-none placeholder:text-gray-400 transition-all duration-300"
                style={{
                  borderColor: focused ? '#E4212B' : '#f0dfc8',
                  boxShadow: focused ? '0 0 0 3px rgba(228,33,43,0.10)' : 'none',
                }}
              />

              {query && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 text-gray-400 hover:text-bk-red transition active:scale-90"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {isSearching && (
              <p className="text-[11px] text-bk-charcoal/50 mt-1 px-1 animate-fadeSlideUp">
                {searchResults.length > 0
                  ? `${searchResults.length} item${searchResults.length !== 1 ? 's' : ''} found`
                  : 'No items found'}
              </p>
            )}
          </div>
          </div>

          {/* Dine In / Take Away Motion Toggle right beside Search bar */}
          <div className="inline-flex items-center bg-rose-50/95 border border-rose-200/80 rounded-full p-0.5 gap-0.5 shadow-2xs shrink-0">
            {(
              [
                { id: 'dine-in', label: 'Dine In', icon: UtensilsCrossed },
                { id: 'take-away', label: 'Take Away', icon: Package },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const isActive = orderType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectOrderMode(mode.id)}
                  className={`relative px-2.5 py-1.5 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1 cursor-pointer ${
                    isActive ? 'text-white' : 'text-gray-700 hover:text-[#DC0914]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="posTopBarOrderModePill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#E10914] to-[#B00610] shadow-xs"
                    />
                  )}
                  <Icon size={12} className="relative z-10 shrink-0" />
                  <span className="relative z-10 whitespace-nowrap">{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Mode Icons right after Dine In / Take Away Toggle */}
          {orderType === 'dine-in' ? (
            <div className="flex items-center gap-1.5">
              {/* Customer Phone & Name Icon */}
              <button
                type="button"
                onClick={() => openDineInGate()}
                title={
                  hasDineInCustomer
                    ? `Customer: ${customerName} (${customerPhone})`
                    : 'Enter Mandatory Customer Phone & Name'
                }
                className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                  hasDineInCustomer
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                    : 'bg-red-50 hover:bg-red-100 text-[#DC0914] border-red-300'
                }`}
              >
                <User size={16} />
                <span
                  className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    hasDineInCustomer ? 'bg-emerald-500' : 'bg-[#DC0914] animate-ping'
                  }`}
                />
              </button>

              {/* Holding Customers Pending Pill Button */}
              <div ref={holdDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteHoldId(null);
                    setShowHoldCustomersDropdown((v) => !v);
                  }}
                  title={`Pending Dine-In Customers (${heldBills.length})`}
                  className={`relative h-9 px-3 rounded-xl border flex items-center gap-1.5 transition active:scale-95 cursor-pointer ${
                    heldBills.length > 0
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300 shadow-2xs'
                      : 'bg-[#fdf8f0] hover:bg-rose-50 text-gray-600 border-bk-gold/40'
                  }`}
                >
                  <Clock size={14.5} className="text-[#DC0914] shrink-0" />
                  <span className="text-[11px] font-extrabold whitespace-nowrap">Pending</span>
                  {heldBills.length > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC0914] text-white text-[9.5px] font-black flex items-center justify-center tabular-nums shadow-2xs">
                      {heldBills.length}
                    </span>
                  )}
                </button>

                {/* Active Holding Customer & Live Extra Items Popover moved directly adjacent below */}

                <AnimatePresence>
                  {showHoldCustomersDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute left-0 mt-2 w-[360px] sm:w-[420px] max-w-[92vw] rounded-2xl bg-white border border-rose-200 shadow-[0_18px_45px_rgba(24,10,14,0.22)] z-[80] overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#1f1f1f] via-[#2a1b1b] to-[#9E0610] text-white flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock size={15} className="text-amber-300" />
                          <span className="text-xs font-black">
                            Dine-In Holding Customers ({heldBills.length})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowHoldCustomersDropdown(false)}
                          className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      {heldBills.length > 0 && (
                        <div className="p-2 border-b border-rose-100 bg-[#FFF8F9]">
                          <div className="relative">
                            <Search
                              size={13}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                              type="text"
                              value={holdSearchQuery}
                              onChange={(e) => setHoldSearchQuery(e.target.value)}
                              placeholder="Search holding customer name, phone or table..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-semibold outline-none focus:border-[#DC0914]"
                            />
                          </div>
                        </div>
                      )}

                      <div className="max-h-[340px] overflow-y-auto p-2.5 space-y-2 bg-[#FFFDFB]">
                        {filteredHoldCustomers.length === 0 ? (
                          <div className="py-8 text-center">
                            <Users size={26} className="mx-auto text-gray-300 mb-1.5" />
                            <p className="text-xs font-bold text-gray-600">
                              {heldBills.length === 0
                                ? 'No Dine-In customers currently on hold'
                                : 'No matching holding customer found'}
                            </p>
                            <p className="text-[10.5px] text-gray-400 mt-0.5">
                              Enter Customer Phone &amp; Name, add items, and tap Hold.
                            </p>
                          </div>
                        ) : (
                          filteredHoldCustomers.map((held) => {
                            const sub = roundCurrency(
                              held.items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
                            );
                            const net = calculateDiscount(sub, held.discount).netTotal;
                            const isExpanded = expandedHoldCustomerId === held.id;
                            return (
                              <motion.div
                                key={held.id}
                                layout
                                className="rounded-2xl border border-amber-200 bg-white shadow-2xs overflow-hidden"
                              >
                                <div
                                  onClick={() =>
                                    setExpandedHoldCustomerId((prev) =>
                                      prev === held.id ? null : held.id
                                    )
                                  }
                                  className="px-3 py-2.5 bg-gradient-to-r from-amber-50/90 via-white to-rose-50/40 flex items-start justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-black text-bk-charcoal truncate">
                                        {held.customerName || 'Walk-in Guest'}
                                      </span>
                                      {held.customerPhone && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-extrabold text-[#DC0914] tabular-nums">
                                          <Phone size={9} />
                                          {held.customerPhone}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-1 text-[10.5px] font-bold text-gray-600">
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                        {held.tableName}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-[#1f1f1f] text-white font-black">
                                        Token #{held.tokenNo}
                                      </span>
                                      <span>· {held.items.length} item line(s)</span>
                                    </div>
                                  </div>

                                  <div className="flex flex-col items-end gap-1 shrink-0">
                                    <div className="flex items-center gap-1.5">
                                      <p className="text-sm font-black text-[#DC0914] tabular-nums">
                                        ₹{formatShortAmount(net)}
                                      </p>
                                      {confirmDeleteHoldId === held.id ? (
                                        <div
                                          onClick={(e) => e.stopPropagation()}
                                          className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-1.5 py-0.5"
                                        >
                                          <button
                                            type="button"
                                            onClick={() => {
                                              deleteHeldBill(held.id);
                                              setConfirmDeleteHoldId(null);
                                            }}
                                            className="text-[10px] font-black text-red-700 hover:underline cursor-pointer"
                                          >
                                            Delete
                                          </button>
                                          <span className="text-gray-300">|</span>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteHoldId(null)}
                                            className="text-[10px] font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                                          >
                                            No
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setConfirmDeleteHoldId(held.id);
                                          }}
                                          title="Delete holding customer order"
                                          className="p-1 rounded-lg text-gray-400 hover:text-[#DC0914] hover:bg-rose-50 transition cursor-pointer"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                    <span className="text-[10px] font-bold text-amber-700 inline-flex items-center gap-0.5">
                                      Details
                                      <ChevronDown
                                        size={11}
                                        className={`transition-transform ${
                                          isExpanded ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </span>
                                  </div>
                                </div>

                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.18 }}
                                      className="overflow-hidden border-t border-amber-100"
                                    >
                                      <div className="p-2.5 space-y-1.5 bg-[#FFFDFB]">
                                        {held.items.map((it) => {
                                          const imgSrc =
                                            (it.itemId && itemImageMap.get(it.itemId)) ||
                                            itemImageMap.get(it.name.toLowerCase());
                                          return (
                                            <div
                                              key={it.key}
                                              className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-white px-2 py-1.5"
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                {imgSrc ? (
                                                  <img
                                                    src={imgSrc}
                                                    alt={it.name}
                                                    className="w-8 h-8 rounded-lg object-cover border border-rose-100 shrink-0"
                                                  />
                                                ) : (
                                                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-[#DC0914] font-black text-[10px] flex items-center justify-center shrink-0">
                                                    BK
                                                  </div>
                                                )}
                                                <div className="min-w-0">
                                                  <p className="text-[11.5px] font-extrabold text-bk-charcoal truncate">
                                                    {it.name}
                                                  </p>
                                                  <p className="text-[10px] text-gray-500 font-semibold truncate">
                                                    Qty: {it.qty}
                                                    {it.variant ? ` · ${it.variant}` : ''}
                                                  </p>
                                                </div>
                                              </div>
                                              <span className="text-xs font-black text-gray-900 tabular-nums shrink-0">
                                                ₹{formatShortAmount(roundCurrency(it.unitPrice * it.qty))}
                                              </span>
                                            </div>
                                          );
                                        })}

                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              resumeHeldBill(held.id, false);
                                              setShowHoldCustomersDropdown(false);
                                            }}
                                            className="py-1.5 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                                          >
                                            <Play size={11} fill="currentColor" />
                                            <span>+ Add More Items</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              resumeHeldBill(held.id, true);
                                              setShowHoldCustomersDropdown(false);
                                            }}
                                            className="py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#A80610] text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer shadow-xs transition active:scale-95"
                                          >
                                            <CreditCard size={11.5} />
                                            <span>Finish &amp; Pay Bill</span>
                                          </button>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            convertHeldToTakeAway(held.id);
                                            setShowHoldCustomersDropdown(false);
                                            setIsCartOpen(true);
                                          }}
                                          className="w-full py-1.5 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
                                        >
                                          <Package size={12} className="text-[#DC0914]" />
                                          <span>Move to Take-Away Parcel</span>
                                        </button>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            );
                          })
                        )}
                      </div>

                      {onOpenTableManagement && (
                        <div className="p-2 border-t border-rose-100 bg-white">
                          <button
                            type="button"
                            onClick={() => {
                              setShowHoldCustomersDropdown(false);
                              onOpenTableManagement('dine-in');
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-[#DC0914] text-[#DC0914] hover:text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <span>Open Floor &amp; Table View</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Live Active Holding Customer Details Pill (visible when Dine-In customer active) */}
              <AnimatePresence>
                {orderType === 'dine-in' && hasDineInCustomer && (
                  <div ref={activeCustRef} className="relative">
                    <motion.button
                      key="active-dinein-cust-pill"
                      initial={{ opacity: 0, scale: 0.9, x: -6 }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9, x: -6 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                      type="button"
                      onClick={() => {
                        setShowHoldCustomersDropdown(false);
                        setShowSwitchTablePanel(false);
                        setShowActiveCustomerPopover((v) => !v);
                      }}
                      title={`Active Holding Customer: ${customerName} (${activeTableName})`}
                      className="h-9 px-2.5 rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 hover:border-emerald-500 text-emerald-950 flex items-center gap-1.5 shadow-2xs transition active:scale-95 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span className="text-[11px] font-black truncate max-w-[78px]">
                        {customerName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#1f1f1f] text-white text-[9px] font-black whitespace-nowrap">
                        {activeTableName}
                      </span>
                      <span className="text-[10.5px] font-extrabold text-[#DC0914] tabular-nums whitespace-nowrap">
                        {cartCount > 0
                          ? `${cartCount} · ₹${formatShortAmount(cartTotal)}`
                          : 'Hold Ready'}
                      </span>
                      <ChevronDown
                        size={12}
                        className={`text-emerald-700 transition-transform ${
                          showActiveCustomerPopover ? 'rotate-180' : ''
                        }`}
                      />
                    </motion.button>

                    <AnimatePresence>
                      {showActiveCustomerPopover && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.96 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                          className="absolute left-0 mt-2 w-[345px] sm:w-[395px] max-w-[92vw] rounded-2xl bg-white border border-emerald-200 shadow-[0_18px_45px_rgba(6,78,59,0.22)] z-[82] overflow-hidden"
                        >
                          <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#1f1f1f] via-[#134e4a] to-[#047857] text-white flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <span className="text-xs font-black truncate">
                                  {customerName}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white/15 text-[9.5px] font-black">
                                  {activeTableName}
                                </span>
                                {activeTokenNo && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-amber-950 text-[9.5px] font-black">
                                    #{activeTokenNo}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-emerald-100/90 font-semibold mt-0.5 tabular-nums">
                                {customerPhone} · Auto-Held Active Order
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-sm font-black text-amber-300 tabular-nums">
                                ₹{formatShortAmount(cartTotal)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowActiveCustomerPopover(false)}
                                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Quick Switch Table Strip */}
                          <div className="px-3 py-2 bg-emerald-50/75 border-b border-emerald-100">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-950">
                                <UtensilsCrossed size={12} className="text-emerald-700" />
                                <span>Seated:</span>
                                <span className="font-black">{activeTableName}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    convertHeldToTakeAway(activeHeldBill?.id);
                                    setShowActiveCustomerPopover(false);
                                    setShowSwitchTablePanel(false);
                                    setIsCartOpen(true);
                                  }}
                                  title="Convert this Dine-In order into a Take-Away Parcel order"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black border bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 transition cursor-pointer"
                                >
                                  <Package size={11} className="text-[#DC0914]" />
                                  <span>Move Parcel</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowSwitchTablePanel((v) => !v)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black border transition cursor-pointer ${
                                    showSwitchTablePanel
                                      ? 'bg-[#DC0914] text-white border-[#DC0914]'
                                      : 'bg-white hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                  }`}
                                >
                                  <ArrowLeftRight size={11} />
                                  <span>{showSwitchTablePanel ? 'Close' : 'Switch Table'}</span>
                                </button>
                              </div>
                            </div>

                            <AnimatePresence initial={false}>
                              {showSwitchTablePanel && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.18 }}
                                  className="overflow-hidden"
                                >
                                  <div className="pt-2 grid grid-cols-3 gap-1.5">
                                    {tables.map((tbl) => {
                                      const occupiedBy = heldBills.find(
                                        (h) => h.tableId === tbl.id && h.id !== activeHeldBill?.id
                                      );
                                      const isCurrent = selectedTableId === tbl.id;
                                      const disabled = isCurrent || Boolean(occupiedBy);
                                      return (
                                        <button
                                          key={tbl.id}
                                          type="button"
                                          disabled={disabled}
                                          onClick={() => {
                                            if (activeHeldBill) {
                                              switchHeldTable(activeHeldBill.id, tbl.id);
                                            } else {
                                              setSelectedTableId(tbl.id);
                                            }
                                            setShowSwitchTablePanel(false);
                                          }}
                                          className={`px-2 py-1.5 rounded-lg border text-left transition ${
                                            isCurrent
                                              ? 'bg-[#1f1f1f] text-white border-[#1f1f1f] cursor-default'
                                              : occupiedBy
                                              ? 'bg-amber-50/70 text-amber-800/70 border-amber-200 cursor-not-allowed'
                                              : 'bg-white hover:bg-emerald-100 text-emerald-950 border-emerald-300 cursor-pointer active:scale-95'
                                          }`}
                                        >
                                          <p className="text-[10.5px] font-black truncate">{tbl.name}</p>
                                          <p className="text-[9px] font-bold truncate opacity-80">
                                            {isCurrent
                                              ? 'Current'
                                              : occupiedBy
                                              ? occupiedBy.customerName || 'Busy'
                                              : 'Move here'}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          <div className="max-h-[260px] overflow-y-auto p-2.5 space-y-1.5 bg-[#F8FFFC]">
                            {cart.length === 0 ? (
                              <div className="py-6 text-center px-3">
                                <UtensilsCrossed size={22} className="mx-auto text-emerald-300 mb-1.5" />
                                <p className="text-xs font-bold text-gray-700">
                                  Checked in at {activeTableName}
                                </p>
                                <p className="text-[10.5px] text-gray-400 mt-0.5">
                                  Tap any menu item below to auto-hold items for {customerName}.
                                </p>
                              </div>
                            ) : (
                              cart.map((it) => {
                                const imgSrc =
                                  (it.itemId && itemImageMap.get(it.itemId)) ||
                                  itemImageMap.get(it.name.toLowerCase());
                                return (
                                  <div
                                    key={it.key}
                                    className="rounded-xl bg-white border border-emerald-100 px-2.5 py-2 flex items-center justify-between gap-2 shadow-2xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {imgSrc ? (
                                        <img
                                          src={imgSrc}
                                          alt={it.name}
                                          className="w-9 h-9 rounded-lg object-cover border border-emerald-100 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 shrink-0">
                                          <UtensilsCrossed size={14} />
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <p className="text-[11.5px] font-black text-bk-charcoal truncate">
                                          {it.name}
                                        </p>
                                        <p className="text-[10px] font-bold text-gray-500">
                                          ₹{formatShortAmount(it.unitPrice)}
                                          {it.variant ? ` · ${it.variant}` : ''}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <div className="flex items-center gap-1 rounded-lg bg-emerald-50/80 border border-emerald-200 px-1 py-0.5">
                                        <button
                                          type="button"
                                          onClick={() => updateQty(it.key, it.qty - 1)}
                                          className="w-5 h-5 rounded-md bg-white hover:bg-rose-50 text-gray-700 hover:text-[#DC0914] flex items-center justify-center transition cursor-pointer"
                                          title="Decrease quantity"
                                        >
                                          <Minus size={11} />
                                        </button>
                                        <span className="min-w-[18px] text-center text-[11px] font-black tabular-nums text-emerald-950">
                                          {it.qty}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => updateQty(it.key, it.qty + 1)}
                                          className="w-5 h-5 rounded-md bg-white hover:bg-emerald-100 text-emerald-800 flex items-center justify-center transition cursor-pointer"
                                          title="Increase quantity"
                                        >
                                          <Plus size={11} />
                                        </button>
                                      </div>
                                      <span className="min-w-[44px] text-right text-xs font-black text-[#DC0914] tabular-nums">
                                        ₹{formatShortAmount(it.unitPrice * it.qty)}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="p-2.5 border-t border-emerald-100 bg-white flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                clearCart();
                                setShowActiveCustomerPopover(false);
                              }}
                              className="flex-1 py-2 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Check size={13} />
                              <span>Hold &amp; Next Guest</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowActiveCustomerPopover(false);
                                setIsCartOpen(true);
                              }}
                              className="flex-1 py-2 px-2.5 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#9E0610] hover:brightness-110 text-white text-[11px] font-black flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                            >
                              <CreditCard size={13} />
                              <span>Finish &amp; Pay Bill</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenTableManagement?.('takeaway-parcel')}
              title={
                parcelConfig.enabled
                  ? `Auto Parcel: 1 item +₹${parcelConfig.singleItemCharge}, 2+ items +₹${parcelConfig.multiItemCharge}`
                  : 'Parcel charges paused'
              }
              className="relative inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-extrabold cursor-pointer hover:bg-amber-100 transition active:scale-95"
            >
              <Package size={14} className="text-[#DC0914]" />
              {parcelConfig.enabled ? (
                <span className="tabular-nums">
                  +₹{cartCount > 0 ? parcelCharge : parcelConfig.singleItemCharge}
                </span>
              ) : (
                <span>Off</span>
              )}
            </button>
          )}
        </div>

        {/* Right Side: Version, Zoom, Live Calendar/Timer & View Order */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
          <UpdateNotification />
          <ZoomControl />

          <LiveDateTimePill />

          <button
            type="button"
            onClick={() => setIsCartOpen((v) => !v)}
            title="View current order details"
            className={`btn-sheen group flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all duration-300 hover:-translate-y-0.5 active:scale-95 border ${
              cartCount > 0
                ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white border-bk-red shadow-[0_6px_18px_rgba(228,33,43,0.32)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.38)]'
                : 'bg-red-50/90 hover:bg-red-100 text-bk-red border-red-200 shadow-sm hover:shadow-md'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <ShoppingCart
                size={18}
                className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
              />
              {cartCount > 0 && (
                <span className="animate-pop-badge absolute -top-2.5 -right-2.5 bg-white text-bk-red text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center border border-bk-red/20 shadow">
                  {cartCount}
                </span>
              )}
            </div>
            <span>View Order</span>
            {cartCount > 0 && (
              <span className="bg-white/20 text-white text-xs font-extrabold px-2 py-0.5 rounded-lg border border-white/25 backdrop-blur-xs">
                ₹{cartTotal}
              </span>
            )}
          </button>
        </div>
      </div>

      {!isSearching && (
        <div className="relative z-20 bg-white/90 backdrop-blur-sm border-b border-bk-gold/25 px-3 py-2.5 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollCats(-1)}
            className="p-1.5 rounded-full bg-bk-cream/80 text-bk-charcoal/60 hover:text-bk-red hover:bg-red-50 hover:scale-110 border border-bk-gold/30 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
            title="Scroll left"
          >
            <ChevronLeft size={16} />
          </button>

          <div
            ref={catScrollRef}
            className="flex gap-2 overflow-x-auto py-0.5 px-0.5 no-scrollbar flex-1"
          >
            {menuCategories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-pos-cat={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shrink-0 transition-all duration-250 whitespace-nowrap active:scale-95 ${
                    isActive
                      ? 'btn-sheen bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-[0_4px_12px_rgba(228,33,43,0.28)] -translate-y-0.5'
                      : 'bg-bk-cream text-bk-charcoal/75 hover:bg-white hover:text-bk-charcoal hover:border-bk-gold hover:shadow-xs hover:-translate-y-0.5 border border-bk-gold/35'
                  }`}
                >
                  {cat.name}
                  <span
                    className={`ml-1.5 text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-bk-gold/15 text-bk-charcoal/60'
                    }`}
                  >
                    {cat.items.length}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollCats(1)}
            className="p-1.5 rounded-full bg-bk-cream/80 text-bk-charcoal/60 hover:text-bk-red hover:bg-red-50 hover:scale-110 border border-bk-gold/30 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
            title="Scroll right"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      <div
        ref={itemsGridScrollRef}
        className="flex-1 overflow-y-auto p-4 sm:p-5 scroll-smooth"
        style={{ minHeight: 0 }}
      >
        {isSearching ? (
          searchResults.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-bk-red to-bk-gold" />
                  <h2 className="text-xs sm:text-sm font-extrabold text-bk-charcoal/70 uppercase tracking-widest">
                    Search Results — {searchResults.length} item{searchResults.length !== 1 ? 's' : ''}
                  </h2>
                </div>

                <GridColsToggle gridCols={gridCols} onChange={handleSetGridCols} />
              </div>

              <div key={gridAnimKey} className={gridClass}>
                {searchResults.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onAdd={guardedAddToCart}
                    sub={item.categoryName}
                    gridCols={gridCols}
                    index={idx}
                    inCartQty={cartQtyByItemId[item.id] || 0}
                    pricingModes={pricingModes}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 animate-fadeSlideUp">
              <span className="text-4xl mb-3">🔍</span>
              <p className="text-bk-charcoal/40 font-medium">
                No items match &quot;<span className="text-bk-red">{query}</span>&quot;
              </p>
            </div>
          )
        ) : (
          <>
            {activeCombos.length > 0 && (
              <div
                className={`transition-all duration-300 ease-out overflow-hidden ${
                  showCombos
                    ? 'max-h-[280px] opacity-100 mb-4'
                    : 'max-h-0 opacity-0 mb-0 pointer-events-none'
                }`}
              >
                <div className="bg-gradient-to-r from-[#FFF5F7] via-white to-[#FFF8EC] border border-rose-200/80 rounded-[7px] p-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <Sparkles size={14} className="text-[#DC0914]" />
                      <span className="text-xs font-black uppercase tracking-wider text-gray-900">
                        Today&apos;s Combo Offers
                      </span>
                      <span className="text-[10px] font-black bg-[#DC0914] text-white px-2 py-0.5 rounded-[5px]">
                        {activeCombos.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-stretch gap-3 overflow-x-auto pt-1 pb-1.5">
                    {activeCombos.map((combo) => (
                      <ComboOfferCard
                        key={combo.id}
                        combo={combo}
                        itemImageMap={itemImageMap}
                        isAdding={addingComboId === combo.id}
                        onAddCombo={handleAddComboWithProgress}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-bk-red via-bk-red to-bk-gold shadow-2xs" />
                <h2 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                  {category.name}
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-white text-bk-red border border-bk-gold/40 px-2.5 py-0.5 rounded-full shadow-2xs">
                  <Sparkles size={11} className="text-bk-gold-dark" />
                  {category.items.length} items
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeCombos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleCombos}
                    title={showCombos ? 'Hide Combo Offers' : 'Show Combo Offers'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer shadow-2xs ${
                      showCombos
                        ? 'bg-rose-50 text-[#DC0914] border-rose-200 hover:bg-[#DC0914] hover:text-white'
                        : 'bg-white text-gray-700 border-bk-gold/40 hover:border-[#DC0914] hover:text-[#DC0914]'
                    }`}
                  >
                    {showCombos ? <EyeOff size={13} /> : <Eye size={13} />}
                    <span>{showCombos ? 'Hide Combos' : 'Show Combos'}</span>
                  </button>
                )}
                <GridColsToggle gridCols={gridCols} onChange={handleSetGridCols} />
              </div>
            </div>

            {category.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center">
                <span className="text-4xl mb-3">🍽️</span>
                <p className="text-bk-charcoal/40 font-medium">No items in this category yet.</p>
              </div>
            ) : (
              <div key={gridAnimKey} className={gridClass}>
                {category.items.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onAdd={guardedAddToCart}
                    gridCols={gridCols}
                    index={idx}
                    inCartQty={cartQtyByItemId[item.id] || 0}
                    pricingModes={pricingModes}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ═══════════════ Mandatory Dine-In Customer Check-In Modal ═══════════════ */}
      {createPortal(
        <AnimatePresence>
          {showDineInGateModal && (
            <motion.div
              key="dinein-gate-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[98] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => {
                setShowDineInGateModal(false);
              }}
            >
              <motion.div
                key="dinein-gate-dialog"
                initial={{ opacity: 0, scale: 0.93, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-3xl bg-white border border-rose-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              >
                <div className="px-5 py-4 bg-gradient-to-r from-[#DC0914] via-[#E11D2E] to-[#9E0610] text-white flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
                      <UtensilsCrossed size={20} />
                    </div>
                    <div>
                      <h2 className="text-base font-black tracking-tight">
                        {gateStep === 'customer'
                          ? 'Step 1 · Dine-In Customer Details'
                          : 'Step 2 · Select Dining Table'}
                      </h2>
                      <p className="text-[11px] text-white/85 font-medium">
                        {gateStep === 'customer'
                          ? 'Enter customer phone & name first, then choose a table'
                          : `Assign table for ${gateName || 'Guest'} (${gatePhone})`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDineInGateModal(false);
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Stepper Indicator */}
                <div className="px-5 pt-3.5 pb-1 flex items-center gap-2 bg-[#FFFDFB]">
                  <button
                    type="button"
                    onClick={() => {
                      setGateError('');
                      setGateStep('customer');
                    }}
                    className={`flex-1 py-1.5 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      gateStep === 'customer'
                        ? 'bg-[#DC0914] text-white shadow-sm'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    {gateStep === 'table' ? <Check size={12} /> : <Phone size={12} />}
                    <span>1. Customer Phone &amp; Name</span>
                  </button>
                  <ArrowRight size={14} className="text-gray-400 shrink-0" />
                  <div
                    className={`flex-1 py-1.5 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition ${
                      gateStep === 'table'
                        ? 'bg-[#DC0914] text-white shadow-sm'
                        : 'bg-gray-100 text-gray-500 border border-gray-200'
                    }`}
                  >
                    <UtensilsCrossed size={12} />
                    <span>2. Choose Table</span>
                  </div>
                </div>

                <div className="p-5 space-y-4 overflow-y-auto overflow-x-hidden">
                  {cartCount > 0 && !activeHeldBill && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                      <Package size={14} className="text-emerald-700 shrink-0" />
                      <span>
                        Moving {cartCount} Take-Away item{cartCount === 1 ? '' : 's'} to Dine-In — assign customer &amp; table below (parcel fee removed)
                      </span>
                    </div>
                  )}
                  <AnimatePresence mode="wait" initial={false}>
                    {gateStep === 'customer' ? (
                      <motion.div
                        key="dinein-step-customer"
                        initial={{ opacity: 0, x: -24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -28 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="space-y-4"
                      >
                        {/* Quick Resume Existing Holding Customer */}
                        {heldBills.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[10.5px] font-black uppercase tracking-wider text-gray-500">
                              Or Tap Existing Holding Customer (Auto-Appends)
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {heldBills.map((held) => (
                                <button
                                  key={held.id}
                                  type="button"
                                  onClick={() => {
                                    resumeHeldBill(held.id, false);
                                    setShowDineInGateModal(false);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-950 transition cursor-pointer"
                                >
                                  <span className="px-1.5 py-0.2 rounded bg-[#1f1f1f] text-white text-[9.5px] font-black">
                                    {held.tableName}
                                  </span>
                                  <span>{held.customerName || 'Guest'}</span>
                                  {held.customerPhone && (
                                    <span className="text-amber-700 tabular-nums">
                                      ({held.customerPhone})
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-extrabold text-gray-700 block mb-1">
                              Customer Phone No <span className="text-[#DC0914]">*</span>
                            </label>
                            <div className="relative">
                              <Phone
                                size={14}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#DC0914]"
                              />
                              <input
                                type="tel"
                                autoFocus
                                maxLength={15}
                                inputMode="numeric"
                                value={gatePhone}
                                onFocus={() => {
                                  const digits = gatePhone.replace(/\D/g, '');
                                  if (digits) {
                                    setGateSuggestField('phone');
                                    setGateFilterQuery(digits);
                                  }
                                }}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, '');
                                  setGatePhone(digits);
                                  setGateError('');
                                  setGateSuggestField('phone');
                                  setGateFilterQuery(digits);
                                  setGateSuggestIndex(-1);
                                  const isAlreadyHeld = heldBills.some(
                                    (h) =>
                                      (h.customerPhone || '').replace(/\D/g, '').trim() === digits &&
                                      (!hasDineInCustomer || h.tokenNo !== activeTokenNo)
                                  );
                                  if (!isAlreadyHeld) {
                                    const matchedName = savedCustomerByPhone.get(digits);
                                    if (matchedName && !gateName.trim()) {
                                      setGateName(matchedName);
                                    }
                                  }
                                }}
                                onKeyDown={handleGateSuggestKeyDown}
                                placeholder="Enter 10-digit phone"
                                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border bg-[#fdf8f0] text-sm font-black text-bk-charcoal outline-none focus:ring-2 ${
                                  duplicateHeldCustomer
                                    ? 'border-[#DC0914] bg-red-50/70 focus:border-[#DC0914] focus:ring-red-200'
                                    : 'border-rose-200 focus:border-[#DC0914] focus:ring-rose-100'
                                }`}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-extrabold text-gray-700 block mb-1">
                              Customer Name <span className="text-[#DC0914]">*</span>
                            </label>
                            <div className="relative">
                              <User
                                size={14}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#DC0914]"
                              />
                              <input
                                type="text"
                                value={gateName}
                                onFocus={() => {
                                  if (gateName.trim()) {
                                    setGateSuggestField('name');
                                    setGateFilterQuery(gateName);
                                  }
                                }}
                                onChange={(e) => {
                                  const capitalized = e.target.value.replace(/\b\w/g, (c) =>
                                    c.toUpperCase()
                                  );
                                  setGateName(capitalized);
                                  setGateError('');
                                  setGateSuggestField('name');
                                  setGateFilterQuery(capitalized);
                                  setGateSuggestIndex(-1);
                                }}
                                onKeyDown={handleGateSuggestKeyDown}
                                placeholder="Enter customer name"
                                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-rose-200 bg-[#fdf8f0] text-sm font-black text-bk-charcoal outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Live Orders Saved Customer Autocomplete Dropdown */}
                        <AnimatePresence>
                          {gateSuggestField && gateFilteredCustomers.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.15 }}
                              className="rounded-2xl border border-rose-200 bg-white shadow-lg overflow-hidden"
                            >
                              <div className="px-3 py-1.5 bg-rose-50/90 border-b border-rose-100 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-500">
                                <span>Saved Customers · ↑↓ Auto-Fill</span>
                                <span>{gateFilteredCustomers.length} Match</span>
                              </div>
                              <div className="max-h-[170px] overflow-y-auto divide-y divide-rose-50">
                                {gateFilteredCustomers.map((cust, idx) => {
                                  const isHighlighted = gateSuggestIndex === idx;
                                  return (
                                    <button
                                      key={cust.phoneDigits}
                                      type="button"
                                      onMouseEnter={() => setGateSuggestIndex(idx)}
                                      onClick={() => applyGateSuggestion(cust, true)}
                                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                                        isHighlighted
                                          ? 'bg-rose-50 text-[#DC0914]'
                                          : 'hover:bg-amber-50/60 text-bk-charcoal'
                                      }`}
                                    >
                                      <div className="min-w-0 flex items-center gap-2">
                                        <span className="text-xs font-black truncate">
                                          {cust.name}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-bold text-gray-600 tabular-nums shrink-0">
                                          {cust.phoneDigits}
                                        </span>
                                      </div>
                                      <span className="text-[10px] font-extrabold text-emerald-700 shrink-0">
                                        {cust.orderCount} bill{cust.orderCount === 1 ? '' : 's'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {duplicateHeldCustomer && (
                          <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2.5 flex items-start gap-2 text-xs font-bold text-amber-950">
                            <AlertCircle size={15} className="text-[#DC0914] shrink-0 mt-0.5" />
                            <span>
                              Mobile <strong>{duplicateHeldCustomer.customerPhone}</strong> is already holding an active order on{' '}
                              <strong>{duplicateHeldCustomer.tableName}</strong> ({duplicateHeldCustomer.customerName || 'Guest'} · #{duplicateHeldCustomer.tokenNo}). Repeated mobile numbers are not accepted — tap the existing customer card above to add items.
                            </span>
                          </div>
                        )}

                        {gateError && !duplicateHeldCustomer && (
                          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                            {gateError}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={Boolean(duplicateHeldCustomer)}
                          onClick={handleGateNextToTables}
                          className={`btn-sheen w-full py-3 px-4 rounded-2xl text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg transition ${
                            duplicateHeldCustomer
                              ? 'bg-gray-400 cursor-not-allowed opacity-75'
                              : 'bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 cursor-pointer active:scale-95'
                          }`}
                        >
                          <span>Next · Choose Dining Table</span>
                          <ArrowRight size={16} />
                        </button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="dinein-step-table"
                        initial={{ opacity: 0, x: 32 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 28 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="space-y-4"
                      >
                        <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-black text-emerald-950 truncate">
                              {gateName}
                            </p>
                            <p className="text-[11px] font-bold text-emerald-700 tabular-nums">
                              {gatePhone}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGateError('');
                              setGateStep('customer');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-300 text-[11px] font-black text-emerald-800 transition cursor-pointer shrink-0"
                          >
                            <ArrowLeft size={12} />
                            <span>Edit Info</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-extrabold text-gray-700">
                              Tap a Free Table to Check In
                            </label>
                            <span className="text-[10.5px] font-bold text-emerald-700">
                              {tables.filter((t) => !heldBills.some((h) => h.tableId === t.id)).length}{' '}
                              Free
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {tables.map((tbl, idx) => {
                              const held = heldBills.find((h) => h.tableId === tbl.id);
                              const isPicked = gateTableId === tbl.id;
                              return (
                                <motion.button
                                  key={tbl.id}
                                  type="button"
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: idx * 0.025, type: 'spring', stiffness: 450, damping: 28 }}
                                  whileHover={{ y: -2, scale: 1.02 }}
                                  whileTap={{ scale: 0.96 }}
                                  onClick={() => {
                                    setGateTableId(tbl.id);
                                    if (!held) {
                                      confirmDineInWithTable(tbl.id);
                                    }
                                  }}
                                  className={`rounded-2xl border p-3 text-left transition cursor-pointer ${
                                    isPicked
                                      ? 'bg-gradient-to-br from-[#DC0914] to-[#9E0610] text-white border-[#DC0914] shadow-md'
                                      : held
                                      ? 'bg-amber-50 text-amber-950 border-amber-300 hover:border-amber-500'
                                      : 'bg-emerald-50/75 text-emerald-950 border-emerald-200 hover:border-[#DC0914] hover:bg-emerald-50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="text-xs font-black truncate">{tbl.name}</p>
                                    <span
                                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                                        isPicked
                                          ? 'bg-white/20 text-white'
                                          : held
                                          ? 'bg-amber-200/80 text-amber-950'
                                          : 'bg-emerald-200/70 text-emerald-900'
                                      }`}
                                    >
                                      {held ? 'Occupied' : 'Free'}
                                    </span>
                                  </div>
                                  <p
                                    className={`text-[10px] font-bold truncate mt-1 ${
                                      isPicked
                                        ? 'text-white/90'
                                        : held
                                        ? 'text-amber-800'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {held
                                      ? `${held.customerName || 'Busy'} · #${held.tokenNo}`
                                      : `${tbl.seats} Seats · Instant Seat`}
                                  </p>
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>

                        {gateError && (
                          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
                            {gateError}
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setGateError('');
                              setGateStep('customer');
                            }}
                            className="py-3 px-4 rounded-2xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <ArrowLeft size={14} />
                            <span>Back</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmDineInWithTable()}
                            className="btn-sheen flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-95 transition"
                          >
                            <Check size={16} />
                            <span>Confirm Table &amp; Start</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

interface ItemCardProps {
  item: MenuItem;
  onAdd: (item: MenuItem, variant: string | null, price: number) => void;
  sub?: string;
  gridCols?: GridCols;
  index?: number;
  inCartQty?: number;
  pricingModes: PricingMode[];
}

function ItemCard({
  item,
  onAdd,
  sub,
  gridCols = 3,
  index = 0,
  inCartQty = 0,
  pricingModes,
}: ItemCardProps) {
  const itemVariants = useMemo(
    () => (item.prices ? Object.keys(item.prices) : []),
    [item.prices]
  );
  const hasVariants = itemVariants.length > 0;
  const [variant, setVariant] = useState<string | null>(() => (hasVariants ? itemVariants[0] : null));
  const [addState, setAddState] = useState<'idle' | 'ring' | 'tick'>('idle');
  const activeVariant = hasVariants
    ? variant && itemVariants.includes(variant)
      ? variant
      : itemVariants[0]
    : null;
  const price =
    hasVariants && activeVariant && item.prices
      ? item.prices[activeVariant] ?? 0
      : Number(item.price ?? 0);
  const isOutOfStock = item.status === 'Out of Stock';
  const isFiveCols = gridCols === 5;
  const isSixCols = gridCols === 6;

  const handleAddClick = () => {
    if (isOutOfStock || addState !== 'idle') return;
    onAdd(item, activeVariant, price);
    setAddState('ring');

    setTimeout(() => {
      setAddState('tick');
      setTimeout(() => {
        setAddState('idle');
      }, 360);
    }, 220);
  };

  return (
    <div
      style={{ animationDelay: `${Math.min(index * 40, 320)}ms` }}
      className={`animate-card-reveal bg-gradient-to-b from-white via-white to-[#fff9f0] border shadow-[0_4px_16px_rgba(42,27,27,0.05)] transition-all duration-300 ease-out flex flex-col justify-between group ${
        isSixCols
          ? 'rounded-2xl p-2'
          : isFiveCols
          ? 'rounded-[20px] p-2.5'
          : 'rounded-[24px] p-3'
      } ${
        isOutOfStock
          ? 'opacity-70 bg-gray-50 border-gray-200'
          : inCartQty > 0
          ? 'border-bk-red/50 ring-2 ring-bk-red/10 hover:border-bk-red/80 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_-10px_rgba(228,33,43,0.20),0_8px_16px_-6px_rgba(255,199,44,0.28)]'
          : 'border-bk-gold/35 hover:border-bk-gold/90 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_-10px_rgba(228,33,43,0.14),0_8px_16px_-6px_rgba(255,199,44,0.24)]'
      }`}
    >
      <div>
        {item.image ? (
          <div
            className={`w-full overflow-hidden bg-bk-cream relative ring-1 ring-black/5 shadow-xs ${
              isSixCols
                ? 'h-24 rounded-xl'
                : isFiveCols
                ? 'h-28 rounded-2xl'
                : 'h-36 rounded-2xl'
            }`}
          >
            <img
              src={item.image}
              alt={item.name}
              loading="eager"
              decoding="async"
              className={`w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out ${
                isOutOfStock ? 'grayscale' : ''
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-70 group-hover:opacity-45 transition-opacity duration-300 pointer-events-none" />

            {sub && (
              <span
                className={`absolute top-2 left-2 font-bold uppercase tracking-wider text-white bg-bk-charcoal/80 backdrop-blur-md rounded-full shadow ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                {sub}
              </span>
            )}

            {inCartQty > 0 && !isOutOfStock && (
              <span
                key={inCartQty}
                className={`animate-pop-badge absolute top-2 right-2 font-black text-white bg-gradient-to-r from-bk-red to-bk-red-dark rounded-full shadow-md border border-white/40 flex items-center gap-1 ${
                  isSixCols ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2.5 py-0.5'
                }`}
              >
                <ShoppingCart size={isSixCols ? 9 : 10} />
                ×{inCartQty}
              </span>
            )}

            {isOutOfStock && (
              <span
                className={`absolute top-2 right-2 font-extrabold uppercase tracking-wider text-white bg-red-600 rounded-full shadow flex items-center gap-1 ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                <AlertCircle size={isSixCols ? 10 : 12} /> Out of Stock
              </span>
            )}
          </div>
        ) : (
          <div
            className={`w-full bg-gradient-to-br from-bk-gold/25 via-bk-cream to-amber-100/60 flex items-center justify-center relative ring-1 ring-bk-gold/25 ${
              isSixCols
                ? 'h-20 rounded-xl'
                : isFiveCols
                ? 'h-20 rounded-2xl'
                : 'h-24 rounded-2xl'
            }`}
          >
            <span className={`${isSixCols ? 'text-lg' : 'text-xl'} font-black text-bk-gold-dark`}>
              BK
            </span>
            {sub && (
              <span
                className={`absolute top-2 left-2 font-bold uppercase tracking-wider text-white bg-bk-charcoal/80 backdrop-blur-md rounded-full shadow ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                {sub}
              </span>
            )}
            {inCartQty > 0 && !isOutOfStock && (
              <span
                key={inCartQty}
                className={`animate-pop-badge absolute top-2 right-2 font-black text-white bg-gradient-to-r from-bk-red to-bk-red-dark rounded-full shadow-md border border-white/40 ${
                  isSixCols ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2.5 py-0.5'
                }`}
              >
                ×{inCartQty}
              </span>
            )}
            {isOutOfStock && (
              <span
                className={`absolute top-2 right-2 font-extrabold uppercase tracking-wider text-white bg-red-600 rounded-full shadow flex items-center gap-1 ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                <AlertCircle size={isSixCols ? 10 : 12} /> Out of Stock
              </span>
            )}
          </div>
        )}

        <div className={isSixCols ? 'pt-2 px-0.5 pb-1.5' : isFiveCols ? 'pt-2.5 px-0.5 pb-2' : 'pt-3 px-1 pb-2.5'}>
          {!item.image && sub && (
            <span className="text-[10px] font-semibold uppercase tracking-widest text-bk-gold-dark bg-bk-gold/10 px-2 py-0.5 rounded-full mb-1.5 inline-block">
              {sub}
            </span>
          )}
          <h3
            className={`font-bold text-bk-charcoal leading-snug group-hover:text-bk-red transition-colors duration-200 ${
              isSixCols ? 'text-[14.5px]' : isFiveCols ? 'text-[15.5px]' : 'text-[17px]'
            }`}
            title={item.name}
          >
            {item.name}
          </h3>

          {hasVariants && (
            <div
              className={`grid ${
                itemVariants.length === 1
                  ? 'grid-cols-1 w-1/2'
                  : itemVariants.length === 2
                  ? 'grid-cols-2 w-2/3'
                  : itemVariants.length === 3
                  ? isFiveCols || isSixCols
                    ? 'grid-cols-3 w-full'
                    : 'grid-cols-3 w-3/4'
                  : isFiveCols || isSixCols
                  ? 'grid-cols-2 w-full'
                  : 'grid-cols-4 w-full'
              } bg-[#fffaf0] border border-bk-gold/35 ${
                isSixCols
                  ? 'gap-0.5 p-0.5 mt-1 rounded-lg'
                  : isFiveCols
                  ? 'gap-0.5 p-0.5 mt-1.5 rounded-xl'
                  : 'gap-1 p-1 mt-2 rounded-xl'
              }`}
            >
              {itemVariants.map((v) => {
                const selected = activeVariant === v;
                const VariantIcon = getVariantIconComponent(v, item.variantIcons, pricingModes);
                return (
                  <button
                    key={v}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => setVariant(v)}
                    className={`relative overflow-hidden bg-white flex flex-col items-center justify-center transition-all duration-200 active:scale-95 min-w-0 ${
                      isSixCols
                        ? 'py-0.5 px-0.5 rounded-md'
                        : isFiveCols
                        ? 'py-1 px-0.5 rounded-lg'
                        : 'py-1 px-1 rounded-lg'
                    } ${
                      selected
                        ? 'border border-bk-red ring-1 ring-bk-red/15 shadow-[0_2px_8px_rgba(228,33,43,0.14)]'
                        : 'border border-bk-gold/35 hover:border-bk-red/50 hover:bg-[#fffdf8]'
                    }`}
                  >
                    {selected && (
                      <span
                        className={`animate-pop-badge absolute top-0 right-0 bg-bk-red text-white rounded-bl-md flex items-center justify-center ${
                          isSixCols
                            ? 'w-2.5 h-2'
                            : isFiveCols
                            ? 'w-3 h-2.5'
                            : 'w-3.5 h-3'
                        }`}
                      >
                        <Check
                          size={isSixCols ? 6 : isFiveCols ? 7 : 8}
                          strokeWidth={3.5}
                        />
                      </span>
                    )}

                    <VariantIcon
                      size={isSixCols ? 10 : isFiveCols ? 11 : 13}
                      strokeWidth={2.2}
                      className={`transition-colors duration-200 shrink-0 ${
                        selected ? 'text-bk-red' : 'text-bk-gold-dark'
                      }`}
                    />
                    <span
                      className={`w-full text-center truncate leading-tight transition-colors duration-200 ${
                        isSixCols
                          ? 'text-[7.5px] mt-0.5 tracking-tighter'
                          : isFiveCols
                          ? 'text-[8.5px] mt-0.5 tracking-tight'
                          : 'text-[10px] mt-0.5'
                      } ${
                        selected
                          ? 'font-extrabold text-bk-red'
                          : 'font-semibold text-bk-charcoal/70'
                      }`}
                    >
                      {v}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div
        className={`flex items-center justify-between border-t border-dashed border-bk-gold/40 ${
          isSixCols
            ? 'pt-2 px-0.5 mt-0.5 h-10'
            : isFiveCols
            ? 'pt-2.5 px-0.5 mt-0.5 h-11'
            : 'pt-3 px-1 mt-0.5 h-12'
        }`}
      >
        <div className="flex flex-col leading-none">
          {!isSixCols && (
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-bk-charcoal/40 mb-0.5">
              Price
            </span>
          )}
          <span
            key={`${activeVariant}-${price}`}
            className={`font-black text-bk-red tracking-tight animate-fadeSlideUp ${
              isSixCols ? 'text-base' : isFiveCols ? 'text-lg' : 'text-xl'
            }`}
          >
            ₹{price}
          </span>
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAddClick}
          title={isOutOfStock ? 'Item is out of stock' : 'Add item to order'}
          className={`group/btn flex items-center justify-center font-extrabold transition-all duration-300 ease-out overflow-hidden ${
            isOutOfStock
              ? `bg-gray-200 text-gray-500 cursor-not-allowed shadow-none ${
                  isSixCols
                    ? 'px-2.5 py-1 rounded-lg text-[11px]'
                    : isFiveCols
                    ? 'px-3 py-1.5 rounded-xl text-xs'
                    : 'px-4 py-2 rounded-xl text-sm'
                }`
              : addState === 'idle'
              ? `btn-sheen bg-gradient-to-r from-[#E4212B] via-[#dc1c26] to-[#B8151E] text-white shadow-[0_4px_14px_rgba(228,33,43,0.32)] hover:shadow-[0_7px_18px_rgba(228,33,43,0.42)] hover:-translate-y-0.5 active:scale-95 ${
                  isSixCols
                    ? 'px-2.5 py-1 rounded-xl text-xs min-w-[60px] h-7.5'
                    : isFiveCols
                    ? 'px-3 py-1.5 rounded-xl text-xs min-w-[68px] h-8.5'
                    : 'px-4 py-2 rounded-xl text-sm min-w-[82px] h-9.5'
                }`
              : addState === 'ring'
              ? `bg-gradient-to-r from-bk-red to-bk-red-dark text-white rounded-full p-0 shadow-lg ring-3 ring-red-200 ${
                  isSixCols
                    ? 'w-7.5 h-7.5 min-w-[30px]'
                    : isFiveCols
                    ? 'w-8.5 h-8.5 min-w-[34px]'
                    : 'w-9.5 h-9.5 min-w-[38px]'
                }`
              : `bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-full p-0 shadow-[0_4px_14px_rgba(16,185,129,0.4)] ring-3 ring-emerald-200 scale-105 ${
                  isSixCols
                    ? 'w-7.5 h-7.5 min-w-[30px]'
                    : isFiveCols
                    ? 'w-8.5 h-8.5 min-w-[34px]'
                    : 'w-9.5 h-9.5 min-w-[38px]'
                }`
          }`}
        >
          {isOutOfStock ? (
            'Sold Out'
          ) : addState === 'ring' ? (
            <svg
              className={`${isSixCols ? 'w-4 h-4' : 'w-5 h-5'} animate-spin text-white shrink-0`}
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-30"
                cx="12"
                cy="12"
                r="8"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                className="opacity-100"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          ) : addState === 'tick' ? (
            <Check
              size={isSixCols ? 15 : 18}
              strokeWidth={3.5}
              className="text-white shrink-0 animate-pop-badge"
            />
          ) : (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Plus
                size={isSixCols ? 13 : isFiveCols ? 14 : 16}
                strokeWidth={2.75}
                className="transition-transform duration-300 group-hover/btn:rotate-90"
              />
              <span>Add</span>
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

