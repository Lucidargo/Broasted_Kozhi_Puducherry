import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  Armchair,
  Package,
  LayoutGrid,
  Clock,
  UtensilsCrossed,
  Plus,
  Play,
  CreditCard,
  Trash2,
  Check,
  X,
  Search,
  Users,
  Sparkles,
  ArrowRight,
  PauseCircle,
  Pencil,
  Banknote,
  Smartphone,
  Wallet,
  Calculator,
  Lock,
  ReceiptText,
  SlidersHorizontal,
  Bell,
  ChevronRight,
  Utensils,
  Minus,
  ArrowLeftRight,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import {
  PAYMENT_MODES,
  SPLIT_PAYMENT_MODE,
  calculateDiscount,
  formatShortAmount,
  roundCurrency,
} from '../../utils/paymentUtils';
import type {
  DiscountDraft,
  DiningTable,
  HeldTableBill,
  HeldTableStatus,
  Order,
  TableOrderSection,
} from '../../types/billing';

interface TableOrderManagementPageProps {
  activeSection: TableOrderSection;
  setActiveSection: (section: TableOrderSection) => void;
  onNavigateToBilling: () => void;
  onViewOrder: (order: Order) => void;
  onEditOrder?: (order: Order) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

function formatElapsed(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m eating`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m eating`;
}

function formatMinutesAgo(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

function MiniSparkline({ color, points }: { color: string; points: string }) {
  return (
    <svg width="46" height="18" viewBox="0 0 46 18" fill="none" className="shrink-0">
      <path
        d={points}
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TableIllustration({
  variant,
  colorClass,
}: {
  variant: 'table' | 'ready' | 'bill';
  colorClass: string;
}) {
  if (variant === 'bill') {
    return <Bell size={28} strokeWidth={1.9} className={colorClass} />;
  }
  if (variant === 'ready') {
    return <Utensils size={28} strokeWidth={1.9} className={colorClass} />;
  }
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      className={colorClass}
      aria-hidden="true"
    >
      <ellipse cx="16" cy="11" rx="11" ry="3.5" stroke="currentColor" strokeWidth="2.1" />
      <path d="M16 14.5V25" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M10.5 25H21.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M8 13.5L6.5 23.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M24 13.5L25.5 23.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function getShortTableCode(name: string, index: number): string {
  const numMatch = name.match(/\d+/);
  if (name.toLowerCase().startsWith('table') && numMatch) {
    return `T${numMatch[0].padStart(2, '0')}`;
  }
  if (name.length <= 6) return name;
  return `T${String(index + 1).padStart(2, '0')}`;
}
function formatTimeShort(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

function isSameCalendarDay(isoDate: string, ref: Date): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

const SECTION_TABS: {
  id: TableOrderSection;
  label: string;
  subtitle: string;
  icon: typeof Armchair;
}[] = [
  {
    id: 'dine-in',
    label: 'Dine in',
    subtitle: 'Floor Tables & Hold Queue',
    icon: Armchair,
  },
  {
    id: 'takeaway-parcel',
    label: 'Takeaway Parcel',
    subtitle: 'Auto Parcel Fee & Dispatch',
    icon: Package,
  },
  {
    id: 'table-management',
    label: 'Table Management',
    subtitle: 'Configure Floor & Seating',
    icon: LayoutGrid,
  },
  {
    id: 'active-orders',
    label: 'Active Orders',
    subtitle: 'Running & Today Queue',
    icon: Clock,
  },
];

export default function TableOrderManagementPage({
  activeSection,
  setActiveSection,
  onNavigateToBilling,
  onViewOrder,
  onToggleSidebar,
}: TableOrderManagementPageProps) {
  const {
    tables,
    heldBills,
    orders,
    categories,
    cartCount,
    cartSubtotal,
    setSelectedTableId,
    setOrderType,
    parcelConfig,
    updateParcelConfig,
    addTable,
    updateTable,
    deleteTable,
    holdCurrentBill,
    resumeHeldBill,
    updateHeldBill,
    switchHeldTable,
    convertHeldToTakeAway,
    settleHeldBill,
    deleteHeldBill,
    storeSettings,
  } = useBilling();

  const curr = storeSettings?.currencySymbol || '₹';

  // Periodic tick so held elapsed timers stay fresh
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // Dine-in floor selection & filter
  const [floorFilter, setFloorFilter] = useState<'all' | 'occupied' | 'available' | HeldTableStatus>('all');
  const [floorSearch, setFloorSearch] = useState('');
  const [confirmClearId, setConfirmClearId] = useState<string | null>(null);
  const [showFloorSwitchTable, setShowFloorSwitchTable] = useState(false);
  const [inspectedTableId, setInspectedTableId] = useState<string | null>(
    () => heldBills[0]?.tableId ?? null
  );

  // Express Settlement modal state
  const [settlingBill, setSettlingBill] = useState<HeldTableBill | null>(null);
  const [settlePaymentMode, setSettlePaymentMode] = useState<string>('Cash');
  const [settleCustomerName, setSettleCustomerName] = useState('');
  const [settleCustomerPhone, setSettleCustomerPhone] = useState('');
  const [settleDiscount, setSettleDiscount] = useState<DiscountDraft>({ type: 'amount', value: '' });
  const [settleSplitCashInput, setSettleSplitCashInput] = useState('');

  // Table management state
  const [newTableName, setNewTableName] = useState('');
  const [newTableSeats, setNewTableSeats] = useState(4);
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [editingTableName, setEditingTableName] = useState('');

  // Takeaway simulator state
  const [simQty, setSimQty] = useState(1);
  const [simSubtotal, setSimSubtotal] = useState(149);

  // Active orders search
  const [activeSearch, setActiveSearch] = useState('');

  // Derived metrics
  const heldByTableId = useMemo(() => {
    const map = new Map<string, HeldTableBill>();
    heldBills.forEach((h) => map.set(h.tableId, h));
    return map;
  }, [heldBills]);

  const itemImageMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((cat) => {
      cat.items.forEach((it) => {
        if (it.image) {
          map.set(it.id, it.image);
          map.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return map;
  }, [categories]);

  const bannerFoodImage = useMemo(() => {
    for (const cat of categories || []) {
      const found = cat.items.find((it) => Boolean(it.image));
      if (found?.image) return found.image;
    }
    return '';
  }, [categories]);

  const occupiedCount = heldBills.length;
  const availableCount = Math.max(0, tables.length - occupiedCount);
  const runningHeldValue = useMemo(
    () =>
      roundCurrency(
        heldBills.reduce((sum, h) => {
          const sub = h.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
          return sum + calculateDiscount(sub, h.discount).netTotal;
        }, 0)
      ),
    [heldBills]
  );

  const inspectedTable = useMemo(
    () => tables.find((t) => t.id === inspectedTableId) || null,
    [tables, inspectedTableId]
  );
  const inspectedHeldBill = useMemo(
    () => (inspectedTable ? heldByTableId.get(inspectedTable.id) || null : null),
    [inspectedTable, heldByTableId]
  );

  const handleUpdateHeldItemQty = (held: HeldTableBill, itemKey: string, nextQty: number) => {
    if (nextQty <= 0) {
      const remaining = held.items.filter((it) => it.key !== itemKey);
      if (remaining.length === 0) {
        deleteHeldBill(held.id);
      } else {
        updateHeldBill(held.id, { items: remaining });
      }
      return;
    }
    updateHeldBill(held.id, {
      items: held.items.map((it) => (it.key === itemKey ? { ...it, qty: nextQty } : it)),
    });
  };

  const todayOrders = useMemo(() => {
    const today = new Date();
    return orders.filter((o) => isSameCalendarDay(o.date, today));
  }, [orders]);

  const todayTakeAwayOrders = useMemo(
    () =>
      todayOrders.filter(
        (o) => o.orderType === 'take-away' || Number(o.parcelCharge || 0) > 0
      ),
    [todayOrders]
  );
  const todayParcelFeesTotal = useMemo(
    () =>
      roundCurrency(
        todayTakeAwayOrders.reduce((sum, o) => sum + (Number(o.parcelCharge) || 0), 0)
      ),
    [todayTakeAwayOrders]
  );

  const filteredFloorTables = useMemo(() => {
    const q = floorSearch.trim().toLowerCase();
    return tables.filter((t) => {
      const held = heldByTableId.get(t.id);
      const status: HeldTableStatus = held?.tableStatus || 'occupied';
      if (floorFilter === 'occupied' && !held) return false;
      if (floorFilter === 'available' && held) return false;
      if (
        (floorFilter === 'ready' || floorFilter === 'bill-requested') &&
        (!held || status !== floorFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (held &&
          (String(held.tokenNo).includes(q) ||
            (held.customerName || '').toLowerCase().includes(q) ||
            (held.customerPhone || '').toLowerCase().includes(q) ||
            held.items.some((it) => it.name.toLowerCase().includes(q))))
      );
    });
  }, [tables, heldByTableId, floorFilter, floorSearch]);

  const filteredHeldBills = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    if (!q) return heldBills;
    return heldBills.filter(
      (h) =>
        h.tableName.toLowerCase().includes(q) ||
        String(h.tokenNo).includes(q) ||
        (h.customerName || '').toLowerCase().includes(q) ||
        (h.customerPhone || '').toLowerCase().includes(q) ||
        h.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [heldBills, activeSearch]);

  // Handlers
  const handleStartOnTable = (table: DiningTable) => {
    setOrderType('dine-in');
    setSelectedTableId(table.id);
    onNavigateToBilling();
  };

  const handleHoldCartOnTable = (table: DiningTable) => {
    if (cartCount === 0) {
      handleStartOnTable(table);
      return;
    }
    setOrderType('dine-in');
    holdCurrentBill(table.id);
  };

  const handleAddMoreItems = (held: HeldTableBill) => {
    resumeHeldBill(held.id, false);
    onNavigateToBilling();
  };

  const openSettleModal = (held: HeldTableBill) => {
    setSettlingBill(held);
    setSettlePaymentMode(held.paymentMode || 'Cash');
    setSettleCustomerName(held.customerName || '');
    setSettleCustomerPhone(held.customerPhone || '');
    setSettleDiscount(held.discount || { type: 'amount', value: '' });
    setSettleSplitCashInput('');
  };

  const handleAddTableSubmit = () => {
    const clean = newTableName.trim() || `Table ${tables.length + 1}`;
    const safeSeats = Math.max(1, Math.min(50, Math.round(Number(newTableSeats) || 4)));
    addTable(clean, safeSeats);
    setNewTableName('');
  };

  const handleQuickNextTable = () => {
    const nextNum = tables.length + 1;
    addTable(`Table ${nextNum}`, 4);
  };

  const handleStartTakeAwayOrder = () => {
    setOrderType('take-away');
    onNavigateToBilling();
  };

  const simParcelFee = parcelConfig.enabled
    ? simQty <= 1
      ? parcelConfig.singleItemCharge
      : parcelConfig.multiItemCharge
    : 0;
  const simTotal = roundCurrency(simSubtotal + simParcelFee);

  // Express settlement math
  const settleSubtotal = settlingBill
    ? roundCurrency(settlingBill.items.reduce((s, i) => s + i.unitPrice * i.qty, 0))
    : 0;
  const settleDiscSummary = calculateDiscount(settleSubtotal, settleDiscount);
  const settleFinalTotal = settleDiscSummary.netTotal;
  const settleSplit = useMemo(() => {
    if (settlePaymentMode !== SPLIT_PAYMENT_MODE) return null;
    const rawCash =
      settleSplitCashInput === ''
        ? Math.floor(settleFinalTotal / 2)
        : Number(settleSplitCashInput);
    const cash = roundCurrency(
      Math.min(settleFinalTotal, Math.max(0, Number.isFinite(rawCash) ? rawCash : 0))
    );
    const upi = roundCurrency(Math.max(0, settleFinalTotal - cash));
    return { cash, upi };
  }, [settlePaymentMode, settleSplitCashInput, settleFinalTotal]);

  const handleCompleteSettle = () => {
    if (!settlingBill) return;
    const finalized = settleHeldBill(settlingBill.id, {
      paymentMode: settlePaymentMode,
      paymentSplit: settleSplit,
      customerName: settleCustomerName.trim() || 'Walk-in Customer',
      customerPhone: settleCustomerPhone.trim(),
      discount: settleDiscount,
      orderType: 'dine-in',
    });
    setSettlingBill(null);
    if (finalized) {
      onViewOrder(finalized);
    }
  };

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-bk-cream overflow-hidden">
      {/* ── Top Sticky Command Header ── */}
      <header className="relative z-20 px-4 sm:px-6 py-3.5 bg-white/95 backdrop-blur-md border-b border-bk-gold/30 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-[0_2px_12px_rgba(42,27,27,0.03)]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 rounded-xl bg-[#282828] hover:bg-black text-white transition active:scale-95 shrink-0"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>

          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-bk-red to-[#990510] text-white flex items-center justify-center shadow-md shadow-red-200/60 shrink-0">
            <LayoutGrid size={20} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-bk-charcoal truncate tracking-tight">
                Table &amp; Order Management
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                <Sparkles size={10} className="text-amber-600" />
                Live Floor
              </span>
            </div>
            <p className="text-[11px] font-medium text-gray-500 truncate">
              Dine-In hold billing with table tokens, automatic takeaway parcel pricing &amp; live queue
            </p>
          </div>
        </div>

        {/* Motion Segmented Tab Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center bg-[#FDF6ED] border border-bk-gold/35 rounded-2xl p-1 gap-1 shadow-2xs overflow-x-auto max-w-full">
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`relative px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isActive ? 'text-white' : 'text-bk-charcoal/75 hover:text-bk-red'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tableMgmtSectionPill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#A80610] shadow-sm"
                    />
                  )}
                  <Icon size={13.5} className="relative z-10 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                  {tab.id === 'dine-in' && occupiedCount > 0 && (
                    <span
                      className={`relative z-10 px-1.5 py-0.2 rounded-full text-[9.5px] font-black ${
                        isActive ? 'bg-white/25 text-white' : 'bg-amber-500 text-white'
                      }`}
                    >
                      {occupiedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onNavigateToBilling}
            className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1f1f1f] hover:bg-black text-white text-xs font-extrabold shadow-sm transition active:scale-95 cursor-pointer"
          >
            <UtensilsCrossed size={13.5} className="text-bk-gold" />
            <span>Open POS</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </header>

      {/* ── Scrollable Body ── */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
        {/* KPI Command Strip + Dine-In / Takeaway Pill Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch">
          {/* Card 1: Occupied Tables */}
          <motion.div
            whileHover={{ y: -2 }}
            onClick={() => setActiveSection('dine-in')}
            className="xl:col-span-3 cursor-pointer rounded-2xl bg-white border border-rose-100/90 px-4 py-3 shadow-2xs flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F42834] to-[#B80611] text-white flex items-center justify-center shadow-md shadow-red-200 shrink-0">
                <TableIllustration variant="table" colorClass="text-white scale-75" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-500 truncate">Occupied Tables</p>
                <p className="text-xl font-black text-bk-charcoal leading-tight tabular-nums">
                  {String(occupiedCount).padStart(2, '0')}
                  <span className="text-sm font-bold text-gray-400">
                    {' '}
                    / {String(tables.length).padStart(2, '0')}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0">
              <span className="text-[10.5px] font-extrabold text-[#DC0914]">
                {availableCount} free
              </span>
              <MiniSparkline color="#E4212B" points="2 14 C10 14, 15 4, 24 9 C32 13, 38 3, 44 6" />
            </div>
          </motion.div>

          {/* Card 2: Open Bills */}
          <motion.div
            whileHover={{ y: -2 }}
            onClick={() => setActiveSection('active-orders')}
            className="xl:col-span-3 cursor-pointer rounded-2xl bg-white border border-amber-100 px-4 py-3 shadow-2xs flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-100 to-amber-200 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                <ReceiptText size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-500 truncate">Open Bills</p>
                <p className="text-xl font-black text-bk-charcoal leading-tight tabular-nums">
                  {String(heldBills.length).padStart(2, '0')}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0">
              <span className="text-[10.5px] font-extrabold text-amber-700 tabular-nums">
                {curr}
                {formatShortAmount(runningHeldValue)}
              </span>
              <MiniSparkline color="#F59E0B" points="2 13 C12 7, 19 15, 28 7 C35 2, 40 9, 44 5" />
            </div>
          </motion.div>

          {/* Card 3: Takeaway Orders */}
          <motion.div
            whileHover={{ y: -2 }}
            onClick={() => setActiveSection('takeaway-parcel')}
            className="xl:col-span-3 cursor-pointer rounded-2xl bg-white border border-emerald-100 px-4 py-3 shadow-2xs flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 border border-emerald-300 text-emerald-700 flex items-center justify-center shrink-0">
                <Package size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-gray-500 truncate">Takeaway Orders</p>
                <p className="text-xl font-black text-bk-charcoal leading-tight tabular-nums">
                  {String(todayTakeAwayOrders.length).padStart(2, '0')}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0">
              <span className="text-[10.5px] font-extrabold text-emerald-600 tabular-nums">
                +{curr}
                {formatShortAmount(todayParcelFeesTotal)} fee
              </span>
              <MiniSparkline color="#10B981" points="2 15 C11 10, 18 12, 26 6 C33 10, 39 3, 44 4" />
            </div>
          </motion.div>

          {/* Card 4: Dine-In / Takeaway Pill Switcher */}
          <div className="xl:col-span-3 rounded-2xl bg-white border border-rose-100 p-2 shadow-2xs flex items-center justify-center gap-1.5">
            {(
              [
                { id: 'dine-in', label: 'Dine-In', icon: UtensilsCrossed },
                { id: 'takeaway-parcel', label: 'Takeaway / Parcel', icon: Package },
              ] as const
            ).map((modeBtn) => {
              const Icon = modeBtn.icon;
              const isModeActive = activeSection === modeBtn.id;
              return (
                <button
                  key={modeBtn.id}
                  type="button"
                  onClick={() => setActiveSection(modeBtn.id)}
                  className={`relative flex-1 py-2.5 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isModeActive ? 'text-white' : 'text-bk-charcoal hover:text-[#DC0914]'
                  }`}
                >
                  {isModeActive && (
                    <motion.span
                      layoutId="topQuickModeToggle"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#E4212B] to-[#B00610] shadow-md shadow-red-200/70"
                    />
                  )}
                  <Icon size={14} className="relative z-10 shrink-0" />
                  <span className="relative z-10 truncate">{modeBtn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Main Section Content Animated Transition ── */}
        <AnimatePresence mode="wait">
          {/* ═══════════════ 1. DINE IN FLOOR BOARD + RIGHT ORDER DRAWER ═══════════════ */}
          {activeSection === 'dine-in' && (
            <motion.section
              key="section-dine-in"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="flex flex-col lg:flex-row items-start gap-4"
            >
              {/* Left Panel: Floor & Table Overview */}
              <motion.div
                layout
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="flex-1 min-w-0 w-full bg-white rounded-3xl border border-rose-100 p-4 sm:p-5 shadow-2xs space-y-4"
              >
                {/* Header Row matching reference */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-[#DC0914]">
                      <LayoutGrid size={16} />
                    </div>
                    <h2 className="text-base font-black text-bk-charcoal tracking-tight">
                      Floor &amp; Table Overview
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        type="text"
                        value={floorSearch}
                        onChange={(e) => setFloorSearch(e.target.value)}
                        placeholder="Search table or token..."
                        className="pl-7 pr-2.5 py-1 rounded-full border border-rose-200 bg-[#fdf8f0] text-[11px] font-semibold text-bk-charcoal outline-none focus:border-[#DC0914] w-40 sm:w-44"
                      />
                    </div>

                    {/* Interactive Status Legend Dots */}
                    <div className="flex items-center gap-2.5 flex-wrap text-[11px] font-bold">
                      {(
                        [
                          { id: 'available', label: 'Available', dot: 'bg-emerald-500' },
                          { id: 'occupied', label: 'Occupied', dot: 'bg-[#E4212B]' },
                          { id: 'ready', label: 'Ready', dot: 'bg-amber-500' },
                          { id: 'bill-requested', label: 'Bill Requested', dot: 'bg-blue-500' },
                        ] as const
                      ).map((legend) => {
                        const active = floorFilter === legend.id;
                        return (
                          <button
                            key={legend.id}
                            type="button"
                            onClick={() =>
                              setFloorFilter((prev) => (prev === legend.id ? 'all' : legend.id))
                            }
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full transition cursor-pointer ${
                              active
                                ? 'bg-gray-900 text-white shadow-2xs'
                                : 'text-gray-600 hover:bg-rose-50'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${legend.dot}`} />
                            <span>{legend.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {cartCount > 0 && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-amber-900 flex items-center gap-1.5">
                      <PauseCircle size={14} className="text-amber-600" />
                      POS Cart Ready ({cartCount} item{cartCount === 1 ? '' : 's'} · {curr}
                      {formatShortAmount(cartSubtotal)}) — Select an Available table to Hold here
                    </span>
                    <button
                      type="button"
                      onClick={onNavigateToBilling}
                      className="text-[11px] font-black text-[#DC0914] hover:underline cursor-pointer"
                    >
                      Back to POS →
                    </button>
                  </div>
                )}

                {/* 4-Column Compact Table Tiles Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
                  {filteredFloorTables.map((table, idx) => {
                    const held = heldByTableId.get(table.id);
                    const status: HeldTableStatus | 'available' = held
                      ? held.tableStatus || 'occupied'
                      : 'available';
                    const isSelected = inspectedTableId === table.id;
                    const shortCode = getShortTableCode(table.name, idx);

                    const cardPalette =
                      status === 'available'
                        ? {
                            bg: 'bg-[#EEFBF3]',
                            border: isSelected ? 'border-emerald-600' : 'border-[#BCEAD0]',
                            iconColor: 'text-emerald-600',
                            badgeBg: 'bg-emerald-500 text-white',
                            textColor: 'text-emerald-700',
                            label: 'Available',
                            iconType: 'table' as const,
                          }
                        : status === 'ready'
                        ? {
                            bg: 'bg-[#FFF9EB]',
                            border: isSelected ? 'border-amber-600' : 'border-[#FCD998]',
                            iconColor: 'text-amber-600',
                            badgeBg: 'bg-amber-500 text-white',
                            textColor: 'text-amber-700',
                            label: 'Order Ready',
                            iconType: 'ready' as const,
                          }
                        : status === 'bill-requested'
                        ? {
                            bg: 'bg-[#EFF6FF]',
                            border: isSelected ? 'border-blue-600' : 'border-[#BFDBFE]',
                            iconColor: 'text-blue-600',
                            badgeBg: 'bg-blue-600 text-white',
                            textColor: 'text-blue-700',
                            label: 'Bill Requested',
                            iconType: 'bill' as const,
                          }
                        : {
                            bg: 'bg-[#FFF1F2]',
                            border: isSelected ? 'border-[#DC0914]' : 'border-[#FECDD3]',
                            iconColor: 'text-[#DC0914]',
                            badgeBg: 'bg-[#DC0914] text-white',
                            textColor: 'text-[#DC0914]',
                            label: 'Occupied',
                            iconType: 'table' as const,
                          };

                    return (
                      <motion.div
                        key={table.id}
                        layout
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          delay: Math.min(idx * 0.025, 0.2),
                          type: 'spring',
                          stiffness: 420,
                          damping: 30,
                        }}
                        whileHover={{ y: -3, scale: 1.015 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setShowFloorSwitchTable(false);
                          setInspectedTableId(table.id);
                        }}
                        className={`relative rounded-2xl border-2 px-3 py-4 flex flex-col items-center justify-center text-center cursor-pointer transition-shadow select-none min-h-[126px] ${
                          cardPalette.bg
                        } ${cardPalette.border} ${
                          isSelected
                            ? 'ring-4 ring-rose-500/15 shadow-[0_10px_25px_rgba(220,9,20,0.14)]'
                            : 'hover:shadow-md'
                        }`}
                      >
                        {/* Floating Selected Table Pill */}
                        {isSelected && (
                          <motion.span
                            layoutId="floorSelectedPillBadge"
                            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                            className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-white border border-amber-300 shadow-sm text-[9.5px] font-black text-amber-800 whitespace-nowrap flex items-center gap-1 z-10"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#DC0914]" />
                            Selected Table
                          </motion.span>
                        )}

                        {/* Top-Right Status Icon Badge */}
                        <span
                          className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center shadow-2xs ${cardPalette.badgeBg}`}
                        >
                          {status === 'ready' || status === 'bill-requested' ? (
                            <Bell size={10.5} />
                          ) : (
                            <Check size={11} strokeWidth={3} />
                          )}
                        </span>

                        {/* Center Icon */}
                        <div className="mb-1.5">
                          <TableIllustration
                            variant={cardPalette.iconType}
                            colorClass={cardPalette.iconColor}
                          />
                        </div>

                        {/* Code / Name */}
                        <p className="text-sm font-black text-bk-charcoal leading-tight">
                          {shortCode}{' '}
                          <span className="text-[10.5px] font-bold text-gray-500">
                            · {table.seats}P
                          </span>
                        </p>

                        {/* Status Label */}
                        <p className={`text-[11px] font-extrabold mt-0.5 ${cardPalette.textColor}`}>
                          {cardPalette.label}
                        </p>

                        {/* Elapsed Time for Held Bills */}
                        {held && (
                          <p className="text-[10px] font-bold text-gray-500 mt-0.5 flex items-center gap-1">
                            <Clock size={10} />
                            <span>{formatMinutesAgo(held.heldAt)}</span>
                          </p>
                        )}

                        {/* Bottom-Right Chevron Indicator on Selected Card */}
                        {isSelected && (
                          <span className="absolute bottom-2 right-2 w-5 h-5 rounded-full bg-[#DC0914] text-white flex items-center justify-center shadow-sm">
                            <ChevronRight size={12} strokeWidth={3} />
                          </span>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              {/* Right Slide-In Current Order Motion Panel */}
              <AnimatePresence mode="popLayout">
                {inspectedTable && (
                  <motion.aside
                    key="floor-right-inspector"
                    initial={{ opacity: 0, x: 48, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 48, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="w-full lg:w-[400px] xl:w-[430px] shrink-0 bg-white rounded-3xl border border-rose-200 shadow-[0_18px_45px_rgba(42,27,27,0.12)] overflow-hidden flex flex-col"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={inspectedTable.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                        className="flex flex-col"
                      >
                        {/* Panel Crimson Header */}
                        <div className="px-4 py-3 bg-gradient-to-r from-[#DC0914] via-[#E11D2E] to-[#B00610] text-white flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                              <TableIllustration
                                variant="table"
                                colorClass="text-white scale-75"
                              />
                            </div>
                            <h3 className="text-sm font-black truncate">
                              {inspectedTable.name} –{' '}
                              {inspectedHeldBill ? 'Current Order' : 'Available Table'}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-bk-charcoal text-[11px] font-black shadow-2xs">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  !inspectedHeldBill
                                    ? 'bg-emerald-500'
                                    : inspectedHeldBill.tableStatus === 'ready'
                                    ? 'bg-amber-500'
                                    : inspectedHeldBill.tableStatus === 'bill-requested'
                                    ? 'bg-blue-600'
                                    : 'bg-emerald-500 animate-pulse'
                                }`}
                              />
                              {!inspectedHeldBill
                                ? 'Available'
                                : inspectedHeldBill.tableStatus === 'ready'
                                ? 'Ready'
                                : inspectedHeldBill.tableStatus === 'bill-requested'
                                ? 'Bill Req.'
                                : 'Occupied'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setInspectedTableId(null)}
                              className="w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
                              aria-label="Close Table Inspector"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>

                        {inspectedHeldBill ? (
                          <div className="p-4 space-y-3">
                            {/* Time Since & Token Row */}
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-1.5 font-bold text-gray-600">
                                <Clock size={14} className="text-[#DC0914]" />
                                <span>
                                  Time Since:{' '}
                                  <strong className="text-bk-charcoal">
                                    {formatMinutesAgo(inspectedHeldBill.heldAt)}
                                  </strong>
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-black text-bk-charcoal">
                                <ReceiptText size={12} className="text-amber-600" />
                                Token: #{inspectedHeldBill.tokenNo}
                              </span>
                            </div>

                            {/* Food Mood Hero Banner */}
                            {bannerFoodImage && (
                              <div className="relative h-24 rounded-2xl overflow-hidden shadow-inner border border-rose-100">
                                <img
                                  src={bannerFoodImage}
                                  alt="Broasted Kozhi"
                                  className="w-full h-full object-cover object-center"
                                />
                                <div className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/35 to-black/75 flex items-center justify-end px-4">
                                  <div className="text-right">
                                    <p className="text-sm font-black italic text-white leading-tight drop-shadow">
                                      Good Food
                                    </p>
                                    <p className="text-sm font-black italic text-amber-300 leading-tight drop-shadow">
                                      Good Mood 💛
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Live Table Kitchen / Bill Status Switcher */}
                            <div className="flex items-center gap-1.5 bg-rose-50/70 border border-rose-100 rounded-xl p-1">
                              {(
                                [
                                  { id: 'occupied', label: 'Occupied', activeCls: 'bg-[#DC0914] text-white' },
                                  { id: 'ready', label: 'Order Ready', activeCls: 'bg-amber-500 text-white' },
                                  {
                                    id: 'bill-requested',
                                    label: 'Bill Req.',
                                    activeCls: 'bg-blue-600 text-white',
                                  },
                                ] as const
                              ).map((st) => {
                                const current = inspectedHeldBill.tableStatus || 'occupied';
                                const isActive = current === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() =>
                                      updateHeldBill(inspectedHeldBill.id, { tableStatus: st.id })
                                    }
                                    className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-extrabold transition cursor-pointer ${
                                      isActive
                                        ? `${st.activeCls} shadow-2xs`
                                        : 'text-gray-600 hover:bg-white'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Items List Header */}
                            <div className="grid grid-cols-12 text-[11px] font-extrabold text-gray-500 px-1 pb-1.5 border-b border-rose-100">
                              <span className="col-span-6">Item</span>
                              <span className="col-span-3 text-center">Qty</span>
                              <span className="col-span-3 text-right">Price</span>
                            </div>

                            {/* Scrollable Item Rows */}
                            <div className="max-h-[245px] overflow-y-auto divide-y divide-rose-50 pr-0.5">
                              {inspectedHeldBill.items.map((item) => {
                                const imgSrc =
                                  (item.itemId && itemImageMap.get(item.itemId)) ||
                                  itemImageMap.get(item.name.toLowerCase()) ||
                                  bannerFoodImage;
                                const lineTotal = roundCurrency(item.unitPrice * item.qty);
                                return (
                                  <div
                                    key={item.key}
                                    className="grid grid-cols-12 items-center gap-1.5 py-2 px-0.5"
                                  >
                                    <div className="col-span-6 flex items-center gap-2 min-w-0">
                                      {imgSrc ? (
                                        <img
                                          src={imgSrc}
                                          alt={item.name}
                                          className="w-9 h-9 rounded-lg object-cover border border-rose-100 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-9 h-9 rounded-lg bg-rose-50 flex items-center justify-center text-[#DC0914] font-black text-xs shrink-0">
                                          BK
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <p className="text-xs font-extrabold text-bk-charcoal truncate">
                                          {item.name}
                                        </p>
                                        {item.variant && (
                                          <p className="text-[10px] font-semibold text-gray-400 truncate">
                                            {item.variant}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="col-span-3 flex items-center justify-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateHeldItemQty(
                                            inspectedHeldBill,
                                            item.key,
                                            item.qty - 1
                                          )
                                        }
                                        className="w-6 h-6 rounded-md border border-gray-200 hover:border-[#DC0914] hover:text-[#DC0914] flex items-center justify-center transition cursor-pointer"
                                        aria-label="Decrease quantity"
                                      >
                                        <Minus size={11} />
                                      </button>
                                      <span className="w-5 text-center text-xs font-black tabular-nums">
                                        {item.qty}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateHeldItemQty(
                                            inspectedHeldBill,
                                            item.key,
                                            item.qty + 1
                                          )
                                        }
                                        className="w-6 h-6 rounded-md border border-gray-200 hover:border-[#DC0914] hover:text-[#DC0914] flex items-center justify-center transition cursor-pointer"
                                        aria-label="Increase quantity"
                                      >
                                        <Plus size={11} />
                                      </button>
                                    </div>

                                    <div className="col-span-3 flex items-center justify-end gap-1.5">
                                      <span className="text-xs font-black text-bk-charcoal tabular-nums">
                                        {curr}
                                        {formatShortAmount(lineTotal)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateHeldItemQty(inspectedHeldBill, item.key, 0)
                                        }
                                        className="p-1 text-gray-300 hover:text-red-600 transition cursor-pointer"
                                        title="Remove item"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Total Summary Strip */}
                            {(() => {
                              const sub = roundCurrency(
                                inspectedHeldBill.items.reduce(
                                  (s, i) => s + i.unitPrice * i.qty,
                                  0
                                )
                              );
                              const net = calculateDiscount(
                                sub,
                                inspectedHeldBill.discount
                              ).netTotal;
                              const qtySum = inspectedHeldBill.items.reduce(
                                (s, i) => s + i.qty,
                                0
                              );
                              return (
                                <div className="rounded-2xl bg-[#FFF8F9] border border-rose-100 p-3 flex items-center justify-between">
                                  <div>
                                    <p className="text-[11px] font-bold text-gray-500">
                                      {qtySum} Item{qtySum === 1 ? '' : 's'} ·{' '}
                                      {inspectedHeldBill.customerName || 'Walk-in Guest'}
                                    </p>
                                    <p className="text-[10.5px] font-semibold text-gray-400">
                                      Held {formatTimeShort(inspectedHeldBill.heldAt)}
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-[10px] font-bold uppercase text-gray-400">
                                      Running Total
                                    </p>
                                    <p className="text-xl font-black text-[#DC0914] tabular-nums">
                                      {curr}
                                      {formatShortAmount(net)}
                                    </p>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Switch Table Control */}
                            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] font-bold text-emerald-950">
                                  Table: <strong>{inspectedHeldBill.tableName}</strong>
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      convertHeldToTakeAway(inspectedHeldBill.id);
                                      onNavigateToBilling();
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-black border bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 transition cursor-pointer"
                                  >
                                    <Package size={11} className="text-[#DC0914]" />
                                    <span>Move to Parcel</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setShowFloorSwitchTable((v) => !v)}
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-black border transition cursor-pointer ${
                                      showFloorSwitchTable
                                        ? 'bg-[#DC0914] text-white border-[#DC0914]'
                                        : 'bg-white hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                    }`}
                                  >
                                    <ArrowLeftRight size={11} />
                                    <span>{showFloorSwitchTable ? 'Close' : 'Switch Table'}</span>
                                  </button>
                                </div>
                              </div>
                              {showFloorSwitchTable && (
                                <div className="grid grid-cols-3 gap-1.5 mt-2">
                                  {tables.map((tbl) => {
                                    const occupied = heldByTableId.get(tbl.id);
                                    const isCurrent = tbl.id === inspectedHeldBill.tableId;
                                    const disabled = isCurrent || Boolean(occupied);
                                    return (
                                      <button
                                        key={tbl.id}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => {
                                          if (switchHeldTable(inspectedHeldBill.id, tbl.id)) {
                                            setInspectedTableId(tbl.id);
                                            setShowFloorSwitchTable(false);
                                          }
                                        }}
                                        className={`px-2 py-1.5 rounded-lg border text-left transition ${
                                          isCurrent
                                            ? 'bg-[#1f1f1f] text-white border-[#1f1f1f] cursor-default'
                                            : occupied
                                            ? 'bg-amber-50/70 text-amber-800/70 border-amber-200 cursor-not-allowed'
                                            : 'bg-white hover:bg-emerald-100 text-emerald-950 border-emerald-300 cursor-pointer'
                                        }`}
                                      >
                                        <p className="text-[10.5px] font-black truncate">{tbl.name}</p>
                                        <p className="text-[9px] font-bold truncate opacity-80">
                                          {isCurrent
                                            ? 'Current'
                                            : occupied
                                            ? occupied.customerName || 'Busy'
                                            : 'Move here'}
                                        </p>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Primary Action Buttons */}
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleAddMoreItems(inspectedHeldBill)}
                                className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                              >
                                <Play size={13} fill="currentColor" />
                                <span>+ Add Items</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openSettleModal(inspectedHeldBill)}
                                className="btn-sheen py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer"
                              >
                                <CreditCard size={13.5} />
                                <span>Settle &amp; Print</span>
                              </button>
                            </div>

                            {confirmClearId === inspectedHeldBill.id ? (
                              <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                                <span className="text-[11px] font-bold text-red-700">
                                  Clear this table hold?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmClearId(null)}
                                    className="px-2 py-0.5 rounded-lg bg-white text-gray-600 text-[10.5px] font-bold border border-gray-200 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteHeldBill(inspectedHeldBill.id);
                                      setConfirmClearId(null);
                                    }}
                                    className="px-2 py-0.5 rounded-lg bg-red-600 text-white text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Confirm Clear
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmClearId(inspectedHeldBill.id)}
                                className="w-full py-1 text-[11px] font-bold text-gray-400 hover:text-red-600 transition text-center cursor-pointer"
                              >
                                Release / Cancel Table Hold
                              </button>
                            )}
                          </div>
                        ) : (
                          /* Available Table Panel State */
                          <div className="p-5 space-y-4">
                            {bannerFoodImage && (
                              <div className="relative h-28 rounded-2xl overflow-hidden border border-emerald-100 shadow-inner">
                                <img
                                  src={bannerFoodImage}
                                  alt="Broasted Kozhi"
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end p-3.5">
                                  <div>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black uppercase">
                                      {inspectedTable.seats} Seats Available
                                    </span>
                                    <p className="text-sm font-black text-white mt-1">
                                      Ready to Serve {inspectedTable.name}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 p-4 text-center space-y-1">
                              <Armchair size={26} className="mx-auto text-emerald-600" />
                              <p className="text-xs font-extrabold text-emerald-900">
                                {inspectedTable.name} is currently Free
                              </p>
                              <p className="text-[11px] text-emerald-700/80">
                                Start a Dine-In order now or hold your active POS cart onto this table with an auto Token #.
                              </p>
                            </div>

                            {cartCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleHoldCartOnTable(inspectedTable)}
                                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
                              >
                                <PauseCircle size={15} />
                                <span>
                                  Hold Active POS Cart ({cartCount} items · {curr}
                                  {formatShortAmount(cartSubtotal)})
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleStartOnTable(inspectedTable)}
                              className="btn-sheen w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md transition active:scale-95 cursor-pointer"
                            >
                              <UtensilsCrossed size={14} />
                              <span>Start Dine-In Order on {inspectedTable.name}</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.aside>
                )}
              </AnimatePresence>
            </motion.section>
          )}

          {/* ═══════════════ 2. TAKEAWAY PARCEL STUDIO ═══════════════ */}
          {activeSection === 'takeaway-parcel' && (
            <motion.section
              key="section-takeaway-parcel"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Pricing Engine Config Card */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-rose-100 p-5 shadow-2xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rose-100">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-200 flex items-center justify-center text-[#DC0914]">
                        <Package size={22} />
                      </div>
                      <div>
                        <h2 className="text-base font-black text-bk-charcoal">
                          Takeaway Parcel Charge Rules
                        </h2>
                        <p className="text-xs text-gray-500">
                          Automatically added to parcel bills based on item quantity
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateParcelConfig({ enabled: !parcelConfig.enabled })}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                        parcelConfig.enabled
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-gray-100 text-gray-600 border-gray-300'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          parcelConfig.enabled ? 'bg-emerald-500' : 'bg-gray-400'
                        }`}
                      />
                      <span>{parcelConfig.enabled ? 'Auto Parcel ON' : 'Auto Parcel OFF'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Single Item Parcel Fee */}
                    <div className="rounded-2xl border border-amber-200 bg-gradient-to-b from-amber-50/70 to-white p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10.5px] font-black uppercase">
                          Single Item (Qty = 1)
                        </span>
                        <span className="text-lg font-black text-[#DC0914] tabular-nums">
                          +{curr}
                          {parcelConfig.singleItemCharge}
                        </span>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-bold text-gray-600">
                          Packing Fee Amount ({curr})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={parcelConfig.singleItemCharge}
                          onChange={(e) =>
                            updateParcelConfig({
                              singleItemCharge: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1 w-full px-3.5 py-2 rounded-xl border border-amber-200 bg-white text-sm font-black text-bk-charcoal outline-none focus:border-[#DC0914]"
                        />
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[0, 5, 10, 15, 20].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => updateParcelConfig({ singleItemCharge: val })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                              parcelConfig.singleItemCharge === val
                                ? 'bg-[#DC0914] text-white border-[#DC0914]'
                                : 'bg-white text-gray-700 border-amber-200 hover:border-[#DC0914]'
                            }`}
                          >
                            {curr}
                            {val}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Multi Item Parcel Fee */}
                    <div className="rounded-2xl border border-rose-200 bg-gradient-to-b from-rose-50/70 to-white p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-[#DC0914] text-[10.5px] font-black uppercase">
                          Multi Item (Qty &gt; 1)
                        </span>
                        <span className="text-lg font-black text-[#DC0914] tabular-nums">
                          +{curr}
                          {parcelConfig.multiItemCharge}
                        </span>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-bold text-gray-600">
                          Multi-Pack Box Fee ({curr})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={parcelConfig.multiItemCharge}
                          onChange={(e) =>
                            updateParcelConfig({
                              multiItemCharge: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1 w-full px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-sm font-black text-bk-charcoal outline-none focus:border-[#DC0914]"
                        />
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[10, 15, 20, 25, 30].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => updateParcelConfig({ multiItemCharge: val })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                              parcelConfig.multiItemCharge === val
                                ? 'bg-[#DC0914] text-white border-[#DC0914]'
                                : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914]'
                            }`}
                          >
                            {curr}
                            {val}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Parcel Billing Simulator & Quick Launch */}
                <div className="lg:col-span-5 bg-gradient-to-br from-[#1b1b1b] via-[#241919] to-[#2e1014] text-white rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-bk-gold">
                        <Calculator size={14} />
                        Live Parcel Fee Simulator
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-gray-200">
                        Instant Preview
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div className="bg-white/10 rounded-2xl p-3">
                        <p className="text-[10.5px] font-bold text-gray-300">Parcel Qty</p>
                        <div className="flex items-center justify-between mt-1.5">
                          <button
                            type="button"
                            onClick={() => setSimQty((q) => Math.max(1, q - 1))}
                            className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 font-black cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-lg font-black tabular-nums">{simQty}</span>
                          <button
                            type="button"
                            onClick={() => setSimQty((q) => q + 1)}
                            className="w-7 h-7 rounded-lg bg-bk-red hover:bg-red-600 font-black cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="bg-white/10 rounded-2xl p-3">
                        <p className="text-[10.5px] font-bold text-gray-300">Items Subtotal</p>
                        <input
                          type="number"
                          min={0}
                          value={simSubtotal}
                          onChange={(e) => setSimSubtotal(Math.max(0, Number(e.target.value) || 0))}
                          className="mt-1.5 w-full bg-black/30 border border-white/15 rounded-lg px-2.5 py-1 text-sm font-black text-white outline-none focus:border-bk-gold"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2 text-xs">
                      <div className="flex justify-between text-gray-300">
                        <span>Food Items ({simQty} qty)</span>
                        <span className="font-bold tabular-nums">
                          {curr}
                          {simSubtotal.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-amber-300">
                        <span>
                          Parcel Charge ({simQty === 1 ? 'Single Item' : 'Multi Items'})
                        </span>
                        <span className="font-extrabold tabular-nums">
                          +{curr}
                          {simParcelFee.toFixed(2)}
                        </span>
                      </div>
                      <div className="border-t border-white/15 pt-2 flex justify-between text-base font-black text-white">
                        <span>Customer Total Bill</span>
                        <span className="text-bk-gold tabular-nums">
                          {curr}
                          {simTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartTakeAwayOrder}
                    className="btn-sheen w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#E4212B] to-[#B00610] hover:brightness-110 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-95 transition"
                  >
                    <Package size={16} />
                    <span>New Takeaway Parcel Bill</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </motion.section>
          )}

          {/* ═══════════════ 3. TABLE MANAGEMENT ═══════════════ */}
          {activeSection === 'table-management' && (
            <motion.section
              key="section-table-management"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-5"
            >
              {/* Add Table Studio */}
              <div className="bg-white rounded-3xl border border-rose-100 p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-[#DC0914]">
                      <SlidersHorizontal size={18} />
                    </div>
                    <div>
                      <h2 className="text-base font-black text-bk-charcoal">
                        Floor Table Designer
                      </h2>
                      <p className="text-xs text-gray-500">
                        Add tables, rename zones, or adjust seating capacity
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickNextTable}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs font-extrabold text-amber-900 transition active:scale-95 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Quick Add &ldquo;Table {tables.length + 1}&rdquo;</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-2 border-t border-rose-100">
                  <div className="md:col-span-5">
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">
                      Table Name / Label
                    </label>
                    <input
                      type="text"
                      value={newTableName}
                      onChange={(e) => setNewTableName(e.target.value)}
                      placeholder={`e.g. Table ${tables.length + 1}, VIP Booth, Patio 1`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddTableSubmit();
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-rose-200 bg-[#fdf8f0] text-sm font-bold text-bk-charcoal outline-none focus:border-[#DC0914]"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="text-[11px] font-bold text-gray-600 block mb-1">
                      Seat Capacity
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[2, 4, 6, 8].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setNewTableSeats(cnt)}
                          className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            newTableSeats === cnt
                              ? 'bg-[#1f1f1f] text-white border-[#1f1f1f]'
                              : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914]'
                          }`}
                        >
                          {cnt}P
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <button
                      type="button"
                      onClick={handleAddTableSubmit}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                    >
                      <Plus size={15} />
                      <span>Add Table</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Existing Tables Editor Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {tables.map((t) => {
                  const isBusy = heldByTableId.has(t.id);
                  const isEditingThis = editingTableId === t.id;
                  return (
                    <motion.div
                      key={t.id}
                      layout
                      className={`rounded-2xl border p-4 bg-white flex flex-col justify-between gap-3 ${
                        isBusy ? 'border-amber-300 bg-amber-50/30' : 'border-rose-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {isEditingThis ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingTableName}
                                onChange={(e) => setEditingTableName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingTableName.trim()) {
                                    updateTable(t.id, { name: editingTableName.trim() });
                                    setEditingTableId(null);
                                  }
                                }}
                                autoFocus
                                className="w-full px-2.5 py-1 rounded-lg border border-[#DC0914] text-sm font-black outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingTableName.trim()) {
                                    updateTable(t.id, { name: editingTableName.trim() });
                                  }
                                  setEditingTableId(null);
                                }}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-black text-bk-charcoal truncate">
                                {t.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTableId(t.id);
                                  setEditingTableName(t.name);
                                }}
                                className="p-1 text-gray-400 hover:text-[#DC0914] transition cursor-pointer"
                                title="Rename Table"
                              >
                                <Pencil size={12} />
                              </button>
                            </div>
                          )}
                          <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
                            {isBusy ? 'Occupied right now' : 'Available on floor'}
                          </p>
                        </div>

                        {isBusy ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0"
                            title="Cannot delete while a held bill is active"
                          >
                            <Lock size={10} />
                            Busy
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={tables.length <= 1}
                            onClick={() => deleteTable(t.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 transition cursor-pointer"
                            title={
                              tables.length <= 1 ? 'At least 1 table required' : 'Delete Table'
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-rose-100">
                        <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1">
                          <Users size={12} />
                          Seats
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateTable(t.id, { seats: Math.max(1, (Number(t.seats) || 4) - 1) })
                            }
                            className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-black text-bk-charcoal cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-7 text-center text-xs font-black tabular-nums">
                            {t.seats}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateTable(t.id, { seats: Math.min(24, (Number(t.seats) || 4) + 1) })
                            }
                            className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-black text-bk-charcoal cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
          )}

          {/* ═══════════════ 4. ACTIVE ORDERS QUEUE ═══════════════ */}
          {activeSection === 'active-orders' && (
            <motion.section
              key="section-active-orders"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-4"
            >
              {/* Queue Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-rose-100 p-3 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-800">
                    Active Holding Tables ({filteredHeldBills.length})
                  </h3>
                </div>

                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={activeSearch}
                    onChange={(e) => setActiveSearch(e.target.value)}
                    placeholder="Search token #, table, customer, phone..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-rose-200 bg-[#fdf8f0] text-xs font-semibold text-bk-charcoal outline-none focus:border-[#DC0914] w-64"
                  />
                </div>
              </div>

              {/* Held Dining Bills Section */}
              {filteredHeldBills.length === 0 ? (
                <div className="bg-white rounded-3xl border border-rose-100 py-14 text-center shadow-2xs">
                  <Clock size={30} className="mx-auto text-gray-300 mb-2" />
                  <p className="text-sm font-bold text-gray-600">
                    {heldBills.length === 0
                      ? 'No active held dining orders right now'
                      : 'No matching holding customer found'}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Completed bills can be viewed and filtered in Live Orders.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredHeldBills.map((held) => {
                    const sub = roundCurrency(
                      held.items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
                    );
                    const net = calculateDiscount(sub, held.discount).netTotal;
                    return (
                      <div
                        key={held.id}
                        className="rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-50 to-white p-4 shadow-2xs flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-[#1f1f1f] text-white text-xs font-black">
                                Token #{held.tokenNo}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-amber-200/80 text-amber-950 text-xs font-extrabold">
                                {held.tableName}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-gray-700 mt-1.5">
                              {held.customerName || 'Walk-in Dine-In'} · {formatElapsed(held.heldAt)}
                            </p>
                          </div>
                          <span className="text-lg font-black text-[#DC0914] tabular-nums">
                            {curr}
                            {net}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {held.items.map((it) => (
                            <span
                              key={it.key}
                              className="px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-gray-800"
                            >
                              {it.qty}× {it.name}
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddMoreItems(held)}
                            className="py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Play size={12} fill="currentColor" />
                            <span>Add Items</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openSettleModal(held)}
                            className="py-2 rounded-xl bg-[#DC0914] hover:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <CreditCard size={12} />
                            <span>Settle &amp; Print</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* ═══════════════ Express Held Table Settlement Modal ═══════════════ */}
      {createPortal(
        <AnimatePresence>
          {settlingBill && (
            <motion.div
              key="express-settle-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setSettlingBill(null)}
            >
              <motion.div
                key="express-settle-card"
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ type: 'spring', stiffness: 390, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-3xl bg-white border border-rose-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              >
                <div className="px-5 py-4 bg-gradient-to-r from-[#DC0914] to-[#9E0610] text-white flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-white/20 text-xs font-black">
                        {settlingBill.tableName}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-black/40 text-xs font-black">
                        Token #{settlingBill.tokenNo}
                      </span>
                    </div>
                    <h3 className="text-base font-black mt-1">Express Table Settlement</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSettlingBill(null)}
                    className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-4">
                  {/* Items recap */}
                  <div className="rounded-2xl bg-[#FFF8F9] border border-rose-100 p-3 max-h-40 overflow-y-auto space-y-1.5">
                    {settlingBill.items.map((it) => (
                      <div key={it.key} className="flex justify-between text-xs">
                        <span className="font-bold text-gray-800">
                          {it.qty}× {it.name}
                          {it.variant ? ` (${it.variant})` : ''}
                        </span>
                        <span className="font-black text-bk-charcoal tabular-nums">
                          {curr}
                          {roundCurrency(it.unitPrice * it.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Customer details */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={settleCustomerPhone}
                      onChange={(e) => setSettleCustomerPhone(e.target.value)}
                      placeholder="Contact No"
                      className="px-3 py-2 rounded-xl border border-rose-200 text-xs font-bold outline-none focus:border-[#DC0914]"
                    />
                    <input
                      type="text"
                      value={settleCustomerName}
                      onChange={(e) => setSettleCustomerName(e.target.value)}
                      placeholder="Customer Name"
                      className="px-3 py-2 rounded-xl border border-rose-200 text-xs font-bold outline-none focus:border-[#DC0914]"
                    />
                  </div>

                  {/* Discount quick row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap bg-rose-50/50 border border-rose-100 rounded-2xl p-2.5">
                    <span className="text-[11px] font-extrabold text-gray-600">Discount ({curr})</span>
                    <div className="flex items-center gap-1.5">
                      {[0, 10, 20, 50].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setSettleDiscount({ type: 'amount', value: v === 0 ? '' : String(v) })
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                            Number(settleDiscount.value || 0) === v
                              ? 'bg-[#DC0914] text-white border-[#DC0914]'
                              : 'bg-white text-gray-700 border-rose-200'
                          }`}
                        >
                          {v === 0 ? 'None' : `${curr}${v}`}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        value={settleDiscount.value}
                        onChange={(e) =>
                          setSettleDiscount({ type: 'amount', value: e.target.value })
                        }
                        placeholder="0"
                        className="w-16 px-2 py-1 rounded-lg border border-rose-200 text-xs font-black text-right outline-none"
                      />
                    </div>
                  </div>

                  {/* Payment Mode */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                      Payment Mode
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PAYMENT_MODES.map((mode) => {
                        const active = settlePaymentMode === mode;
                        const ModeIcon =
                          mode === 'UPI'
                            ? Smartphone
                            : mode === 'Card'
                            ? CreditCard
                            : mode === SPLIT_PAYMENT_MODE
                            ? Wallet
                            : Banknote;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setSettlePaymentMode(mode)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border flex items-center justify-center gap-1 transition cursor-pointer ${
                              active
                                ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914]'
                            }`}
                          >
                            <ModeIcon size={12.5} />
                            <span>{mode}</span>
                          </button>
                        );
                      })}
                    </div>

                    {settlePaymentMode === SPLIT_PAYMENT_MODE && settleSplit && (
                      <div className="grid grid-cols-2 gap-2.5 bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 text-xs">
                        <div>
                          <label className="text-[10px] font-bold text-gray-500">Cash ({curr})</label>
                          <input
                            type="number"
                            value={settleSplit.cash}
                            onChange={(e) => setSettleSplitCashInput(e.target.value)}
                            className="w-full mt-0.5 px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-black outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500">UPI ({curr})</label>
                          <div className="w-full mt-0.5 px-2.5 py-1 rounded-lg border border-amber-200 bg-white/70 font-black tabular-nums">
                            {settleSplit.upi.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Total & Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-rose-100">
                    <div>
                      <p className="text-[11px] font-bold text-gray-500">Final Payable</p>
                      <p className="text-2xl font-black text-[#DC0914] tabular-nums">
                        {curr}
                        {settleFinalTotal.toFixed(2)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCompleteSettle}
                      className="btn-sheen px-5 py-3 rounded-2xl bg-gradient-to-r from-[#DC0914] to-[#A80610] hover:brightness-110 text-white text-xs font-black flex items-center gap-2 shadow-lg cursor-pointer active:scale-95 transition"
                    >
                      <Check size={15} />
                      <span>Complete &amp; Print Invoice</span>
                    </button>
                  </div>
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
