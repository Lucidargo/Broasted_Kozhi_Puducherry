import { useEffect, useState, useCallback, useRef, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { CATEGORIES as INITIAL_CATEGORIES } from '../data/menuData';
import { INITIAL_STAFF, DEFAULT_SETTINGS } from '../data/defaultSeedData';
import { BillingContext, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } from './useBilling';
import {
  SPLIT_PAYMENT_MODE,
  roundCurrency,
  formatShortAmount,
  calculateDiscount,
} from '../utils/paymentUtils';
import { DEFAULT_PRICING_MODES } from '../utils/variantConfig';
import { getNextInvoiceNo, getNextTokenNo, parseInvoiceNo } from '../utils/invoiceUtils';
import {
  getHeldBillPaidAmount,
  getHeldBillRounds,
  mergeCartItems,
} from '../utils/tokenOrderUtils';
import {
  DEFAULT_STAFF_ROLES,
  DEFAULT_STAFF_SHIFTS,
  normalizeStaffList,
  DEFAULT_ADMIN_USER,
  DEFAULT_ADMIN_PASS,
} from '../utils/staffConfig';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  INITIAL_STOCK_ITEMS,
  hydrateStockItemImages,
  resolveStockItemImage,
} from '../utils/expenseStockDefaults';
import type {
  BillingContextValue,
  CartItem,
  ComboOffer,
  DiningTable,
  DiscountDraft,
  ExpenseEntryType,
  ExpenseLineItem,
  ExpenseRecord,
  FinalizeOrderMeta,
  HeldTableBill,
  MenuCategory,
  MenuItem,
  Order,
  OrderRound,
  OrderType,
  ParcelConfig,
  PaymentSplit,
  PricingMode,
  SplitDraft,
  StaffMember,
  StaffRoleOption,
  StaffShiftOption,
  StockExpenseCategory,
  StockItem,
  StockUsageLog,
  StoreSettings,
  TabBillDraft,
  TokenClosePaymentInput,
  TokenPaymentRecord,
  TokenRoundOrderInput,
} from '../types/billing';

const ORDERS_KEY = 'bk_orders_v1';
const COUNTER_KEY = 'bk_invoice_counter_v1';
const SETTINGS_KEY = 'bk_settings_v2';
const MENU_KEY = 'bk_menu_categories_v2';
const STAFF_KEY = 'bk_staff_list_v1';
const STAFF_ROLES_KEY = 'bk_staff_roles_v1';
const STAFF_SHIFTS_KEY = 'bk_staff_shifts_v1';
const CURRENT_USER_KEY = 'bk_current_user_v1';
const ZOOM_KEY = 'bk_ui_zoom_v1';
const PRICING_MODES_KEY = 'bk_pricing_modes_v1';
const COMBO_OFFERS_KEY = 'bk_combo_offers_v1';
const TABLES_KEY = 'bk_dining_tables_v1';
const HELD_BILLS_KEY = 'bk_held_bills_v1';
const PARCEL_CONFIG_KEY = 'bk_parcel_config_v1';
const ORDER_TYPE_KEY = 'bk_order_type_v1';
const STOCK_ITEMS_KEY = 'bk_stock_items_v1';
const EXPENSES_KEY = 'bk_expenses_v1';
const STOCK_USAGE_LOGS_KEY = 'bk_stock_usage_logs_v1';
const EXPENSE_CATEGORIES_KEY = 'bk_expense_categories_v1';

const DEFAULT_TABLES: DiningTable[] = Array.from({ length: 8 }, (_, idx) => ({
  id: `table-${idx + 1}`,
  name: `Table ${idx + 1}`,
  seats: idx < 4 ? 4 : 6,
}));

const DEFAULT_PARCEL_CONFIG: ParcelConfig = {
  enabled: true,
  singleItemCharge: 10,
  multiItemCharge: 20,
  deliveryEnabled: true,
  homeDeliveryCharge: 30,
  freeDeliveryAbove: 0,
  deliveryIncludeParcel: false,
};

function buildTokenPaymentSummary(
  payments: TokenPaymentRecord[],
  fallbackMode = 'Cash'
): { paymentMode: string; paymentSplit: PaymentSplit | null } {
  if (!payments || payments.length === 0) {
    return { paymentMode: fallbackMode, paymentSplit: null };
  }
  let cashSum = 0;
  let upiSum = 0;
  let hasCard = false;
  let lastMode = fallbackMode;

  for (const p of payments) {
    const amt = Number(p.amount) || 0;
    if (amt <= 0) continue;
    lastMode = p.mode || lastMode;
    if (p.mode === SPLIT_PAYMENT_MODE && p.split) {
      cashSum = roundCurrency(cashSum + (Number(p.split.cash) || 0));
      upiSum = roundCurrency(upiSum + (Number(p.split.upi) || 0));
    } else if (p.mode === 'Cash') {
      cashSum = roundCurrency(cashSum + amt);
    } else if (p.mode === 'UPI') {
      upiSum = roundCurrency(upiSum + amt);
    } else if (p.mode === 'Card') {
      hasCard = true;
    }
  }

  if (cashSum > 0 && upiSum > 0) {
    return {
      paymentMode: SPLIT_PAYMENT_MODE,
      paymentSplit: { cash: cashSum, upi: upiSum },
    };
  }
  if (cashSum > 0 && !hasCard) {
    return { paymentMode: 'Cash', paymentSplit: null };
  }
  if (upiSum > 0 && !hasCard) {
    return { paymentMode: 'UPI', paymentSplit: null };
  }
  return { paymentMode: hasCard ? 'Card' : lastMode, paymentSplit: null };
}

function clampZoom(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 100;
  const stepped = Math.round(num / ZOOM_STEP) * ZOOM_STEP;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, stepped));
}

function loadZoom(): number {
  try {
    const raw = localStorage.getItem(ZOOM_KEY);
    return raw ? clampZoom(raw) : 100;
  } catch {
    return 100;
  }
}

function loadStaff(): StaffMember[] {
  try {
    const raw = localStorage.getItem(STAFF_KEY);
    const parsed = raw ? JSON.parse(raw) : INITIAL_STAFF;
    const normalized = normalizeStaffList(parsed);
    return normalized.length > 0 ? normalized : INITIAL_STAFF;
  } catch {
    return INITIAL_STAFF;
  }
}

function loadStaffRoles(): StaffRoleOption[] {
  try {
    const raw = localStorage.getItem(STAFF_ROLES_KEY);
    if (!raw) return DEFAULT_STAFF_ROLES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as StaffRoleOption[]) : DEFAULT_STAFF_ROLES;
  } catch {
    return DEFAULT_STAFF_ROLES;
  }
}

function loadStaffShifts(): StaffShiftOption[] {
  try {
    const raw = localStorage.getItem(STAFF_SHIFTS_KEY);
    if (!raw) return DEFAULT_STAFF_SHIFTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as StaffShiftOption[]) : DEFAULT_STAFF_SHIFTS;
  } catch {
    return DEFAULT_STAFF_SHIFTS;
  }
}

function loadCurrentUser(): StaffMember | null {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    return raw ? (JSON.parse(raw) as StaffMember) : null;
  } catch {
    return null;
  }
}

function loadPricingModes(): PricingMode[] {
  try {
    const raw = localStorage.getItem(PRICING_MODES_KEY);
    if (!raw) return DEFAULT_PRICING_MODES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as PricingMode[]) : DEFAULT_PRICING_MODES;
  } catch {
    return DEFAULT_PRICING_MODES;
  }
}

function normalizeLoadedOrders(parsed: unknown): Order[] {
  if (!Array.isArray(parsed)) return [];
  return (parsed as Order[]).map((o) => {
    const inv = parseInvoiceNo(o?.invoiceNo);
    const tok = Number(o?.tokenNo || 0);
    if (inv && inv.isPrefixed && inv.seq < 1000 && tok >= 1000) {
      return { ...o, tokenNo: inv.seq };
    }
    return o;
  });
}

function loadOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    return normalizeLoadedOrders(JSON.parse(raw));
  } catch {
    return [];
  }
}

function loadSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<StoreSettings>) };
    }
    const legacyRaw = localStorage.getItem('bk_settings_v1');
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<StoreSettings>;
      if (legacy?.selectedPrinter) {
        return { ...DEFAULT_SETTINGS, selectedPrinter: legacy.selectedPrinter };
      }
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadCategories(): MenuCategory[] {
  try {
    const raw = localStorage.getItem(MENU_KEY);
    if (!raw) return INITIAL_CATEGORIES;
    const saved = JSON.parse(raw) as MenuCategory[];

    const initCatMap = new Map<string, MenuCategory>();
    const initItemMap = new Map<string, MenuItem>();

    INITIAL_CATEGORIES.forEach((c) => {
      initCatMap.set(c.id, c);
      (c.items || []).forEach((i) => initItemMap.set(i.id, i));
    });

    return saved.map((cat) => {
      const initCat = initCatMap.get(cat.id);
      const isCustomCatImg =
        cat.image &&
        (cat.image.startsWith('data:') || cat.image.startsWith('http://') || cat.image.startsWith('https://'));
      const catImage = isCustomCatImg ? cat.image : initCat ? initCat.image : cat.image;

      const items = (cat.items || []).map((item) => {
        const initItem = initItemMap.get(item.id);
        const isCustomItemImg =
          item.image &&
          (item.image.startsWith('data:') || item.image.startsWith('http://') || item.image.startsWith('https://'));
        const itemImage = isCustomItemImg ? item.image : initItem ? initItem.image : item.image;

        return {
          ...item,
          image: itemImage,
        };
      });

      return {
        ...cat,
        image: catImage,
        items,
      };
    });
  } catch {
    return INITIAL_CATEGORIES;
  }
}

const UNUSED_DEFAULT_SEED_IDS = new Set([
  'stk-cooking-oil',
  'stk-tomato',
  'stk-chicken-meat',
  'stk-onion',
  'stk-potato',
  'stk-spices',
  'stk-packaging',
]);

function normalizeStockItemRecord(it: StockItem): StockItem {
  const curr = Math.max(0, roundCurrency(Number(it.currentStock) || 0));
  const used = Math.max(0, roundCurrency(Number(it.usedTotal) || 0));
  const purchased = Math.max(
    roundCurrency(Number(it.purchasedTotal) || 0),
    roundCurrency(curr + used)
  );
  return {
    ...it,
    currentStock: curr,
    usedTotal: used,
    purchasedTotal: purchased,
  };
}

function loadStockItems(): StockItem[] {
  try {
    const raw = localStorage.getItem(STOCK_ITEMS_KEY);
    if (!raw) return INITIAL_STOCK_ITEMS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_STOCK_ITEMS;
    const hydrated = hydrateStockItemImages(parsed as StockItem[])
      .map(normalizeStockItemRecord)
      .filter(
        (it) =>
          !(
            UNUSED_DEFAULT_SEED_IDS.has(it.id) &&
            it.currentStock === 0 &&
            (it.purchasedTotal || 0) === 0 &&
            (it.usedTotal || 0) === 0
          )
      );
    return hydrated;
  } catch {
    return INITIAL_STOCK_ITEMS;
  }
}

function loadExpenseCategories(): StockExpenseCategory[] {
  try {
    const raw = localStorage.getItem(EXPENSE_CATEGORIES_KEY);
    if (!raw) return DEFAULT_EXPENSE_CATEGORIES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as StockExpenseCategory[])
      : DEFAULT_EXPENSE_CATEGORIES;
  } catch {
    return DEFAULT_EXPENSE_CATEGORIES;
  }
}

function loadExpenses(): ExpenseRecord[] {
  try {
    const raw = localStorage.getItem(EXPENSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExpenseRecord[]) : [];
  } catch {
    return [];
  }
}

function loadStockUsageLogs(): StockUsageLog[] {
  try {
    const raw = localStorage.getItem(STOCK_USAGE_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StockUsageLog[]) : [];
  } catch {
    return [];
  }
}

export function BillingProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>(loadOrders);
  const [stockItems, setStockItems] = useState<StockItem[]>(loadStockItems);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(loadExpenses);
  const [stockUsageLogs, setStockUsageLogs] = useState<StockUsageLog[]>(loadStockUsageLogs);
  const [expenseCategories, setExpenseCategories] =
    useState<StockExpenseCategory[]>(loadExpenseCategories);
  const stockItemsRef = useRef<StockItem[]>(stockItems);
  const expensesRef = useRef<ExpenseRecord[]>(expenses);
  const usageLogsRef = useRef<StockUsageLog[]>(stockUsageLogs);
  const ordersHydratedRef = useRef<boolean>(
    orders.length > 0 || typeof window === 'undefined' || !window.electronAPI?.readFileData
  );
  const ordersMutatedLocallyRef = useRef<boolean>(false);
  const expensesDataHydratedRef = useRef<boolean>(
    stockItems.length > 0 ||
      expenses.length > 0 ||
      stockUsageLogs.length > 0 ||
      typeof window === 'undefined' ||
      !window.electronAPI?.readFileData
  );
  const expensesMutatedLocallyRef = useRef<boolean>(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(loadSettings);
  const [categories, setCategories] = useState<MenuCategory[]>(loadCategories);
  const [pricingModes, setPricingModes] = useState<PricingMode[]>(loadPricingModes);
  const [staffList, setStaffList] = useState<StaffMember[]>(loadStaff);
  const [staffRoles, setStaffRoles] = useState<StaffRoleOption[]>(loadStaffRoles);
  const [staffShifts, setStaffShifts] = useState<StaffShiftOption[]>(loadStaffShifts);
  const [currentUser, setCurrentUser] = useState<StaffMember | null>(loadCurrentUser);
  const [zoomLevel, setZoomLevelState] = useState<number>(loadZoom);
  const [zoomHudVisible, setZoomHudVisible] = useState(false);
  const zoomHudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setZoomLevel = useCallback((nextOrUpdater: number | ((prev: number) => number), showHud = false) => {
    setZoomLevelState((prev) => {
      const target = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      return clampZoom(target);
    });
    if (showHud) {
      setZoomHudVisible(true);
      if (zoomHudTimerRef.current) clearTimeout(zoomHudTimerRef.current);
      zoomHudTimerRef.current = setTimeout(() => {
        setZoomHudVisible(false);
      }, 1800);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (zoomHudTimerRef.current) clearTimeout(zoomHudTimerRef.current);
    };
  }, []);

  const zoomIn = useCallback(
    (showHud = false) => setZoomLevel((z) => z + ZOOM_STEP, showHud),
    [setZoomLevel]
  );

  const zoomOut = useCallback(
    (showHud = false) => setZoomLevel((z) => z - ZOOM_STEP, showHud),
    [setZoomLevel]
  );

  const resetZoom = useCallback(
    (showHud = false) => setZoomLevel(100, showHud),
    [setZoomLevel]
  );

  useEffect(() => {
    try {
      localStorage.setItem(ZOOM_KEY, String(zoomLevel));
    } catch {
      // ignore storage errors
    }

    const factor = zoomLevel / 100;
    if (window.electronAPI?.setZoomFactor) {
      window.electronAPI.setZoomFactor(factor);
      document.documentElement.removeAttribute('data-css-zoom');
      document.documentElement.style.removeProperty('--bk-zoom');
    } else {
      document.documentElement.setAttribute('data-css-zoom', 'true');
      document.documentElement.style.setProperty('--bk-zoom', String(factor));
    }
  }, [zoomLevel]);

  useEffect(() => {
    const handleZoomKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        zoomIn(true);
      } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        zoomOut(true);
      } else if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        resetZoom(true);
      }
    };
    window.addEventListener('keydown', handleZoomKeyDown);
    return () => window.removeEventListener('keydown', handleZoomKeyDown);
  }, [zoomIn, zoomOut, resetZoom]);

  const [customerName, setCustomerNameState] = useState('');
  const [customerPhone, setCustomerPhoneState] = useState('');
  const [deliveryAddress, setDeliveryAddressState] = useState('');
  const [deliveryChargeOverride, setDeliveryChargeOverrideState] = useState<number | null>(null);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [splitDraft, setSplitDraft] = useState<SplitDraft>({ source: null, value: '' });
  const [discountDraft, setDiscountDraft] = useState<DiscountDraft>({ type: 'amount', value: '' });

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [recentlyUpdatedInvoice, setRecentlyUpdatedInvoice] = useState<string | number | null>(null);

  const [orderType, setOrderTypeState] = useState<OrderType>(() => {
    try {
      const saved = localStorage.getItem(ORDER_TYPE_KEY);
      if (saved === 'take-away' || saved === 'home-delivery') return saved;
      return 'dine-in';
    } catch {
      return 'dine-in';
    }
  });

  const [tables, setTables] = useState<DiningTable[]>(() => {
    try {
      const saved = localStorage.getItem(TABLES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_TABLES;
  });

  const [heldBills, setHeldBills] = useState<HeldTableBill[]>(() => {
    try {
      const saved = localStorage.getItem(HELD_BILLS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const list = parsed as HeldTableBill[];
          const maxBkOrderSeq = orders.reduce((max, o) => {
            const p = parseInvoiceNo(o?.invoiceNo);
            return p && p.isPrefixed && p.seq > max ? p.seq : max;
          }, 0);
          if (maxBkOrderSeq < 1000 && list.some((h) => Number(h.tokenNo || 0) >= 1000)) {
            let nextSeq = maxBkOrderSeq;
            return list.map((h) => {
              const t = Number(h.tokenNo || 0);
              if (t >= 1000 || t <= 0) {
                nextSeq += 1;
                return { ...h, tokenNo: nextSeq };
              }
              return h;
            });
          }
          return list;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [parcelConfig, setParcelConfig] = useState<ParcelConfig>(() => {
    try {
      const saved = localStorage.getItem(PARCEL_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            enabled: parsed.enabled !== false,
            singleItemCharge: Number.isFinite(Number(parsed.singleItemCharge))
              ? Math.max(0, Number(parsed.singleItemCharge))
              : 10,
            multiItemCharge: Number.isFinite(Number(parsed.multiItemCharge))
              ? Math.max(0, Number(parsed.multiItemCharge))
              : 20,
            deliveryEnabled: parsed.deliveryEnabled !== false,
            homeDeliveryCharge: Number.isFinite(Number(parsed.homeDeliveryCharge))
              ? Math.max(0, Number(parsed.homeDeliveryCharge))
              : 30,
            freeDeliveryAbove: Number.isFinite(Number(parsed.freeDeliveryAbove))
              ? Math.max(0, Number(parsed.freeDeliveryAbove))
              : 0,
            deliveryIncludeParcel: Boolean(parsed.deliveryIncludeParcel),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PARCEL_CONFIG;
  });

  const [selectedTableId, setSelectedTableIdState] = useState<string | null>(null);
  const [activeTokenNo, setActiveTokenNo] = useState<number | null>(null);
  const [addingExtraTokenId, setAddingExtraTokenIdState] = useState<string | null>(null);
  const [dineInGateTrigger] = useState<number>(0);
  const [pendingModeSwitch, setPendingModeSwitch] = useState<OrderType | null>(null);
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [tableModalTab, setTableModalTab] = useState<'tables' | 'held' | 'manage'>('tables');

  const cartRef = useRef<CartItem[]>(cart);
  const heldBillsRef = useRef<HeldTableBill[]>(heldBills);
  const tablesRef = useRef<DiningTable[]>(tables);
  const ordersRef = useRef<Order[]>(orders);
  const splitDraftRef = useRef<SplitDraft>(splitDraft);
  const isCartOpenRef = useRef<boolean>(isCartOpen);
  const activeBillingTabIdRef = useRef<string>('tab-initial');
  const [activeBillingTabId, setActiveBillingTabId] = useState<string>('tab-initial');
  const tabDraftsRef = useRef<Record<string, TabBillDraft>>({});
  const [tabCartCounts, setTabCartCounts] = useState<Record<string, number>>({});
  const dineInMetaRef = useRef({
    orderType,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryChargeOverride,
    selectedTableId,
    activeTokenNo,
    addingExtraTokenId,
    editingOrder,
    discountDraft,
    paymentMode,
  });

  useEffect(() => {
    cartRef.current = cart;
    heldBillsRef.current = heldBills;
    tablesRef.current = tables;
    ordersRef.current = orders;
    splitDraftRef.current = splitDraft;
    isCartOpenRef.current = isCartOpen;
    dineInMetaRef.current = {
      orderType,
      customerName,
      customerPhone,
      deliveryAddress,
      deliveryChargeOverride,
      selectedTableId,
      activeTokenNo,
      addingExtraTokenId,
      editingOrder,
      discountDraft,
      paymentMode,
    };
  }, [
    cart,
    heldBills,
    tables,
    orders,
    splitDraft,
    isCartOpen,
    orderType,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryChargeOverride,
    selectedTableId,
    activeTokenNo,
    addingExtraTokenId,
    editingOrder,
    discountDraft,
    paymentMode,
  ]);

  const switchBillingTab = useCallback((nextTabId: string) => {
    const prevTabId = activeBillingTabIdRef.current;
    if (!nextTabId || prevTabId === nextTabId) return;

    const prevCart = cartRef.current;
    const prevMeta = dineInMetaRef.current;
    tabDraftsRef.current[prevTabId] = {
      cart: prevCart.map((c) => ({ ...c })),
      customerName: prevMeta.customerName,
      customerPhone: prevMeta.customerPhone,
      deliveryAddress: prevMeta.deliveryAddress,
      deliveryChargeOverride: prevMeta.deliveryChargeOverride,
      paymentMode: prevMeta.paymentMode,
      splitDraft: { ...splitDraftRef.current },
      discountDraft: { ...prevMeta.discountDraft },
      editingOrder: prevMeta.editingOrder,
      orderType: prevMeta.orderType,
      selectedTableId: prevMeta.selectedTableId,
      activeTokenNo: prevMeta.activeTokenNo,
      addingExtraTokenId: prevMeta.addingExtraTokenId,
      isCartOpen: isCartOpenRef.current,
    };

    const defaultOrderType: OrderType = (() => {
      try {
        const saved = localStorage.getItem(ORDER_TYPE_KEY);
        if (saved === 'take-away' || saved === 'home-delivery') return saved;
        return 'dine-in';
      } catch {
        return 'dine-in';
      }
    })();

    const rawNextDraft: TabBillDraft = tabDraftsRef.current[nextTabId] || {
      cart: [],
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      deliveryChargeOverride: null,
      paymentMode: 'Cash',
      splitDraft: { source: null, value: '' },
      discountDraft: { type: 'amount', value: '' },
      editingOrder: null,
      orderType: defaultOrderType,
      selectedTableId: null,
      activeTokenNo: null,
      addingExtraTokenId: null,
      isCartOpen: false,
    };

    const isStaleDeletedToken =
      rawNextDraft.orderType === 'dine-in' &&
      !rawNextDraft.editingOrder &&
      ((rawNextDraft.activeTokenNo !== null &&
        !heldBillsRef.current.some((h) => h.tokenNo === rawNextDraft.activeTokenNo)) ||
        (rawNextDraft.addingExtraTokenId &&
          !heldBillsRef.current.some((h) => h.id === rawNextDraft.addingExtraTokenId)));

    const nextDraft: TabBillDraft = isStaleDeletedToken
      ? {
          ...rawNextDraft,
          cart: [],
          customerName: '',
          customerPhone: '',
          deliveryAddress: '',
          deliveryChargeOverride: null,
          paymentMode: 'Cash',
          splitDraft: { source: null, value: '' },
          discountDraft: { type: 'amount', value: '' },
          selectedTableId: null,
          activeTokenNo: null,
          addingExtraTokenId: null,
          isCartOpen: false,
        }
      : rawNextDraft;

    if (isStaleDeletedToken) {
      tabDraftsRef.current[nextTabId] = nextDraft;
    }

    const nextCart = nextDraft.cart.map((c) => ({ ...c }));
    activeBillingTabIdRef.current = nextTabId;
    cartRef.current = nextCart;
    splitDraftRef.current = { ...nextDraft.splitDraft };
    isCartOpenRef.current = nextDraft.isCartOpen;
    dineInMetaRef.current = {
      orderType: nextDraft.orderType,
      customerName: nextDraft.customerName,
      customerPhone: nextDraft.customerPhone,
      deliveryAddress: nextDraft.deliveryAddress || '',
      deliveryChargeOverride: nextDraft.deliveryChargeOverride ?? null,
      selectedTableId: nextDraft.selectedTableId,
      activeTokenNo: nextDraft.activeTokenNo,
      addingExtraTokenId: nextDraft.addingExtraTokenId ?? null,
      editingOrder: nextDraft.editingOrder,
      discountDraft: { ...nextDraft.discountDraft },
      paymentMode: nextDraft.paymentMode,
    };

    setActiveBillingTabId(nextTabId);
    setCart(nextCart);
    setCustomerNameState(nextDraft.customerName);
    setCustomerPhoneState(nextDraft.customerPhone);
    setDeliveryAddressState(nextDraft.deliveryAddress || '');
    setDeliveryChargeOverrideState(nextDraft.deliveryChargeOverride ?? null);
    setPaymentMode(nextDraft.paymentMode);
    setSplitDraft({ ...nextDraft.splitDraft });
    setDiscountDraft({ ...nextDraft.discountDraft });
    setEditingOrder(nextDraft.editingOrder);
    setOrderTypeState(nextDraft.orderType);
    setSelectedTableIdState(nextDraft.selectedTableId);
    setActiveTokenNo(nextDraft.activeTokenNo);
    setAddingExtraTokenIdState(nextDraft.addingExtraTokenId ?? null);
    setIsCartOpen(nextDraft.isCartOpen);
    setPendingModeSwitch(null);

    const prevQty = prevCart.reduce((s, c) => s + (Number(c.qty) || 0), 0);
    const nextQty = nextCart.reduce((s, c) => s + (Number(c.qty) || 0), 0);
    setTabCartCounts((prevCounts) => ({
      ...prevCounts,
      [prevTabId]: prevQty,
      [nextTabId]: nextQty,
    }));
  }, []);

  const removeBillingTabDraft = useCallback((tabId: string) => {
    delete tabDraftsRef.current[tabId];
    setTabCartCounts((prev) => {
      if (!(tabId in prev)) return prev;
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
  }, []);

  const setSelectedTableId: Dispatch<SetStateAction<string | null>> = useCallback((nextOrUpdater) => {
    setSelectedTableIdState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      dineInMetaRef.current.selectedTableId = next;
      return next;
    });
  }, []);

  const setCustomerName: Dispatch<SetStateAction<string>> = useCallback((nextOrUpdater) => {
    setCustomerNameState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      dineInMetaRef.current.customerName = next;
      return next;
    });
  }, []);

  const setCustomerPhone: Dispatch<SetStateAction<string>> = useCallback((nextOrUpdater) => {
    setCustomerPhoneState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      dineInMetaRef.current.customerPhone = next;
      return next;
    });
  }, []);

  const setDeliveryAddress: Dispatch<SetStateAction<string>> = useCallback((nextOrUpdater) => {
    setDeliveryAddressState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      dineInMetaRef.current.deliveryAddress = next;
      return next;
    });
  }, []);

  const setDeliveryChargeOverride: Dispatch<SetStateAction<number | null>> = useCallback(
    (nextOrUpdater) => {
      setDeliveryChargeOverrideState((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        dineInMetaRef.current.deliveryChargeOverride = next;
        return next;
      });
    },
    []
  );

  const setOrderType = useCallback(
    (nextOrUpdater: OrderType | ((prev: OrderType) => OrderType)) => {
      setOrderTypeState((prev) => {
        const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
        dineInMetaRef.current.orderType = next;
        try {
          localStorage.setItem(ORDER_TYPE_KEY, next);
        } catch {
          // ignore
        }
        if (next === 'take-away' || next === 'home-delivery') {
          setSelectedTableIdState(null);
          setActiveTokenNo(null);
          dineInMetaRef.current.selectedTableId = null;
          dineInMetaRef.current.activeTokenNo = null;
        }
        return next;
      });
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(TABLES_KEY, JSON.stringify(tables));
      window.electronAPI?.writeFileData?.('tables.json', tables);
    } catch {
      // ignore
    }
  }, [tables]);

  useEffect(() => {
    try {
      localStorage.setItem(HELD_BILLS_KEY, JSON.stringify(heldBills));
      window.electronAPI?.writeFileData?.('held_bills.json', heldBills);
    } catch {
      // ignore
    }
  }, [heldBills]);

  useEffect(() => {
    try {
      localStorage.setItem(PARCEL_CONFIG_KEY, JSON.stringify(parcelConfig));
      window.electronAPI?.writeFileData?.('parcel_config.json', parcelConfig);
    } catch {
      // ignore
    }
  }, [parcelConfig]);

  const updateParcelConfig = useCallback((patch: Partial<ParcelConfig>) => {
    setParcelConfig((prev) => ({
      ...prev,
      ...patch,
      singleItemCharge:
        patch.singleItemCharge !== undefined
          ? Math.max(0, roundCurrency(patch.singleItemCharge))
          : prev.singleItemCharge,
      multiItemCharge:
        patch.multiItemCharge !== undefined
          ? Math.max(0, roundCurrency(patch.multiItemCharge))
          : prev.multiItemCharge,
      homeDeliveryCharge:
        patch.homeDeliveryCharge !== undefined
          ? Math.max(0, roundCurrency(patch.homeDeliveryCharge))
          : prev.homeDeliveryCharge ?? 30,
      freeDeliveryAbove:
        patch.freeDeliveryAbove !== undefined
          ? Math.max(0, roundCurrency(patch.freeDeliveryAbove))
          : prev.freeDeliveryAbove ?? 0,
    }));
  }, []);

  const addTable = useCallback((name: string, seats = 4): DiningTable | null => {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const newTable: DiningTable = {
      id: `table-${Date.now()}`,
      name: cleanName,
      seats: Math.max(1, Math.round(Number(seats) || 4)),
    };
    setTables((prev) => [...prev, newTable]);
    return newTable;
  }, []);

  const updateTable = useCallback((id: string, patch: Partial<DiningTable>) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              ...(patch.name !== undefined ? { name: patch.name.trim() || t.name } : {}),
              ...(patch.seats !== undefined
                ? { seats: Math.max(1, Math.round(Number(patch.seats) || t.seats)) }
                : {}),
            }
          : t
      )
    );
    if (patch.name?.trim()) {
      const nextName = patch.name.trim();
      setHeldBills((prev) =>
        prev.map((b) => (b.tableId === id ? { ...b, tableName: nextName } : b))
      );
    }
  }, []);

  const deleteTable = useCallback((id: string) => {
    setTables((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((t) => t.id !== id);
    });
    setSelectedTableId((prev) => (prev === id ? null : prev));
  }, [setSelectedTableId]);

  const resetPaymentDraft = useCallback(() => {
    setPaymentMode('Cash');
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
  }, []);

  const startEditOrder = useCallback((order: Order) => {
    if (!order) return;
    setEditingOrder(order);
    const resolvedEditType: OrderType =
      order.orderType === 'home-delivery'
        ? 'home-delivery'
        : order.orderType === 'take-away'
        ? 'take-away'
        : 'dine-in';
    setOrderTypeState(resolvedEditType);
    setSelectedTableId(order.tableId || null);
    setActiveTokenNo(order.tokenNo ?? null);
    setCart((order.items || []).map((it) => ({ ...it })));
    setCustomerName(order.customerName || '');
    setCustomerPhone(order.customerPhone || '');
    setDeliveryAddress(order.deliveryAddress || '');
    setDeliveryChargeOverride(
      resolvedEditType === 'home-delivery' ? roundCurrency(Number(order.deliveryCharge ?? 0)) : null
    );
    const mode = order.paymentMode || 'Cash';
    setPaymentMode(mode);
    if (mode === SPLIT_PAYMENT_MODE && order.paymentSplit) {
      setSplitDraft({
        source: 'cash',
        value: formatShortAmount(order.paymentSplit.cash ?? 0),
      });
    } else {
      setSplitDraft({ source: null, value: '' });
    }
    const existingDiscAmt = Number(order.discountAmount || 0);
    if (existingDiscAmt > 0) {
      if (order.discountType === 'percent' && Number(order.discountValue) > 0) {
        setDiscountDraft({ type: 'percent', value: formatShortAmount(order.discountValue) });
      } else {
        setDiscountDraft({ type: 'amount', value: formatShortAmount(existingDiscAmt) });
      }
    } else if (Number(order.subtotal || 0) > Number(order.total || 0)) {
      const diff = roundCurrency(Number(order.subtotal) - Number(order.total));
      setDiscountDraft({ type: 'amount', value: formatShortAmount(diff) });
    } else {
      setDiscountDraft({ type: 'amount', value: '' });
    }
    setIsCartOpen(true);
  }, [setCustomerName, setCustomerPhone, setDeliveryAddress, setDeliveryChargeOverride, setSelectedTableId]);

  const cancelEditOrder = useCallback(() => {
    setEditingOrder(null);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setSelectedTableId(null);
    setActiveTokenNo(null);
    resetPaymentDraft();
    setIsCartOpen(false);
  }, [resetPaymentDraft, setCustomerName, setCustomerPhone, setSelectedTableId]);

  useEffect(() => {
    let cancelled = false;
    if (ordersHydratedRef.current || !window.electronAPI?.readFileData) {
      ordersHydratedRef.current = true;
      return;
    }
    window.electronAPI
      .readFileData('orders.json')
      .then((diskOrders) => {
        if (cancelled) return;
        ordersHydratedRef.current = true;
        if (!ordersMutatedLocallyRef.current && Array.isArray(diskOrders) && diskOrders.length > 0) {
          const normalized = normalizeLoadedOrders(diskOrders);
          if (normalized.length > 0) {
            ordersRef.current = normalized;
            setOrders(normalized);
            localStorage.setItem(ORDERS_KEY, JSON.stringify(normalized));
          }
        }
      })
      .catch(() => {
        ordersHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (orders.length > 0) {
      ordersHydratedRef.current = true;
      ordersMutatedLocallyRef.current = true;
    }
    if (!ordersHydratedRef.current) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    window.electronAPI?.writeFileData?.('orders.json', orders);
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(storeSettings));
    window.electronAPI?.writeFileData?.('settings.json', storeSettings);
  }, [storeSettings]);

  useEffect(() => {
    localStorage.setItem(MENU_KEY, JSON.stringify(categories));
    window.electronAPI?.writeFileData?.('menu.json', categories);
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STAFF_KEY, JSON.stringify(staffList));
    window.electronAPI?.writeFileData?.('staff.json', staffList);
  }, [staffList]);

  useEffect(() => {
    localStorage.setItem(STAFF_ROLES_KEY, JSON.stringify(staffRoles));
    window.electronAPI?.writeFileData?.('staff_roles.json', staffRoles);
  }, [staffRoles]);

  useEffect(() => {
    localStorage.setItem(STAFF_SHIFTS_KEY, JSON.stringify(staffShifts));
    window.electronAPI?.writeFileData?.('staff_shifts.json', staffShifts);
  }, [staffShifts]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(CURRENT_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(PRICING_MODES_KEY, JSON.stringify(pricingModes));
    window.electronAPI?.writeFileData?.('pricing_modes.json', pricingModes);
  }, [pricingModes]);

  useEffect(() => {
    let cancelled = false;
    if (expensesDataHydratedRef.current || !window.electronAPI?.readFileData) {
      expensesDataHydratedRef.current = true;
      return;
    }
    Promise.all([
      window.electronAPI.readFileData('kitchen_stock.json').catch(() => null),
      window.electronAPI.readFileData('expenses.json').catch(() => null),
      window.electronAPI.readFileData('stock_usage_logs.json').catch(() => null),
      window.electronAPI.readFileData('expense_categories.json').catch(() => null),
    ])
      .then(([diskStock, diskExpenses, diskUsage, diskCats]) => {
        if (cancelled) return;
        expensesDataHydratedRef.current = true;
        if (!expensesMutatedLocallyRef.current) {
          if (Array.isArray(diskStock) && diskStock.length > 0) {
            const norm = hydrateStockItemImages(diskStock as StockItem[]).map(normalizeStockItemRecord);
            stockItemsRef.current = norm;
            setStockItems(norm);
            localStorage.setItem(STOCK_ITEMS_KEY, JSON.stringify(norm));
          }
          if (Array.isArray(diskExpenses) && diskExpenses.length > 0) {
            const expArr = diskExpenses as ExpenseRecord[];
            expensesRef.current = expArr;
            setExpenses(expArr);
            localStorage.setItem(EXPENSES_KEY, JSON.stringify(expArr));
          }
          if (Array.isArray(diskUsage) && diskUsage.length > 0) {
            const usageArr = diskUsage as StockUsageLog[];
            usageLogsRef.current = usageArr;
            setStockUsageLogs(usageArr);
            localStorage.setItem(STOCK_USAGE_LOGS_KEY, JSON.stringify(usageArr));
          }
          if (Array.isArray(diskCats) && diskCats.length > 0) {
            const catArr = diskCats as StockExpenseCategory[];
            setExpenseCategories(catArr);
            localStorage.setItem(EXPENSE_CATEGORIES_KEY, JSON.stringify(catArr));
          }
        }
      })
      .catch(() => {
        expensesDataHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    stockItemsRef.current = stockItems;
    if (stockItems.length > 0) {
      expensesDataHydratedRef.current = true;
      expensesMutatedLocallyRef.current = true;
    }
    if (!expensesDataHydratedRef.current) return;
    try {
      localStorage.setItem(STOCK_ITEMS_KEY, JSON.stringify(stockItems));
      window.electronAPI?.writeFileData?.('kitchen_stock.json', stockItems);
    } catch {
      // ignore storage errors
    }
  }, [stockItems]);

  useEffect(() => {
    expensesRef.current = expenses;
    if (expenses.length > 0) {
      expensesDataHydratedRef.current = true;
      expensesMutatedLocallyRef.current = true;
    }
    if (!expensesDataHydratedRef.current) return;
    try {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
      window.electronAPI?.writeFileData?.('expenses.json', expenses);
    } catch {
      // ignore storage errors
    }
  }, [expenses]);

  useEffect(() => {
    usageLogsRef.current = stockUsageLogs;
    if (stockUsageLogs.length > 0) {
      expensesDataHydratedRef.current = true;
      expensesMutatedLocallyRef.current = true;
    }
    if (!expensesDataHydratedRef.current) return;
    try {
      localStorage.setItem(STOCK_USAGE_LOGS_KEY, JSON.stringify(stockUsageLogs));
      window.electronAPI?.writeFileData?.('stock_usage_logs.json', stockUsageLogs);
    } catch {
      // ignore storage errors
    }
  }, [stockUsageLogs]);

  useEffect(() => {
    if (!expensesDataHydratedRef.current) return;
    try {
      localStorage.setItem(EXPENSE_CATEGORIES_KEY, JSON.stringify(expenseCategories));
      window.electronAPI?.writeFileData?.('expense_categories.json', expenseCategories);
    } catch {
      // ignore storage errors
    }
  }, [expenseCategories]);

  const addStaffMember = useCallback((newStaff: Partial<StaffMember> & { name: string }) => {
    const cleanUsername = String(newStaff.username || '').trim();
    const cleanPassword = String(newStaff.password || '');
    const staffObj: StaffMember = {
      id: `st-${Date.now()}`,
      name: newStaff.name,
      role: newStaff.role || 'Counter Assistant',
      shift: newStaff.shift || 'Morning Shift',
      status: newStaff.status || 'Active',
      phone: newStaff.phone || '',
      email: newStaff.email || '',
      username: cleanUsername,
      password: cleanPassword,
      canLogin: Boolean(newStaff.canLogin && cleanUsername && cleanPassword),
      ordersHandled: 0,
      createdAt: new Date().toISOString(),
    };
    setStaffList((prev) => [staffObj, ...prev]);
  }, []);

  const updateStaffMember = useCallback((id: string, updatedFields: Partial<StaffMember>) => {
    setStaffList((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const nextUsername =
          updatedFields.username !== undefined
            ? String(updatedFields.username || '').trim()
            : s.username || '';
        const nextPassword =
          updatedFields.password !== undefined
            ? String(updatedFields.password || '')
            : s.password || '';
        const nextCanLogin =
          updatedFields.canLogin !== undefined
            ? Boolean(updatedFields.canLogin && nextUsername && nextPassword)
            : Boolean(s.canLogin && nextUsername && nextPassword);
        return {
          ...s,
          ...updatedFields,
          username: nextUsername,
          password: nextPassword,
          canLogin: nextCanLogin,
        };
      })
    );
    setCurrentUser((prev) => {
      if (!prev || prev.id !== id) return prev;
      return {
        ...prev,
        ...(updatedFields.name !== undefined ? { name: updatedFields.name } : {}),
        ...(updatedFields.role !== undefined ? { role: updatedFields.role } : {}),
        ...(updatedFields.shift !== undefined ? { shift: updatedFields.shift } : {}),
        ...(updatedFields.username !== undefined
          ? { username: String(updatedFields.username || '').trim() }
          : {}),
      };
    });
  }, []);

  const deleteStaffMember = useCallback((id: string) => {
    setStaffList((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const toggleStaffStatus = useCallback((id: string) => {
    setStaffList((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const nextStatus = s.status === 'Active' ? 'On Leave' : 'Active';
          return { ...s, status: nextStatus };
        }
        return s;
      })
    );
  }, []);

  const recoverMasterAccess = useCallback((): StaffMember => {
    let recovered: StaffMember | null = null;
    setStaffList((prev) => {
      const safePrev = Array.isArray(prev) && prev.length > 0 ? prev : INITIAL_STAFF;
      const targetIdx = safePrev.findIndex(
        (s) =>
          s.id === 'st-1' ||
          String(s.username || '').trim().toLowerCase() === DEFAULT_ADMIN_USER ||
          String(s.role || '').toLowerCase().includes('manager')
      );
      const idxToActivate = targetIdx >= 0 ? targetIdx : 0;
      return safePrev.map((s, idx) => {
        if (idx !== idxToActivate) return s;
        const nextMember: StaffMember = {
          ...s,
          status: 'Active',
          canLogin: true,
          username: s.username?.trim() || DEFAULT_ADMIN_USER,
          password: s.password || DEFAULT_ADMIN_PASS,
        };
        recovered = nextMember;
        return nextMember;
      });
    });
    const fallbackUser: StaffMember = recovered || {
      id: 'st-1',
      name: 'Admin Manager',
      username: DEFAULT_ADMIN_USER,
      role: 'Store Manager',
      shift: 'Morning Shift',
      status: 'Active',
    };
    const nextCurrent: StaffMember = {
      id: fallbackUser.id,
      name: fallbackUser.name,
      username: fallbackUser.username || DEFAULT_ADMIN_USER,
      role: fallbackUser.role || 'Store Manager',
      shift: fallbackUser.shift || 'Morning Shift',
      status: fallbackUser.status || 'Active',
    };
    setCurrentUser(nextCurrent);
    return nextCurrent;
  }, []);

  const saveStaffRole = useCallback(
    (roleInput: Partial<StaffRoleOption> & { name: string }): StaffRoleOption | null => {
      const cleanName = String(roleInput?.name || '').trim();
      if (!cleanName) return null;
      const colorKey = roleInput?.colorKey || 'indigo';
      let renamedFrom: string | null = null;
      const targetId = roleInput?.id || `role-${Date.now()}`;

      setStaffRoles((prev) => {
        const existing = prev.find((r) => r.id === roleInput?.id);
        if (existing) {
          if (existing.name !== cleanName) renamedFrom = existing.name;
          return prev.map((r) => (r.id === existing.id ? { ...r, name: cleanName, colorKey } : r));
        }
        return [...prev, { id: targetId, name: cleanName, colorKey }];
      });

      if (renamedFrom) {
        setStaffList((prev) =>
          prev.map((s) => (s.role === renamedFrom ? { ...s, role: cleanName } : s))
        );
        setCurrentUser((prev) =>
          prev && prev.role === renamedFrom ? { ...prev, role: cleanName } : prev
        );
      }
      return { id: targetId, name: cleanName, colorKey };
    },
    []
  );

  const deleteStaffRole = useCallback((roleId: string) => {
    setStaffRoles((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== roleId);
    });
  }, []);

  const saveStaffShift = useCallback(
    (shiftInput: Partial<StaffShiftOption> & { name: string }): StaffShiftOption | null => {
      const cleanName = String(shiftInput?.name || '').trim();
      if (!cleanName) return null;
      const timeRange = String(shiftInput?.timeRange || '').trim();
      let renamedFrom: string | null = null;
      const targetId = shiftInput?.id || `shift-${Date.now()}`;

      setStaffShifts((prev) => {
        const existing = prev.find((sh) => sh.id === shiftInput?.id);
        if (existing) {
          if (existing.name !== cleanName) renamedFrom = existing.name;
          return prev.map((sh) =>
            sh.id === existing.id ? { ...sh, name: cleanName, timeRange } : sh
          );
        }
        return [...prev, { id: targetId, name: cleanName, timeRange }];
      });

      if (renamedFrom) {
        setStaffList((prev) =>
          prev.map((s) => (s.shift === renamedFrom ? { ...s, shift: cleanName } : s))
        );
        setCurrentUser((prev) =>
          prev && prev.shift === renamedFrom ? { ...prev, shift: cleanName } : prev
        );
      }
      return { id: targetId, name: cleanName, timeRange };
    },
    []
  );

  const deleteStaffShift = useCallback((shiftId: string) => {
    setStaffShifts((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((sh) => sh.id !== shiftId);
    });
  }, []);

  const exportBackup = useCallback(async () => {
    const backupObj = {
      appName: 'Broasted Kozhi Billing',
      version: '1.0.15',
      exportedAt: new Date().toISOString(),
      orders,
      storeSettings,
      categories,
      pricingModes,
      staffList,
      staffRoles,
      staffShifts,
      stockItems,
      expenses,
      stockUsageLogs,
    };

    if (window.electronAPI?.exportBackup) {
      return await window.electronAPI.exportBackup(backupObj);
    }
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupObj, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `BroastedKozhi_Backup_${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    return { success: true };
  }, [orders, storeSettings, categories, pricingModes, staffList, staffRoles, staffShifts, stockItems, expenses, stockUsageLogs]);

  const importBackup = useCallback(async (): Promise<boolean> => {
    let imported: Record<string, unknown> | null = null;
    if (window.electronAPI?.importBackup) {
      imported = await window.electronAPI.importBackup();
    }
    if (imported) {
      if (Array.isArray(imported.orders)) {
        const nextOrders = imported.orders as Order[];
        setOrders(nextOrders);
        if (
          editingOrder &&
          !nextOrders.some((o) => String(o.invoiceNo) === String(editingOrder.invoiceNo))
        ) {
          cancelEditOrder();
        }
      }
      if (imported.storeSettings && typeof imported.storeSettings === 'object') {
        setStoreSettings((prev) => ({
          ...prev,
          ...(imported?.storeSettings as Partial<StoreSettings>),
        }));
      }
      if (Array.isArray(imported.categories)) {
        setCategories(imported.categories as MenuCategory[]);
      }
      if (Array.isArray(imported.pricingModes) && imported.pricingModes.length > 0) {
        setPricingModes(imported.pricingModes as PricingMode[]);
      }
      if (Array.isArray(imported.stockItems)) {
        setStockItems(hydrateStockItemImages(imported.stockItems as StockItem[]));
      }
      if (Array.isArray(imported.expenses)) {
        setExpenses(imported.expenses as ExpenseRecord[]);
      }
      if (Array.isArray(imported.stockUsageLogs)) {
        setStockUsageLogs(imported.stockUsageLogs as StockUsageLog[]);
      }
      if (Array.isArray(imported.staffList) && imported.staffList.length > 0) {
        setStaffList(normalizeStaffList(imported.staffList));
      }
      if (Array.isArray(imported.staffRoles) && imported.staffRoles.length > 0) {
        setStaffRoles(imported.staffRoles as StaffRoleOption[]);
      }
      if (Array.isArray(imported.staffShifts) && imported.staffShifts.length > 0) {
        setStaffShifts(imported.staffShifts as StaffShiftOption[]);
      }
      return true;
    }
    return false;
  }, [editingOrder, cancelEditOrder]);

  const updateStoreSettings = useCallback((newSettings: Partial<StoreSettings>) => {
    setStoreSettings((prev) => ({ ...prev, ...newSettings }));
  }, []);

  const addMenuItem = useCallback((categoryId: string, newItem: MenuItem) => {
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id === categoryId) {
          return { ...cat, items: [newItem, ...cat.items] };
        }
        return cat;
      })
    );
  }, []);

  const updateMenuItem = useCallback(
    (itemId: string, updatedData: Partial<MenuItem>, targetCategoryId: string) => {
      setCategories((prev) => {
        let itemToUpdate: MenuItem | null = null;
        let sourceCatId: string | null = null;
        prev.forEach((cat) => {
          const found = cat.items.find((i) => i.id === itemId);
          if (found) {
            itemToUpdate = { ...found, ...updatedData };
            sourceCatId = cat.id;
          }
        });

        if (!itemToUpdate) return prev;
        const resolvedItem: MenuItem = itemToUpdate;

        if (sourceCatId === targetCategoryId) {
          return prev.map((cat) =>
            cat.id === targetCategoryId
              ? { ...cat, items: cat.items.map((i) => (i.id === itemId ? resolvedItem : i)) }
              : cat
          );
        }

        return prev.map((cat) => {
          const isTarget = cat.id === targetCategoryId;
          const filteredItems = cat.items.filter((i) => i.id !== itemId);
          if (isTarget) {
            return { ...cat, items: [resolvedItem, ...filteredItems] };
          }
          return { ...cat, items: filteredItems };
        });
      });
    },
    []
  );

  const savePricingMode = useCallback(
    (modePayload: Partial<PricingMode> & { name: string }): PricingMode | null => {
      if (!modePayload?.name?.trim()) return null;
      const cleanVariants = (modePayload.variants || [])
        .map((v) => ({
          name: String(v.name || '').trim(),
          icon: v.icon || 'circle',
          defaultPrice: Number(v.defaultPrice) || 0,
        }))
        .filter((v) => v.name.length > 0);
      if (cleanVariants.length === 0) return null;

      const id =
        modePayload.id ||
        `${modePayload.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`;

      const record: PricingMode = {
        id,
        name: modePayload.name.trim(),
        description:
          (modePayload.description || '').trim() || cleanVariants.map((v) => v.name).join(', '),
        variants: cleanVariants,
      };

      setPricingModes((prev) => {
        const exists = prev.some((m) => m.id === id);
        if (exists) {
          return prev.map((m) => (m.id === id ? record : m));
        }
        return [...prev, record];
      });
      return record;
    },
    []
  );

  const deletePricingMode = useCallback((modeId: string) => {
    setPricingModes((prev) => prev.filter((m) => m.id !== modeId));
  }, []);

  const resetPricingModes = useCallback(() => {
    setPricingModes(DEFAULT_PRICING_MODES);
  }, []);

  const [comboOffers, setComboOffers] = useState<ComboOffer[]>(() => {
    try {
      const saved = localStorage.getItem(COMBO_OFFERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore invalid localStorage
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(COMBO_OFFERS_KEY, JSON.stringify(comboOffers));
    } catch {
      // Ignore storage errors
    }
  }, [comboOffers]);

  const addComboOffer = useCallback((offer: Omit<ComboOffer, 'id' | 'createdAt'>): ComboOffer => {
    const newOffer: ComboOffer = {
      ...offer,
      id: `combo-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setComboOffers((prev) => [newOffer, ...prev]);
    return newOffer;
  }, []);

  const updateComboOffer = useCallback((id: string, patch: Partial<ComboOffer>) => {
    setComboOffers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const deleteComboOffer = useCallback((id: string) => {
    setComboOffers((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleComboOfferActive = useCallback((id: string) => {
    setComboOffers((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
  }, []);

  const syncDineInHoldFromCart = useCallback((nextCart: CartItem[]) => {
    const meta = dineInMetaRef.current;
    if (meta.orderType !== 'dine-in' || meta.editingOrder || meta.addingExtraTokenId) {
      return;
    }

    const currentHeld = heldBillsRef.current;
    const matchedHeld =
      meta.activeTokenNo !== null
        ? currentHeld.find((h) => h.tokenNo === meta.activeTokenNo) || null
        : null;

    if (nextCart.length === 0) {
      if (matchedHeld) {
        const nextHeldList = currentHeld.filter((h) => h.id !== matchedHeld.id);
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);
      }
      if (meta.activeTokenNo !== null) {
        dineInMetaRef.current.activeTokenNo = null;
        setActiveTokenNo(null);
      }
      return;
    }

    const currentTables = tablesRef.current;
    const currentOrders = ordersRef.current;
    const selectedTable = meta.selectedTableId
      ? currentTables.find((t) => t.id === meta.selectedTableId) || null
      : null;

    const resolvedToken =
      meta.activeTokenNo ?? matchedHeld?.tokenNo ?? getNextTokenNo(currentOrders, currentHeld);

    if (meta.activeTokenNo !== resolvedToken) {
      dineInMetaRef.current.activeTokenNo = resolvedToken;
      setActiveTokenNo(resolvedToken);
    }

    const nowIso = new Date().toISOString();
    const cleanPhone = meta.customerPhone.trim();
    const cleanName = meta.customerName.trim() || matchedHeld?.customerName || `Token ${resolvedToken} Guest`;
    const discVal = meta.discountDraft.value !== '' ? meta.discountDraft : undefined;
    const clonedItems = nextCart.map((c) => ({ ...c }));
    const resolvedTableId = selectedTable?.id || matchedHeld?.tableId || 'token-only';
    const resolvedTableName = selectedTable?.name || matchedHeld?.tableName || 'Dine In';

    const existingRounds = matchedHeld?.rounds;
    const updatedRounds: OrderRound[] =
      existingRounds && existingRounds.length > 1
        ? [
            ...existingRounds.slice(0, -1),
            {
              ...existingRounds[existingRounds.length - 1],
              items: clonedItems,
            },
          ]
        : [
            {
              roundNo: 1,
              items: clonedItems,
              createdAt: matchedHeld?.heldAt || nowIso,
              paidImmediately: existingRounds?.[0]?.paidImmediately ?? false,
              miniPrinted: existingRounds?.[0]?.miniPrinted ?? false,
            },
          ];

    const mergedAllItems = mergeCartItems(updatedRounds.map((r) => r.items));
    const syncedHeld: HeldTableBill = {
      id: matchedHeld?.id || `token-${Date.now()}`,
      tableId: resolvedTableId,
      tableName: resolvedTableName,
      tokenNo: resolvedToken,
      guestType: matchedHeld?.guestType || 'walk-in',
      status: 'OPEN',
      items: mergedAllItems,
      rounds: updatedRounds,
      payments: matchedHeld?.payments || [],
      invoiceNo: matchedHeld?.invoiceNo,
      customerName: cleanName,
      customerPhone: cleanPhone,
      discount: discVal,
      paymentMode: meta.paymentMode || 'Cash',
      tableStatus: matchedHeld?.tableStatus || 'eating',
      heldAt: matchedHeld?.heldAt || nowIso,
      updatedAt: nowIso,
    };

    const idx = currentHeld.findIndex((h) => h.id === syncedHeld.id);
    const nextHeldList =
      idx >= 0
        ? currentHeld.map((h) => (h.id === syncedHeld.id ? syncedHeld : h))
        : [syncedHeld, ...currentHeld];
    heldBillsRef.current = nextHeldList;
    setHeldBills(nextHeldList);
  }, []);

  const addComboToCart = useCallback(
    (offer: ComboOffer) => {
      const key = `combo__${offer.id}`;
      const summary = offer.items
        .map((i) => `${i.qty}x ${i.name}${i.variant ? ` (${i.variant})` : ''}`)
        .join(' + ');
      const prev = cartRef.current;
      const existing = prev.find((c) => c.key === key);
      const nextCart = existing
        ? prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c))
        : [
            ...prev,
            {
              key,
              itemId: key,
              name: offer.name,
              variant: summary || 'Combo Offer',
              unitPrice: roundCurrency(offer.comboPrice),
              qty: 1,
            },
          ];
      cartRef.current = nextCart;
      setCart(nextCart);
      syncDineInHoldFromCart(nextCart);
    },
    [syncDineInHoldFromCart]
  );

  const deleteMenuItem = useCallback((itemId: string) => {
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => item.id !== itemId),
      }))
    );
  }, []);

  const toggleItemStatus = useCallback((itemId: string) => {
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        items: cat.items.map((item) => {
          if (item.id === itemId) {
            const currentStatus = item.status || 'Available';
            const newStatus = currentStatus === 'Available' ? 'Out of Stock' : 'Available';
            return { ...item, status: newStatus };
          }
          return item;
        }),
      }))
    );
  }, []);

  const addCategory = useCallback((categoryName: string): string | null => {
    if (!categoryName.trim()) return null;
    const name = categoryName.trim();
    const newId =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `cat-${Date.now()}`;

    setCategories((prev) => {
      if (prev.some((c) => c.id === newId)) return prev;
      return [...prev, { id: newId, name, items: [] }];
    });
    return newId;
  }, []);

  const updateCategory = useCallback((categoryId: string, newName: string) => {
    if (!newName.trim()) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, name: newName.trim() } : c))
    );
  }, []);

  const deleteCategory = useCallback((categoryId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
  }, []);

  const addToCart = useCallback(
    (item: MenuItem, variant: string | null, price: number) => {
      const key = `${item.id}__${variant || 'flat'}`;
      const prev = cartRef.current;
      const existing = prev.find((c) => c.key === key);
      const nextCart = existing
        ? prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c))
        : [
            ...prev,
            { key, itemId: item.id, name: item.name, variant: variant || null, unitPrice: price, qty: 1 },
          ];
      cartRef.current = nextCart;
      setCart(nextCart);
      syncDineInHoldFromCart(nextCart);
    },
    [syncDineInHoldFromCart]
  );

  const updateCartItemVariant = useCallback(
    (oldKey: string, newVariant: string) => {
      const prev = cartRef.current;
      const targetItem = prev.find((c) => c.key === oldKey);
      if (!targetItem || targetItem.variant === newVariant) return;

      const itemId = targetItem.itemId || oldKey.split('__')[0];
      const newKey = `${itemId}__${newVariant}`;

      let newPrice = targetItem.unitPrice;
      categories.forEach((cat) => {
        const found = cat.items.find((i) => i.id === itemId);
        if (found && found.prices && found.prices[newVariant] !== undefined) {
          newPrice = found.prices[newVariant];
        }
      });

      const existingIndex = prev.findIndex((c) => c.key === newKey);
      const nextCart =
        existingIndex >= 0 && newKey !== oldKey
          ? prev
              .map((c) => (c.key === newKey ? { ...c, qty: c.qty + targetItem.qty } : c))
              .filter((c) => c.key !== oldKey)
          : prev.map((c) =>
              c.key === oldKey ? { ...c, key: newKey, variant: newVariant, unitPrice: newPrice } : c
            );
      cartRef.current = nextCart;
      setCart(nextCart);
      syncDineInHoldFromCart(nextCart);
    },
    [categories, syncDineInHoldFromCart]
  );

  const updateQty = useCallback(
    (key: string, qty: number) => {
      const prev = cartRef.current;
      const nextCart =
        qty <= 0
          ? prev.filter((c) => c.key !== key)
          : prev.map((c) => (c.key === key ? { ...c, qty } : c));
      cartRef.current = nextCart;
      setCart(nextCart);
      syncDineInHoldFromCart(nextCart);
    },
    [syncDineInHoldFromCart]
  );

  const removeFromCart = useCallback(
    (key: string) => {
      const prev = cartRef.current;
      const nextCart = prev.filter((c) => c.key !== key);
      cartRef.current = nextCart;
      setCart(nextCart);
      syncDineInHoldFromCart(nextCart);
    },
    [syncDineInHoldFromCart]
  );

  const clearCart = useCallback(() => {
    cartRef.current = [];
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setDeliveryChargeOverride(null);
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
    setSelectedTableId(null);
    setActiveTokenNo(null);
    setAddingExtraTokenIdState(null);
    dineInMetaRef.current.activeTokenNo = null;
    dineInMetaRef.current.addingExtraTokenId = null;
  }, [setCustomerName, setCustomerPhone, setDeliveryAddress, setDeliveryChargeOverride, setSelectedTableId]);

  const discardPosDraft = useCallback(() => {
    const meta = dineInMetaRef.current;
    if (meta.addingExtraTokenId) {
      cartRef.current = [];
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setDeliveryChargeOverride(null);
      setSplitDraft({ source: null, value: '' });
      setDiscountDraft({ type: 'amount', value: '' });
      setSelectedTableId(null);
      setActiveTokenNo(null);
      setAddingExtraTokenIdState(null);
      dineInMetaRef.current.activeTokenNo = null;
      dineInMetaRef.current.addingExtraTokenId = null;
      return;
    }
    if (meta.orderType === 'dine-in' && meta.activeTokenNo !== null) {
      const target = heldBillsRef.current.find((h) => h.tokenNo === meta.activeTokenNo);
      const isPaidOrPrinted =
        target &&
        ((target.payments && target.payments.length > 0) ||
          (target.rounds && target.rounds.some((r) => r.miniPrinted || r.paidImmediately)));
      if (target && !isPaidOrPrinted) {
        const remaining = heldBillsRef.current.filter((h) => h.id !== target.id);
        heldBillsRef.current = remaining;
        setHeldBills(remaining);
      }
    }
    cartRef.current = [];
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setDeliveryChargeOverride(null);
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
    setSelectedTableId(null);
    setActiveTokenNo(null);
    setAddingExtraTokenIdState(null);
    dineInMetaRef.current.activeTokenNo = null;
    dineInMetaRef.current.addingExtraTokenId = null;
  }, [setCustomerName, setCustomerPhone, setDeliveryAddress, setDeliveryChargeOverride, setSelectedTableId]);

  const allocateNextTokenNo = useCallback(() => {
    return getNextTokenNo(orders, heldBills);
  }, [orders, heldBills]);

  const holdCurrentBill = useCallback(
    (explicitTableId?: string): HeldTableBill | null => {
      if (cart.length === 0) return null;
      const firstFreeTable = tables.find(
        (t) => !heldBills.some((h) => h.tableId === t.id)
      );
      const targetTableId =
        explicitTableId || selectedTableId || firstFreeTable?.id || tables[0]?.id;
      const targetTable = tables.find((t) => t.id === targetTableId) || tables[0];
      if (!targetTable) return null;

      const existingForTable = heldBills.find((h) => h.tableId === targetTable.id);
      const tokenNo =
        activeTokenNo ?? existingForTable?.tokenNo ?? allocateNextTokenNo();
      const nowIso = new Date().toISOString();

      let mergedItems = cart.map((c) => ({ ...c }));
      if (existingForTable && activeTokenNo !== existingForTable.tokenNo) {
        const combined = [...existingForTable.items.map((c) => ({ ...c }))];
        cart.forEach((incoming) => {
          const idx = combined.findIndex((x) => x.key === incoming.key);
          if (idx >= 0) {
            combined[idx] = { ...combined[idx], qty: combined[idx].qty + incoming.qty };
          } else {
            combined.push({ ...incoming });
          }
        });
        mergedItems = combined;
      }

      const nextHeld: HeldTableBill = {
        id: existingForTable?.id || `held-${Date.now()}`,
        tableId: targetTable.id,
        tableName: targetTable.name,
        tokenNo,
        items: mergedItems,
        customerName: customerName.trim() || existingForTable?.customerName || '',
        customerPhone: customerPhone.trim() || existingForTable?.customerPhone || '',
        discount: discountDraft.value !== '' ? discountDraft : existingForTable?.discount,
        paymentMode: paymentMode || existingForTable?.paymentMode || 'Cash',
        heldAt: existingForTable?.heldAt || nowIso,
        updatedAt: nowIso,
      };

      setHeldBills((prev) => {
        const exists = prev.some((h) => h.tableId === targetTable.id);
        if (exists) {
          return prev.map((h) => (h.tableId === targetTable.id ? nextHeld : h));
        }
        return [nextHeld, ...prev];
      });

      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      resetPaymentDraft();
      setSelectedTableId(null);
      setActiveTokenNo(null);
      setIsCartOpen(false);
      return nextHeld;
    },
    [
      cart,
      selectedTableId,
      tables,
      heldBills,
      activeTokenNo,
      allocateNextTokenNo,
      customerName,
      customerPhone,
      discountDraft,
      paymentMode,
      resetPaymentDraft,
      setCustomerName,
      setCustomerPhone,
      setSelectedTableId,
    ]
  );

  const requestOrderTypeSwitch = useCallback(
    (nextMode: OrderType) => {
      if (nextMode === orderType) return;
      if (cart.length === 0) {
        if (nextMode === 'take-away' || nextMode === 'home-delivery') {
          setCustomerName('');
          setCustomerPhone('');
          setDeliveryAddress('');
          setDeliveryChargeOverride(null);
        }
        setOrderType(nextMode);
        return;
      }
      if (
        (orderType === 'take-away' || orderType === 'home-delivery') &&
        (nextMode === 'take-away' || nextMode === 'home-delivery')
      ) {
        // Direct switch between Take Away and Home Delivery keeps current items intact
        if (nextMode === 'take-away') {
          setDeliveryChargeOverride(null);
        }
        setOrderType(nextMode);
        return;
      }
      if (orderType === 'dine-in' && (nextMode === 'take-away' || nextMode === 'home-delivery')) {
        const meta = dineInMetaRef.current;
        const currentHeld = heldBillsRef.current;
        const matchedHeld =
          meta.activeTokenNo !== null
            ? currentHeld.find((h) => h.tokenNo === meta.activeTokenNo) || null
            : null;
        const isCommittedToken = Boolean(
          meta.addingExtraTokenId ||
            (matchedHeld &&
              ((matchedHeld.payments && matchedHeld.payments.length > 0) ||
                (matchedHeld.rounds &&
                  (matchedHeld.rounds.length > 1 ||
                    matchedHeld.rounds.some((r) => r.miniPrinted || r.paidImmediately))) ||
                matchedHeld.tableStatus === 'waiting'))
        );

        if (!isCommittedToken) {
          // Draft items picked on Dine-In before Hold/Pay move directly to Take Away / Home Delivery
          // and must not leave an orphan token inside Tokenization.
          if (matchedHeld) {
            const nextHeldList = currentHeld.filter((h) => h.id !== matchedHeld.id);
            heldBillsRef.current = nextHeldList;
            setHeldBills(nextHeldList);
          }
          dineInMetaRef.current = {
            ...dineInMetaRef.current,
            orderType: nextMode,
            selectedTableId: null,
            activeTokenNo: null,
            addingExtraTokenId: null,
          };
          setSelectedTableIdState(null);
          setActiveTokenNo(null);
          setAddingExtraTokenIdState(null);
          setOrderType(nextMode);
          return;
        }

        // Committed Dine-In token stays safely in Tokenization; start a fresh 0-item bill.
        cartRef.current = [];
        dineInMetaRef.current.activeTokenNo = null;
        dineInMetaRef.current.addingExtraTokenId = null;
        dineInMetaRef.current.selectedTableId = null;
        dineInMetaRef.current.customerName = '';
        dineInMetaRef.current.customerPhone = '';
        dineInMetaRef.current.deliveryAddress = '';
        dineInMetaRef.current.deliveryChargeOverride = null;
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        setDeliveryAddress('');
        setDeliveryChargeOverride(null);
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
        setAddingExtraTokenIdState(null);
        setOrderType(nextMode);
        setIsCartOpen(false);
        return;
      }
      setPendingModeSwitch(nextMode);
    },
    [
      orderType,
      cart.length,
      resetPaymentDraft,
      setCustomerName,
      setCustomerPhone,
      setDeliveryAddress,
      setDeliveryChargeOverride,
      setOrderType,
      setSelectedTableId,
    ]
  );

  const convertHeldToTakeAway = useCallback(
    (heldId?: string) => {
      const currentHeld = heldBillsRef.current;
      const meta = dineInMetaRef.current;
      const target =
        (heldId && currentHeld.find((h) => h.id === heldId)) ||
        (meta.activeTokenNo !== null && currentHeld.find((h) => h.tokenNo === meta.activeTokenNo)) ||
        (meta.customerPhone.trim()
          ? currentHeld.find((h) => (h.customerPhone || '').trim() === meta.customerPhone.trim())
          : null) ||
        null;

      if (target) {
        const nextHeldList = currentHeld.filter((h) => h.id !== target.id);
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);

        const movedItems = target.items.map((it) => ({ ...it }));
        cartRef.current = movedItems;
        setCart(movedItems);

        const rawName = (target.customerName || '').trim();
        const movedName = /^Token \d+ Guest$/i.test(rawName) ? '' : target.customerName || '';
        const movedPhone = target.customerPhone || '';
        const movedDiscount = target.discount || { type: 'amount' as const, value: '' };
        const movedPayment = target.paymentMode || 'Cash';

        dineInMetaRef.current = {
          ...dineInMetaRef.current,
          orderType: 'take-away',
          selectedTableId: null,
          activeTokenNo: null,
          addingExtraTokenId: null,
          customerName: movedName,
          customerPhone: movedPhone,
          paymentMode: movedPayment,
          discountDraft: movedDiscount,
        };
        setCustomerNameState(movedName);
        setCustomerPhoneState(movedPhone);
        setPaymentMode(movedPayment);
        setDiscountDraft(movedDiscount);
        setSplitDraft({ source: null, value: '' });
      } else {
        dineInMetaRef.current = {
          ...dineInMetaRef.current,
          orderType: 'take-away',
          selectedTableId: null,
          activeTokenNo: null,
          addingExtraTokenId: null,
        };
      }

      setSelectedTableIdState(null);
      setActiveTokenNo(null);
      setAddingExtraTokenIdState(null);
      setOrderType('take-away');
    },
    [setOrderType]
  );

  const assignDineInCustomerAndTable = useCallback(
    (phone: string, name: string, tableId: string | null) => {
      const cleanPhone = phone.replace(/\D/g, '').trim();
      const cleanName = name.trim();
      const resolvedTableId = tableId || tablesRef.current[0]?.id || null;

      dineInMetaRef.current = {
        ...dineInMetaRef.current,
        orderType: 'dine-in',
        customerPhone: cleanPhone,
        customerName: cleanName,
        selectedTableId: resolvedTableId,
      };
      setOrderType('dine-in');
      setCustomerPhoneState(cleanPhone);
      setCustomerNameState(cleanName);
      setSelectedTableIdState(resolvedTableId);

      if (cartRef.current.length > 0) {
        syncDineInHoldFromCart(cartRef.current);
      }
    },
    [setOrderType, syncDineInHoldFromCart]
  );

  const moveTakeAwayToDineIn = useCallback(() => {
    dineInMetaRef.current = {
      ...dineInMetaRef.current,
      orderType: 'dine-in',
    };
    setOrderType('dine-in');
    setPendingModeSwitch(null);

    if (cartRef.current.length > 0) {
      syncDineInHoldFromCart(cartRef.current);
    }
  }, [setOrderType, syncDineInHoldFromCart]);

  const resolveModeSwitch = useCallback(
    (decision: 'hold-and-new' | 'clear-and-new' | 'keep-items' | 'cancel') => {
      const targetMode = pendingModeSwitch;
      setPendingModeSwitch(null);
      if (!targetMode || decision === 'cancel') return;

      if (decision === 'hold-and-new') {
        holdCurrentBill();
        setCustomerName('');
        setCustomerPhone('');
        setOrderType(targetMode);
        setIsCartOpen(false);
        return;
      }
      if (decision === 'clear-and-new') {
        cartRef.current = [];
        dineInMetaRef.current.activeTokenNo = null;
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        setDeliveryAddress('');
        setDeliveryChargeOverride(null);
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
        setOrderType(targetMode);
        setIsCartOpen(false);
        return;
      }
      if (decision === 'keep-items') {
        if (targetMode === 'take-away' || targetMode === 'home-delivery') {
          convertHeldToTakeAway();
          setOrderType(targetMode);
          return;
        }
        moveTakeAwayToDineIn();
      }
    },
    [
      pendingModeSwitch,
      holdCurrentBill,
      convertHeldToTakeAway,
      moveTakeAwayToDineIn,
      resetPaymentDraft,
      setCustomerName,
      setCustomerPhone,
      setDeliveryAddress,
      setDeliveryChargeOverride,
      setOrderType,
      setSelectedTableId,
    ]
  );

  const resumeHeldBill = useCallback((heldId: string, openCart = false) => {
    const target = heldBills.find((h) => h.id === heldId);
    if (!target) return;
    const resumedItems = target.items.map((it) => ({ ...it }));
    cartRef.current = resumedItems;
    dineInMetaRef.current = {
      ...dineInMetaRef.current,
      orderType: 'dine-in',
      editingOrder: null,
      selectedTableId: target.tableId,
      activeTokenNo: target.tokenNo,
      customerName: target.customerName || '',
      customerPhone: target.customerPhone || '',
      paymentMode: target.paymentMode || 'Cash',
      discountDraft: target.discount || { type: 'amount', value: '' },
    };
    setEditingOrder(null);
    setOrderType('dine-in');
    setSelectedTableId(target.tableId);
    setActiveTokenNo(target.tokenNo);
    setCart(resumedItems);
    setCustomerName(target.customerName || '');
    setCustomerPhone(target.customerPhone || '');
    setPaymentMode(target.paymentMode || 'Cash');
    setDiscountDraft(target.discount || { type: 'amount', value: '' });
    setSplitDraft({ source: null, value: '' });
    setIsTableModalOpen(false);
    setIsCartOpen(openCart);
  }, [heldBills, setCustomerName, setCustomerPhone, setOrderType, setSelectedTableId]);

  const clearRemovedHeldTokenAcrossTabs = useCallback(
    (target: HeldTableBill | null | undefined) => {
      if (!target) return;

      const matchesMeta = (m: {
        activeTokenNo: number | null;
        addingExtraTokenId?: string | null;
        selectedTableId: string | null;
        customerPhone: string;
      }) => {
        if (m.activeTokenNo !== null && m.activeTokenNo === target.tokenNo) return true;
        if (m.addingExtraTokenId && m.addingExtraTokenId === target.id) return true;
        if (
          m.selectedTableId &&
          m.selectedTableId !== 'token-only' &&
          m.selectedTableId === target.tableId
        ) {
          return true;
        }
        const targetPhone = (target.customerPhone || '').trim();
        if (targetPhone && m.customerPhone.trim() === targetPhone) return true;
        return false;
      };

      const clearedTabIds: string[] = [];

      if (matchesMeta(dineInMetaRef.current)) {
        cartRef.current = [];
        splitDraftRef.current = { source: null, value: '' };
        isCartOpenRef.current = false;
        dineInMetaRef.current = {
          ...dineInMetaRef.current,
          selectedTableId: null,
          activeTokenNo: null,
          addingExtraTokenId: null,
          customerName: '',
          customerPhone: '',
          paymentMode: 'Cash',
          discountDraft: { type: 'amount', value: '' },
        };
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
        setAddingExtraTokenIdState(null);
        setIsCartOpen(false);
        clearedTabIds.push(activeBillingTabIdRef.current);
      }

      Object.entries(tabDraftsRef.current).forEach(([tabId, draft]) => {
        if (matchesMeta(draft)) {
          tabDraftsRef.current[tabId] = {
            ...draft,
            cart: [],
            customerName: '',
            customerPhone: '',
            paymentMode: 'Cash',
            splitDraft: { source: null, value: '' },
            discountDraft: { type: 'amount', value: '' },
            selectedTableId: null,
            activeTokenNo: null,
            addingExtraTokenId: null,
            isCartOpen: false,
          };
          clearedTabIds.push(tabId);
        }
      });

      if (clearedTabIds.length > 0) {
        setTabCartCounts((prev) => {
          const next = { ...prev };
          let changed = false;
          clearedTabIds.forEach((id) => {
            if (next[id] !== 0) {
              next[id] = 0;
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      }
    },
    [resetPaymentDraft, setCustomerName, setCustomerPhone, setSelectedTableId]
  );

  const deleteHeldBill = useCallback(
    (heldId: string) => {
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      const nextHeldList = heldBillsRef.current.filter((h) => h.id !== heldId);
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);
      clearRemovedHeldTokenAcrossTabs(target);
    },
    [clearRemovedHeldTokenAcrossTabs]
  );

  const updateHeldBill = useCallback(
    (heldId: string, patch: Partial<HeldTableBill>) => {
      setHeldBills((prev) =>
        prev.map((h) =>
          h.id === heldId
            ? { ...h, ...patch, updatedAt: new Date().toISOString() }
            : h
        )
      );
    },
    []
  );

  const switchHeldTable = useCallback(
    (heldId: string, newTableId: string): boolean => {
      const targetBill = heldBillsRef.current.find((h) => h.id === heldId);
      const targetTable = tablesRef.current.find((t) => t.id === newTableId);
      if (!targetBill || !targetTable || targetBill.tableId === newTableId) {
        return false;
      }
      const isOccupiedByOther = heldBillsRef.current.some(
        (h) => h.tableId === newTableId && h.id !== heldId
      );
      if (isOccupiedByOther) {
        return false;
      }

      const nextHeldList = heldBillsRef.current.map((h) =>
        h.id === heldId
          ? {
              ...h,
              tableId: targetTable.id,
              tableName: targetTable.name,
              updatedAt: new Date().toISOString(),
            }
          : h
      );
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);

      const isActiveBill =
        (activeTokenNo !== null && targetBill.tokenNo === activeTokenNo) ||
        selectedTableId === targetBill.tableId ||
        (customerPhone.trim() &&
          customerPhone.trim() === (targetBill.customerPhone || '').trim());

      if (isActiveBill) {
        dineInMetaRef.current.selectedTableId = targetTable.id;
        setSelectedTableId(targetTable.id);
      }
      return true;
    },
    [activeTokenNo, customerPhone, selectedTableId, setSelectedTableId]
  );

  const cartSubtotal = roundCurrency(cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0));
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);
  const parcelCharge =
    (orderType === 'take-away' ||
      (orderType === 'home-delivery' && Boolean(parcelConfig.deliveryIncludeParcel))) &&
    parcelConfig.enabled &&
    cartCount > 0
      ? roundCurrency(cartCount === 1 ? parcelConfig.singleItemCharge : parcelConfig.multiItemCharge)
      : 0;
  const discountSummary = calculateDiscount(cartSubtotal, discountDraft);
  const autoDeliveryCharge =
    orderType === 'home-delivery' && cartCount > 0 && parcelConfig.deliveryEnabled !== false
      ? Number(parcelConfig.freeDeliveryAbove || 0) > 0 &&
        discountSummary.netTotal >= Number(parcelConfig.freeDeliveryAbove || 0)
        ? 0
        : roundCurrency(Number(parcelConfig.homeDeliveryCharge ?? 30))
      : 0;
  const deliveryCharge =
    orderType === 'home-delivery' && cartCount > 0
      ? deliveryChargeOverride !== null && deliveryChargeOverride !== undefined
        ? roundCurrency(Math.max(0, deliveryChargeOverride))
        : autoDeliveryCharge
      : 0;
  const cartTotal = roundCurrency(
    Math.max(0, discountSummary.netTotal + parcelCharge + deliveryCharge)
  );

  const finalizeOrder = useCallback(
    ({
      paymentMode: nextMode,
      paymentSplit,
      customerName: cName,
      customerPhone: cPhone,
      discount,
      orderType: metaOrderType,
      tableId: metaTableId,
      tableName: metaTableName,
      tokenNo: metaTokenNo,
      parcelCharge: metaParcelCharge,
      deliveryCharge: metaDeliveryCharge,
      deliveryAddress: metaDeliveryAddress,
    }: FinalizeOrderMeta): Order => {
      const now = new Date();
      const resolvedMode = nextMode || 'Cash';
      const resolvedOrderType: OrderType = metaOrderType || orderType;
      const resolvedParcel =
        resolvedOrderType === 'take-away' ||
        (resolvedOrderType === 'home-delivery' && Boolean(parcelConfig.deliveryIncludeParcel))
          ? roundCurrency(metaParcelCharge ?? parcelCharge)
          : 0;
      const resolvedDelivery =
        resolvedOrderType === 'home-delivery'
          ? roundCurrency(metaDeliveryCharge ?? deliveryCharge)
          : 0;
      const resolvedDeliveryAddress =
        resolvedOrderType === 'home-delivery'
          ? (metaDeliveryAddress ?? deliveryAddress ?? '').trim()
          : '';
      const resolvedDiscount = calculateDiscount(cartSubtotal, discount || discountDraft);
      const finalTotal = roundCurrency(
        Math.max(0, resolvedDiscount.netTotal + resolvedParcel + resolvedDelivery)
      );
      const resolvedTableId =
        resolvedOrderType === 'dine-in' ? (metaTableId ?? selectedTableId ?? undefined) : undefined;
      const resolvedTableName =
        resolvedOrderType === 'dine-in'
          ? metaTableName ||
            tables.find((t) => t.id === resolvedTableId)?.name ||
            undefined
          : undefined;
      const normalizedSplit =
        resolvedMode === SPLIT_PAYMENT_MODE && paymentSplit
          ? {
              cash: roundCurrency(paymentSplit.cash),
              upi: roundCurrency(paymentSplit.upi),
            }
          : null;

      const editingTargetExists =
        editingOrder &&
        orders.some((o) => String(o.invoiceNo) === String(editingOrder.invoiceNo));

      if (editingTargetExists && editingOrder) {
        const targetInvoiceNo = editingOrder.invoiceNo;
        const resolvedEditMode = nextMode || editingOrder.paymentMode || 'Cash';
        const editSplit =
          resolvedEditMode === SPLIT_PAYMENT_MODE && paymentSplit
            ? {
                cash: roundCurrency(paymentSplit.cash),
                upi: roundCurrency(paymentSplit.upi),
              }
            : resolvedEditMode === SPLIT_PAYMENT_MODE && editingOrder.paymentSplit
            ? editingOrder.paymentSplit
            : null;

        const updatedOrder: Order = {
          ...editingOrder,
          date: now.toISOString(),
          paymentMode: resolvedEditMode,
          paymentSplit: editSplit,
          customerName: cName !== undefined ? cName : editingOrder.customerName,
          customerPhone: cPhone !== undefined ? cPhone : editingOrder.customerPhone,
          items: cart.map((c) => ({ ...c })),
          subtotal: cartSubtotal,
          discountAmount: resolvedDiscount.amount,
          discountType: resolvedDiscount.amount > 0 ? resolvedDiscount.type : null,
          discountValue: resolvedDiscount.amount > 0 ? resolvedDiscount.rate : 0,
          parcelCharge: resolvedParcel,
          deliveryCharge: resolvedDelivery,
          deliveryAddress: resolvedDeliveryAddress || undefined,
          orderType: resolvedOrderType,
          tableId: resolvedTableId,
          tableName: resolvedTableName,
          tokenNo: metaTokenNo ?? editingOrder.tokenNo,
          total: finalTotal,
        };
        setOrders((prev) =>
          prev.map((o) => (String(o.invoiceNo) === String(targetInvoiceNo) ? updatedOrder : o))
        );
        setEditingOrder(null);
        setRecentlyUpdatedInvoice(targetInvoiceNo);
        setTimeout(() => setRecentlyUpdatedInvoice(null), 5000);
        return updatedOrder;
      }

      const invoiceNo = getNextInvoiceNo(orders, now);
      const nowIso = now.toISOString();
      const resolvedToken =
        metaTokenNo ??
        activeTokenNo ??
        (resolvedOrderType === 'take-away' || resolvedOrderType === 'home-delivery'
          ? getNextTokenNo(orders, heldBillsRef.current)
          : parseInvoiceNo(invoiceNo)?.seq ?? getNextTokenNo(orders, heldBillsRef.current));
      const clonedItems = cart.map((c) => ({ ...c }));
      const resolvedGuestName =
        cName?.trim() ||
        (resolvedOrderType === 'dine-in'
          ? `Token ${resolvedToken} Guest`
          : resolvedOrderType === 'home-delivery'
          ? 'Delivery Customer'
          : 'Walk-in Customer');
      const resolvedGuestPhone = cPhone?.trim() || '';

      if (resolvedOrderType === 'dine-in') {
        const existingHeld = heldBillsRef.current.find((h) => h.tokenNo === resolvedToken);
        const paidRound: OrderRound = {
          roundNo: 1,
          items: clonedItems,
          createdAt: existingHeld?.heldAt || nowIso,
          paidImmediately: true,
          miniPrinted: true,
        };
        const paymentRecord: TokenPaymentRecord = {
          id: `pay-${Date.now()}`,
          amount: finalTotal,
          mode: resolvedMode,
          split: normalizedSplit,
          time: nowIso,
          roundNo: 1,
        };
        const nextPayments = [...(existingHeld?.payments || []), paymentRecord];
        const discToStore = discount || discountDraft;

        const openDineInToken: HeldTableBill = {
          id: existingHeld?.id || `token-${Date.now()}`,
          tableId: resolvedTableId || existingHeld?.tableId || 'token-only',
          tableName: resolvedTableName || existingHeld?.tableName || 'Dine In',
          tokenNo: resolvedToken,
          guestType: existingHeld?.guestType || 'walk-in',
          status: 'OPEN',
          items: clonedItems,
          rounds: [paidRound],
          payments: nextPayments,
          invoiceNo,
          customerName: resolvedGuestName,
          customerPhone: resolvedGuestPhone,
          discount: discToStore.value !== '' ? discToStore : undefined,
          paymentMode: resolvedMode,
          tableStatus: 'eating',
          heldAt: existingHeld?.heldAt || nowIso,
          updatedAt: nowIso,
        };

        const openOrder: Order = {
          invoiceNo,
          date: nowIso,
          paymentMode: resolvedMode,
          paymentSplit: normalizedSplit,
          customerName: resolvedGuestName,
          customerPhone: resolvedGuestPhone,
          items: clonedItems,
          subtotal: cartSubtotal,
          discountAmount: resolvedDiscount.amount,
          discountType: resolvedDiscount.amount > 0 ? resolvedDiscount.type : null,
          discountValue: resolvedDiscount.amount > 0 ? resolvedDiscount.rate : 0,
          parcelCharge: 0,
          orderType: 'dine-in',
          guestType: openDineInToken.guestType,
          tableId: openDineInToken.tableId,
          tableName: openDineInToken.tableName,
          tokenNo: resolvedToken,
          status: 'OPEN',
          rounds: [paidRound],
          payments: nextPayments,
          paidBefore: 0,
          payNow: finalTotal,
          balanceDue: 0,
          isPaid: true,
          printMode: 'both',
          miniBillItems: clonedItems,
          miniBillHeaderTag: 'PAID',
          total: finalTotal,
        };

        const nextOrders = [openOrder, ...ordersRef.current];
        ordersRef.current = nextOrders;
        setOrders(nextOrders);
        localStorage.setItem(COUNTER_KEY, String(invoiceNo));

        const existsHeld = heldBillsRef.current.some((h) => h.id === openDineInToken.id);
        const nextHeldList = existsHeld
          ? heldBillsRef.current.map((h) => (h.id === openDineInToken.id ? openDineInToken : h))
          : [openDineInToken, ...heldBillsRef.current];
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);

        setSelectedTableId(null);
        setActiveTokenNo(null);
        return openOrder;
      }

      const order: Order = {
        invoiceNo,
        date: nowIso,
        paymentMode: resolvedMode,
        paymentSplit: normalizedSplit,
        customerName: resolvedGuestName,
        customerPhone: resolvedGuestPhone,
        items: clonedItems,
        subtotal: cartSubtotal,
        discountAmount: resolvedDiscount.amount,
        discountType: resolvedDiscount.amount > 0 ? resolvedDiscount.type : null,
        discountValue: resolvedDiscount.amount > 0 ? resolvedDiscount.rate : 0,
        parcelCharge: resolvedParcel,
        deliveryCharge: resolvedDelivery,
        deliveryAddress: resolvedDeliveryAddress || undefined,
        orderType: resolvedOrderType,
        tableId: resolvedTableId,
        tableName: resolvedTableName,
        tokenNo: resolvedToken,
        status: 'CLOSED',
        total: finalTotal,
      };
      setOrders((prev) => [order, ...prev]);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      if (resolvedToken !== undefined) {
        const remaining = heldBillsRef.current.filter((h) => h.tokenNo !== resolvedToken);
        heldBillsRef.current = remaining;
        setHeldBills(remaining);
      }
      setSelectedTableId(null);
      setActiveTokenNo(null);
      return order;
    },
    [
      cart,
      cartSubtotal,
      discountDraft,
      orders,
      editingOrder,
      orderType,
      parcelCharge,
      deliveryCharge,
      deliveryAddress,
      parcelConfig.deliveryIncludeParcel,
      selectedTableId,
      tables,
      activeTokenNo,
      setSelectedTableId,
    ]
  );

  const settleHeldBill = useCallback(
    (heldId: string, meta?: FinalizeOrderMeta): Order | null => {
      const target = heldBills.find((h) => h.id === heldId);
      if (!target) return null;
      const now = new Date();
      const subtotal = roundCurrency(
        target.items.reduce((sum, c) => sum + c.unitPrice * c.qty, 0)
      );
      const discDraft = meta?.discount ?? target.discount ?? { type: 'amount', value: '' };
      const resolvedDiscount = calculateDiscount(subtotal, discDraft);
      const resolvedOrderType: OrderType = meta?.orderType || 'dine-in';
      const resolvedParcel =
        resolvedOrderType === 'take-away' ? roundCurrency(meta?.parcelCharge ?? 0) : 0;
      const total = roundCurrency(Math.max(0, resolvedDiscount.netTotal + resolvedParcel));
      const resolvedMode = meta?.paymentMode || target.paymentMode || 'Cash';
      const normalizedSplit =
        resolvedMode === SPLIT_PAYMENT_MODE && meta?.paymentSplit
          ? {
              cash: roundCurrency(meta.paymentSplit.cash),
              upi: roundCurrency(meta.paymentSplit.upi),
            }
          : null;

      const invoiceNo = getNextInvoiceNo(orders, now);
      const order: Order = {
        invoiceNo,
        date: now.toISOString(),
        paymentMode: resolvedMode,
        paymentSplit: normalizedSplit,
        customerName: (meta?.customerName ?? target.customerName)?.trim() || 'Walk-in Customer',
        customerPhone: (meta?.customerPhone ?? target.customerPhone)?.trim() || '',
        items: target.items.map((c) => ({ ...c })),
        subtotal,
        discountAmount: resolvedDiscount.amount,
        discountType: resolvedDiscount.amount > 0 ? resolvedDiscount.type : null,
        discountValue: resolvedDiscount.amount > 0 ? resolvedDiscount.rate : 0,
        parcelCharge: resolvedParcel,
        orderType: meta?.orderType || 'dine-in',
        tableId: target.tableId,
        tableName: target.tableName,
        tokenNo: target.tokenNo,
        total,
      };
      setOrders((prev) => [order, ...prev]);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      const nextHeldList = heldBillsRef.current.filter((h) => h.id !== heldId);
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);
      clearRemovedHeldTokenAcrossTabs(target);
      return order;
    },
    [heldBills, orders, clearRemovedHeldTokenAcrossTabs]
  );

  const createDineInToken = useCallback(
    (input: TokenRoundOrderInput): { token: HeldTableBill; order: Order } | null => {
      if (!input.items || input.items.length === 0) return null;
      const now = new Date();
      const nowIso = now.toISOString();
      const currentHeld = heldBillsRef.current;
      const currentOrders = ordersRef.current;

      const tokenNo = getNextTokenNo(currentOrders, currentHeld);
      const tableId = input.tableId || 'token-only';
      const tableName = input.tableName?.trim() || 'Dine In';
      const cleanName = input.customerName?.trim() || `Token ${tokenNo} Guest`;
      const cleanPhone = input.customerPhone?.trim() || '';

      const round1Items = input.items.map((it) => ({ ...it }));
      const rounds: OrderRound[] = [
        {
          roundNo: 1,
          items: round1Items,
          createdAt: nowIso,
          paidImmediately: input.payImmediately,
          miniPrinted: true,
        },
      ];

      const subtotal = roundCurrency(
        round1Items.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const discDraft = input.discount || { type: 'amount' as const, value: '' };
      const disc = calculateDiscount(subtotal, discDraft);
      const total = disc.netTotal;
      const resolvedMode = input.paymentMode || 'Cash';
      const normalizedSplit =
        resolvedMode === SPLIT_PAYMENT_MODE && input.paymentSplit
          ? {
              cash: roundCurrency(input.paymentSplit.cash),
              upi: roundCurrency(input.paymentSplit.upi),
            }
          : null;

      let invoiceNo: string | number | undefined;
      const payments: TokenPaymentRecord[] = [];
      if (input.payImmediately) {
        invoiceNo = getNextInvoiceNo(currentOrders, now);
        payments.push({
          id: `pay-${Date.now()}`,
          amount: total,
          mode: resolvedMode,
          split: normalizedSplit,
          time: nowIso,
          roundNo: 1,
        });
      }

      const token: HeldTableBill = {
        id: `token-${Date.now()}`,
        tableId,
        tableName,
        tokenNo,
        guestType: input.guestType || 'walk-in',
        status: 'OPEN',
        items: round1Items,
        rounds,
        payments,
        invoiceNo,
        customerName: cleanName,
        customerPhone: cleanPhone,
        discount: discDraft.value !== '' ? discDraft : undefined,
        paymentMode: resolvedMode,
        tableStatus: 'eating',
        heldAt: nowIso,
        updatedAt: nowIso,
      };

      const nextHeldList = [token, ...currentHeld];
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);

      const orderRecord: Order = {
        invoiceNo: invoiceNo ?? `TOKEN-${tokenNo}`,
        date: nowIso,
        paymentMode: input.payImmediately ? resolvedMode : 'Not Paid',
        paymentSplit: input.payImmediately ? normalizedSplit : null,
        customerName: cleanName,
        customerPhone: cleanPhone,
        items: round1Items,
        subtotal,
        discountAmount: disc.amount,
        discountType: disc.amount > 0 ? disc.type : null,
        discountValue: disc.amount > 0 ? disc.rate : 0,
        parcelCharge: 0,
        orderType: 'dine-in',
        guestType: token.guestType,
        tableId,
        tableName,
        tokenNo,
        status: 'OPEN',
        rounds,
        payments,
        paidBefore: 0,
        payNow: input.payImmediately ? total : 0,
        balanceDue: input.payImmediately ? 0 : total,
        isPaid: input.payImmediately,
        printMode: input.payImmediately ? 'both' : 'mini-only',
        miniBillItems: round1Items,
        miniBillHeaderTag: input.payImmediately ? 'PAID' : 'NOT PAID',
        total,
      };

      if (input.payImmediately && invoiceNo) {
        const nextOrders = [orderRecord, ...currentOrders];
        ordersRef.current = nextOrders;
        setOrders(nextOrders);
        localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      }

      return { token, order: orderRecord };
    },
    []
  );

  const addRoundToDineInToken = useCallback(
    (
      heldId: string,
      extraItems: CartItem[],
      options: {
        payImmediately: boolean;
        paymentMode?: string;
        paymentSplit?: PaymentSplit | null;
        discount?: DiscountDraft;
      }
    ): { token: HeldTableBill; order: Order } | null => {
      if (!extraItems || extraItems.length === 0) return null;
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      if (!target) return null;

      const now = new Date();
      const nowIso = now.toISOString();
      const prevRounds = getHeldBillRounds(target);
      const nextRoundNo = prevRounds.length + 1;
      const clonedExtra = extraItems.map((it) => ({ ...it }));
      const nextRounds: OrderRound[] = [
        ...prevRounds,
        {
          roundNo: nextRoundNo,
          items: clonedExtra,
          createdAt: nowIso,
          paidImmediately: options.payImmediately,
          miniPrinted: true,
        },
      ];

      const mergedItems = mergeCartItems(nextRounds.map((r) => r.items));
      const subtotal = roundCurrency(
        mergedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const extraSubtotal = roundCurrency(
        clonedExtra.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const discDraft = options.discount ?? target.discount ?? { type: 'amount' as const, value: '' };
      const disc = calculateDiscount(subtotal, discDraft);
      const total = disc.netTotal;

      const prevPayments = target.payments ? [...target.payments] : [];
      const paidBefore = roundCurrency(getHeldBillPaidAmount(target));
      const dueBeforePay = Math.max(0, roundCurrency(total - paidBefore));

      let nextPayments = prevPayments;
      let payNow = 0;
      let invoiceNo = target.invoiceNo;

      if (options.payImmediately && dueBeforePay > 0) {
        const mode = options.paymentMode || target.paymentMode || 'Cash';
        const normalizedSplit =
          mode === SPLIT_PAYMENT_MODE && options.paymentSplit
            ? {
                cash: roundCurrency(options.paymentSplit.cash),
                upi: roundCurrency(options.paymentSplit.upi),
              }
            : null;
        payNow = dueBeforePay;
        nextPayments = [
          ...prevPayments,
          {
            id: `pay-${Date.now()}`,
            amount: payNow,
            mode,
            split: normalizedSplit,
            time: nowIso,
            roundNo: nextRoundNo,
          },
        ];
        if (!invoiceNo) {
          invoiceNo = getNextInvoiceNo(ordersRef.current, now);
        }
      }

      const paidAfter = roundCurrency(paidBefore + payNow);
      const balanceDue = Math.max(0, roundCurrency(total - paidAfter));
      const paySummary = buildTokenPaymentSummary(
        nextPayments,
        options.paymentMode || target.paymentMode || 'Cash'
      );

      const updatedToken: HeldTableBill = {
        ...target,
        items: mergedItems,
        rounds: nextRounds,
        payments: nextPayments,
        invoiceNo,
        discount: discDraft.value !== '' ? discDraft : undefined,
        paymentMode: paySummary.paymentMode,
        updatedAt: nowIso,
      };

      const nextHeldList = heldBillsRef.current.map((h) => (h.id === heldId ? updatedToken : h));
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);

      const dbOrderRecord: Order = {
        invoiceNo: invoiceNo ?? `TOKEN-${target.tokenNo}`,
        date: nowIso,
        paymentMode: nextPayments.length > 0 ? paySummary.paymentMode : 'Not Paid',
        paymentSplit: nextPayments.length > 0 ? paySummary.paymentSplit : null,
        customerName: target.customerName || `Token ${target.tokenNo} Guest`,
        customerPhone: target.customerPhone || '',
        items: mergedItems,
        subtotal,
        discountAmount: disc.amount,
        discountType: disc.amount > 0 ? disc.type : null,
        discountValue: disc.amount > 0 ? disc.rate : 0,
        parcelCharge: 0,
        orderType: 'dine-in',
        guestType: target.guestType || 'walk-in',
        tableId: target.tableId,
        tableName: target.tableName,
        tokenNo: target.tokenNo,
        status: 'OPEN',
        rounds: nextRounds,
        payments: nextPayments,
        paidBefore,
        payNow,
        balanceDue,
        isPaid: balanceDue <= 0,
        total,
      };

      if (options.payImmediately && invoiceNo) {
        const exists = ordersRef.current.some(
          (o) => String(o.invoiceNo) === String(invoiceNo)
        );
        const nextOrders = exists
          ? ordersRef.current.map((o) =>
              String(o.invoiceNo) === String(invoiceNo) ? dbOrderRecord : o
            )
          : [dbOrderRecord, ...ordersRef.current];
        ordersRef.current = nextOrders;
        setOrders(nextOrders);
        localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      }

      const printPreviewOrder: Order = options.payImmediately
        ? paidBefore <= 0
          ? {
              ...dbOrderRecord,
              items: mergedItems,
              subtotal,
              discountAmount: disc.amount,
              discountType: disc.amount > 0 ? disc.type : null,
              discountValue: disc.amount > 0 ? disc.rate : 0,
              total,
              paidBefore: 0,
              payNow: payNow || total,
              balanceDue: 0,
              isPaid: true,
              printMode: 'customer-only',
            }
          : {
              ...dbOrderRecord,
              billTitle: `EXTRA BILL · TOKEN ${target.tokenNo}`,
              items: clonedExtra,
              subtotal: extraSubtotal,
              discountAmount: 0,
              total: payNow || extraSubtotal,
              paidBefore: 0,
              payNow: payNow || extraSubtotal,
              balanceDue: 0,
              isPaid: true,
              printMode: 'both',
              miniBillItems: clonedExtra,
              miniBillHeaderTag: `EXTRA · ORDER ${nextRoundNo}`,
            }
        : {
            ...dbOrderRecord,
            printMode: 'mini-only',
            miniBillItems: clonedExtra,
            miniBillHeaderTag: `EXTRA · ORDER ${nextRoundNo}`,
          };

      return { token: updatedToken, order: printPreviewOrder };
    },
    []
  );

  const settleBalanceOnOpenToken = useCallback(
    (
      heldId: string,
      options?: {
        paymentMode?: string;
        paymentSplit?: PaymentSplit | null;
        discount?: DiscountDraft;
      }
    ): { token: HeldTableBill; order: Order } | null => {
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      if (!target) return null;

      const now = new Date();
      const nowIso = now.toISOString();
      const rounds = getHeldBillRounds(target);
      const mergedItems = mergeCartItems(rounds.map((r) => r.items));
      const subtotal = roundCurrency(
        mergedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const discDraft = options?.discount ?? target.discount ?? { type: 'amount' as const, value: '' };
      const disc = calculateDiscount(subtotal, discDraft);
      const total = disc.netTotal;

      const prevPayments = target.payments ? [...target.payments] : [];
      const paidBefore = roundCurrency(getHeldBillPaidAmount(target));
      const payNow = Math.max(0, roundCurrency(total - paidBefore));
      if (payNow <= 0) return null;

      const resolvedMode = options?.paymentMode || target.paymentMode || 'Cash';
      const normalizedSplit =
        resolvedMode === SPLIT_PAYMENT_MODE && options?.paymentSplit
          ? {
              cash: roundCurrency(options.paymentSplit.cash),
              upi: roundCurrency(options.paymentSplit.upi),
            }
          : null;

      const unpaidRounds = rounds.filter((r) => !r.paidImmediately);
      const unpaidItems =
        unpaidRounds.length > 0
          ? mergeCartItems(unpaidRounds.map((r) => r.items))
          : rounds[rounds.length - 1]?.items || mergedItems;
      const updatedRounds = rounds.map((r) => ({ ...r, paidImmediately: true }));

      const nextPayments: TokenPaymentRecord[] = [
        ...prevPayments,
        {
          id: `pay-${Date.now()}`,
          amount: payNow,
          mode: resolvedMode,
          split: normalizedSplit,
          time: nowIso,
          roundNo: updatedRounds.length,
        },
      ];

      const paySummary = buildTokenPaymentSummary(nextPayments, resolvedMode);
      const invoiceNo = target.invoiceNo || getNextInvoiceNo(ordersRef.current, now);

      const updatedToken: HeldTableBill = {
        ...target,
        rounds: updatedRounds,
        payments: nextPayments,
        invoiceNo,
        discount: discDraft.value !== '' ? discDraft : undefined,
        paymentMode: paySummary.paymentMode,
        updatedAt: nowIso,
      };

      const nextHeldList = heldBillsRef.current.map((h) => (h.id === heldId ? updatedToken : h));
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);

      const dbOrderRecord: Order = {
        invoiceNo,
        date: nowIso,
        paymentMode: paySummary.paymentMode,
        paymentSplit: paySummary.paymentSplit,
        customerName: target.customerName || `Token ${target.tokenNo} Guest`,
        customerPhone: target.customerPhone || '',
        items: mergedItems,
        subtotal,
        discountAmount: disc.amount,
        discountType: disc.amount > 0 ? disc.type : null,
        discountValue: disc.amount > 0 ? disc.rate : 0,
        parcelCharge: 0,
        orderType: 'dine-in',
        guestType: target.guestType || 'walk-in',
        tableId: target.tableId,
        tableName: target.tableName,
        tokenNo: target.tokenNo,
        status: 'OPEN',
        rounds: updatedRounds,
        payments: nextPayments,
        paidBefore,
        payNow,
        balanceDue: 0,
        isPaid: true,
        total,
      };

      const exists = ordersRef.current.some(
        (o) => String(o.invoiceNo) === String(invoiceNo)
      );
      const nextOrders = exists
        ? ordersRef.current.map((o) =>
            String(o.invoiceNo) === String(invoiceNo) ? dbOrderRecord : o
          )
        : [dbOrderRecord, ...ordersRef.current];
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));

      const extraSub = roundCurrency(
        unpaidItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const extraBillPreview: Order =
        paidBefore <= 0
          ? {
              ...dbOrderRecord,
              items: mergedItems,
              subtotal,
              discountAmount: disc.amount,
              discountType: disc.amount > 0 ? disc.type : null,
              discountValue: disc.amount > 0 ? disc.rate : 0,
              total,
              paidBefore: 0,
              payNow,
              balanceDue: 0,
              isPaid: true,
              printMode: 'customer-only',
            }
          : {
              ...dbOrderRecord,
              billTitle: `EXTRA BILL · TOKEN ${target.tokenNo}`,
              items: unpaidItems,
              subtotal: extraSub,
              discountAmount: 0,
              total: payNow,
              paidBefore: 0,
              payNow,
              balanceDue: 0,
              isPaid: true,
              printMode: 'customer-only',
              miniBillItems: unpaidItems,
              miniBillHeaderTag: 'EXTRA · PAID',
            };

      return { token: updatedToken, order: extraBillPreview };
    },
    []
  );

  const collectPayAndCloseDineInToken = useCallback(
    (heldId: string, input?: TokenClosePaymentInput): Order | null => {
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      if (!target) return null;

      const now = new Date();
      const nowIso = now.toISOString();
      const prevRounds = getHeldBillRounds(target);
      const extraItems = (input?.extraItems || []).filter((it) => it.qty > 0);
      const hasExtra = extraItems.length > 0;

      const nextRounds: OrderRound[] = hasExtra
        ? [
            ...prevRounds,
            {
              roundNo: prevRounds.length + 1,
              items: extraItems.map((it) => ({ ...it })),
              createdAt: nowIso,
              paidImmediately: true,
              miniPrinted: true,
            },
          ]
        : prevRounds;

      const mergedItems = mergeCartItems(nextRounds.map((r) => r.items));
      const subtotal = roundCurrency(
        mergedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const discDraft = input?.discount ?? target.discount ?? { type: 'amount' as const, value: '' };
      const disc = calculateDiscount(subtotal, discDraft);
      const total = disc.netTotal;

      const prevPayments = target.payments ? [...target.payments] : [];
      const paidBefore = roundCurrency(getHeldBillPaidAmount(target));
      const payNow = Math.max(0, roundCurrency(total - paidBefore));
      const resolvedMode = input?.paymentMode || target.paymentMode || 'Cash';
      const normalizedSplit =
        resolvedMode === SPLIT_PAYMENT_MODE && input?.paymentSplit
          ? {
              cash: roundCurrency(input.paymentSplit.cash),
              upi: roundCurrency(input.paymentSplit.upi),
            }
          : null;

      const nextPayments: TokenPaymentRecord[] =
        payNow > 0
          ? [
              ...prevPayments,
              {
                id: `pay-${Date.now()}`,
                amount: payNow,
                mode: resolvedMode,
                split: normalizedSplit,
                time: nowIso,
                roundNo: nextRounds.length,
              },
            ]
          : prevPayments;

      const paySummary = buildTokenPaymentSummary(nextPayments, resolvedMode);
      const invoiceNo = target.invoiceNo || getNextInvoiceNo(ordersRef.current, now);

      const closedOrder: Order = {
        invoiceNo,
        date: nowIso,
        paymentMode: paySummary.paymentMode,
        paymentSplit: paySummary.paymentSplit,
        customerName:
          (input?.customerName ?? target.customerName)?.trim() || `Token ${target.tokenNo} Guest`,
        customerPhone: (input?.customerPhone ?? target.customerPhone)?.trim() || '',
        items: mergedItems,
        subtotal,
        discountAmount: disc.amount,
        discountType: disc.amount > 0 ? disc.type : null,
        discountValue: disc.amount > 0 ? disc.rate : 0,
        parcelCharge: 0,
        orderType: 'dine-in',
        guestType: target.guestType || 'walk-in',
        tableId: target.tableId,
        tableName: target.tableName,
        tokenNo: target.tokenNo,
        status: 'CLOSED',
        rounds: nextRounds,
        payments: nextPayments,
        paidBefore,
        payNow,
        balanceDue: 0,
        isPaid: true,
        printMode: hasExtra ? 'both' : 'customer-only',
        miniBillItems: hasExtra ? extraItems.map((it) => ({ ...it })) : mergedItems,
        miniBillHeaderTag: hasExtra ? 'EXTRA · PAID' : 'PAID',
        total,
      };

      const exists = ordersRef.current.some(
        (o) => String(o.invoiceNo) === String(invoiceNo)
      );
      const nextOrders = exists
        ? ordersRef.current.map((o) =>
            String(o.invoiceNo) === String(invoiceNo) ? closedOrder : o
          )
        : [closedOrder, ...ordersRef.current];
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));

      const nextHeldList = heldBillsRef.current.filter((h) => h.id !== heldId);
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);
      clearRemovedHeldTokenAcrossTabs(target);

      return closedOrder;
    },
    [clearRemovedHeldTokenAcrossTabs]
  );

  const closeSettledDineInToken = useCallback(
    (heldId: string, printFinalBill = false): Order | null => {
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      if (!target) return null;

      const now = new Date();
      const nowIso = now.toISOString();
      const rounds = getHeldBillRounds(target);
      const mergedItems = mergeCartItems(rounds.map((r) => r.items));
      const subtotal = roundCurrency(
        mergedItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
      );
      const discDraft = target.discount ?? { type: 'amount' as const, value: '' };
      const disc = calculateDiscount(subtotal, discDraft);
      const total = disc.netTotal;
      const payments = target.payments ? [...target.payments] : [];
      const paidTotal = roundCurrency(getHeldBillPaidAmount(target));
      const paySummary = buildTokenPaymentSummary(payments, target.paymentMode || 'Cash');
      const invoiceNo = target.invoiceNo || getNextInvoiceNo(ordersRef.current, now);

      const closedOrder: Order = {
        invoiceNo,
        date: nowIso,
        paymentMode: paySummary.paymentMode,
        paymentSplit: paySummary.paymentSplit,
        customerName: target.customerName?.trim() || `Token ${target.tokenNo} Guest`,
        customerPhone: target.customerPhone?.trim() || '',
        items: mergedItems,
        subtotal,
        discountAmount: disc.amount,
        discountType: disc.amount > 0 ? disc.type : null,
        discountValue: disc.amount > 0 ? disc.rate : 0,
        parcelCharge: 0,
        orderType: 'dine-in',
        guestType: target.guestType || 'walk-in',
        tableId: target.tableId,
        tableName: target.tableName,
        tokenNo: target.tokenNo,
        status: 'CLOSED',
        rounds,
        payments,
        paidBefore: paidTotal,
        payNow: 0,
        balanceDue: Math.max(0, roundCurrency(total - paidTotal)),
        isPaid: total <= paidTotal,
        printMode: 'customer-only',
        miniBillItems: mergedItems,
        miniBillHeaderTag: 'PAID',
        total,
      };

      const exists = ordersRef.current.some(
        (o) => String(o.invoiceNo) === String(invoiceNo)
      );
      const nextOrders = exists
        ? ordersRef.current.map((o) =>
            String(o.invoiceNo) === String(invoiceNo) ? closedOrder : o
          )
        : [closedOrder, ...ordersRef.current];
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));

      const nextHeldList = heldBillsRef.current.filter((h) => h.id !== heldId);
      heldBillsRef.current = nextHeldList;
      setHeldBills(nextHeldList);
      clearRemovedHeldTokenAcrossTabs(target);

      return printFinalBill ? closedOrder : null;
    },
    [clearRemovedHeldTokenAcrossTabs]
  );

  const addingExtraToken =
    (addingExtraTokenId && heldBills.find((h) => h.id === addingExtraTokenId)) || null;

  const startAddingExtraToToken = useCallback(
    (heldId: string) => {
      const target = heldBillsRef.current.find((h) => h.id === heldId);
      if (!target) return;

      cartRef.current = [];
      dineInMetaRef.current = {
        ...dineInMetaRef.current,
        orderType: 'dine-in',
        editingOrder: null,
        selectedTableId: target.tableId,
        activeTokenNo: target.tokenNo,
        addingExtraTokenId: target.id,
        customerName: target.customerName || '',
        customerPhone: target.customerPhone || '',
        paymentMode: target.paymentMode || 'Cash',
        discountDraft: target.discount || { type: 'amount', value: '' },
      };

      setEditingOrder(null);
      setOrderType('dine-in');
      setSelectedTableId(target.tableId);
      setActiveTokenNo(target.tokenNo);
      setAddingExtraTokenIdState(target.id);
      setCart([]);
      setCustomerName(target.customerName || '');
      setCustomerPhone(target.customerPhone || '');
      setPaymentMode(target.paymentMode || 'Cash');
      setDiscountDraft(target.discount || { type: 'amount', value: '' });
      setSplitDraft({ source: null, value: '' });
      setIsCartOpen(false);
    },
    [setCustomerName, setCustomerPhone, setOrderType, setSelectedTableId]
  );

  const resetPosForMode = useCallback(
    (mode: OrderType) => {
      cartRef.current = [];
      dineInMetaRef.current = {
        ...dineInMetaRef.current,
        orderType: mode,
        editingOrder: null,
        selectedTableId: null,
        activeTokenNo: null,
        addingExtraTokenId: null,
        customerName: '',
        customerPhone: '',
        deliveryAddress: '',
        deliveryChargeOverride: null,
        paymentMode: 'Cash',
        discountDraft: { type: 'amount', value: '' },
      };

      setEditingOrder(null);
      setOrderType(mode);
      setSelectedTableId(null);
      setActiveTokenNo(null);
      setAddingExtraTokenIdState(null);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setDeliveryChargeOverride(null);
      setPaymentMode('Cash');
      setDiscountDraft({ type: 'amount', value: '' });
      setSplitDraft({ source: null, value: '' });
      setIsCartOpen(false);
    },
    [setCustomerName, setCustomerPhone, setDeliveryAddress, setDeliveryChargeOverride, setOrderType, setSelectedTableId]
  );

  const startNewPosDineInToken = useCallback(
    () => resetPosForMode('dine-in'),
    [resetPosForMode]
  );

  const startNewPosTakeAwayOrder = useCallback(
    () => resetPosForMode('take-away'),
    [resetPosForMode]
  );

  const startNewPosHomeDeliveryOrder = useCallback(
    () => resetPosForMode('home-delivery'),
    [resetPosForMode]
  );

  const cancelAddingExtraToToken = useCallback(() => {
    clearCart();
    setIsCartOpen(false);
  }, [clearCart]);

  const holdPosDineInOrder = useCallback(
    (printMiniBill = true): Order | null => {
      const currentCart = cartRef.current;
      if (currentCart.length === 0) return null;

      const meta = dineInMetaRef.current;
      if (meta.addingExtraTokenId) {
        const res = addRoundToDineInToken(meta.addingExtraTokenId, currentCart, {
          payImmediately: false,
          discount: meta.discountDraft.value !== '' ? meta.discountDraft : undefined,
        });
        clearCart();
        setIsCartOpen(false);
        return printMiniBill && res ? res.order : null;
      }

      syncDineInHoldFromCart(currentCart);
      const tokenNo = dineInMetaRef.current.activeTokenNo;
      const held =
        tokenNo !== null
          ? heldBillsRef.current.find((h) => h.tokenNo === tokenNo) || null
          : null;

      if (held) {
        const nowIso = new Date().toISOString();
        const rounds = getHeldBillRounds(held).map((r) => ({
          ...r,
          miniPrinted: r.miniPrinted || printMiniBill,
        }));
        const updatedHeld: HeldTableBill = {
          ...held,
          rounds,
          tableStatus: 'waiting',
          updatedAt: nowIso,
        };
        const nextHeldList = heldBillsRef.current.map((h) =>
          h.id === updatedHeld.id ? updatedHeld : h
        );
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);

        const allItems = mergeCartItems(rounds.map((r) => r.items));
        const sub = roundCurrency(allItems.reduce((s, it) => s + it.unitPrice * it.qty, 0));
        const disc = calculateDiscount(sub, updatedHeld.discount);
        const paid = roundCurrency(getHeldBillPaidAmount(updatedHeld));
        const due = Math.max(0, roundCurrency(disc.netTotal - paid));

        clearCart();
        setIsCartOpen(false);

        if (printMiniBill) {
          return {
            invoiceNo: updatedHeld.invoiceNo ?? `TOKEN-${updatedHeld.tokenNo}`,
            date: nowIso,
            paymentMode: 'Not Paid',
            customerName: updatedHeld.customerName || `Token ${updatedHeld.tokenNo} Guest`,
            customerPhone: updatedHeld.customerPhone || '',
            items: allItems,
            subtotal: sub,
            discountAmount: disc.amount,
            discountType: disc.amount > 0 ? disc.type : null,
            discountValue: disc.amount > 0 ? disc.rate : 0,
            parcelCharge: 0,
            total: disc.netTotal,
            orderType: 'dine-in',
            guestType: updatedHeld.guestType || 'walk-in',
            tableId: updatedHeld.tableId,
            tableName: updatedHeld.tableName,
            tokenNo: updatedHeld.tokenNo,
            status: 'OPEN',
            rounds,
            payments: updatedHeld.payments || [],
            paidBefore: paid,
            payNow: 0,
            balanceDue: due,
            isPaid: false,
            printMode: 'mini-only',
            miniBillItems: rounds[rounds.length - 1]?.items || allItems,
            miniBillHeaderTag: 'NOT PAID',
          };
        }
      } else {
        clearCart();
        setIsCartOpen(false);
      }

      return null;
    },
    [addRoundToDineInToken, clearCart, syncDineInHoldFromCart]
  );

  const payPosExtraItems = useCallback(
    (meta: FinalizeOrderMeta): Order | null => {
      const targetId = dineInMetaRef.current.addingExtraTokenId;
      const currentCart = cartRef.current;
      if (!targetId) return null;

      if (currentCart.length === 0) {
        const res = settleBalanceOnOpenToken(targetId, {
          paymentMode: meta.paymentMode,
          paymentSplit: meta.paymentSplit,
          discount: meta.discount ?? dineInMetaRef.current.discountDraft,
        });
        clearCart();
        setIsCartOpen(false);
        return res ? res.order : null;
      }

      const res = addRoundToDineInToken(targetId, currentCart, {
        payImmediately: true,
        paymentMode: meta.paymentMode,
        paymentSplit: meta.paymentSplit,
        discount: meta.discount ?? dineInMetaRef.current.discountDraft,
      });

      clearCart();
      setIsCartOpen(false);
      return res ? res.order : null;
    },
    [addRoundToDineInToken, settleBalanceOnOpenToken, clearCart]
  );

  const deleteOrder = useCallback(
    (invoiceNo: string | number) => {
      ordersHydratedRef.current = true;
      ordersMutatedLocallyRef.current = true;
      const targetInvoiceStr = String(invoiceNo);
      const deletedOrder =
        ordersRef.current.find((o) => String(o.invoiceNo) === targetInvoiceStr) || null;
      const nextOrders = ordersRef.current.filter(
        (o) => String(o.invoiceNo) !== targetInvoiceStr
      );
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      localStorage.setItem(COUNTER_KEY, String(getNextInvoiceNo(nextOrders, new Date())));

      const matchedHeldTokens = heldBillsRef.current.filter(
        (h) =>
          (h.invoiceNo !== undefined && String(h.invoiceNo) === targetInvoiceStr) ||
          (deletedOrder?.tokenNo !== undefined && h.tokenNo === deletedOrder.tokenNo)
      );
      if (matchedHeldTokens.length > 0) {
        const matchedIds = new Set(matchedHeldTokens.map((h) => h.id));
        const nextHeldList = heldBillsRef.current.filter((h) => !matchedIds.has(h.id));
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);
        matchedHeldTokens.forEach((tok) => clearRemovedHeldTokenAcrossTabs(tok));
      }

      if (editingOrder && String(editingOrder.invoiceNo) === targetInvoiceStr) {
        cancelEditOrder();
      }
    },
    [editingOrder, cancelEditOrder, clearRemovedHeldTokenAcrossTabs]
  );

  const saveExpenseCategory: BillingContextValue['saveExpenseCategory'] = useCallback(
    (payload) => {
      const cleanName = String(payload.name || '').trim();
      if (!cleanName) return null;
      const cleanIcon = String(payload.icon || '📦').trim() || '📦';
      let resultCat: StockExpenseCategory | null = null;

      setExpenseCategories((prev) => {
        if (payload.id) {
          const existing = prev.find((c) => c.id === payload.id);
          if (existing) {
            resultCat = { ...existing, name: cleanName, icon: cleanIcon };
            return prev.map((c) => (c.id === existing.id ? resultCat! : c));
          }
        }
        const dup = prev.find(
          (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
        );
        if (dup) {
          resultCat = { ...dup, name: cleanName, icon: cleanIcon };
          return prev.map((c) => (c.id === dup.id ? resultCat! : c));
        }
        resultCat = {
          id: `expcat-${Date.now()}`,
          name: cleanName,
          icon: cleanIcon,
          isDefault: false,
        };
        return [...prev, resultCat];
      });
      return resultCat;
    },
    []
  );

  const deleteExpenseCategory = useCallback((categoryId: string) => {
    setExpenseCategories((prev) => prev.filter((c) => c.id !== categoryId));
  }, []);

  const resetExpenseCategories = useCallback(() => {
    setExpenseCategories(DEFAULT_EXPENSE_CATEGORIES);
  }, []);

  const addExpenseRecord: BillingContextValue['addExpenseRecord'] = useCallback((input) => {
    const nowIso = new Date().toISOString();
    const entryType: ExpenseEntryType = input.entryType || 'stock';
    let workingStock = [...stockItemsRef.current];
    const newLogs: StockUsageLog[] = [];
    let stockUpdatedCount = 0;

    const lineItems: ExpenseLineItem[] = (input.items || [])
      .filter((it) => it.name.trim().length > 0 && (Number(it.qty) > 0 || Number(it.total) > 0))
      .map((it, idx) => {
        const cleanName = it.name.trim();
        const qty = Math.max(0, roundCurrency(Number(it.qty) || 0));
        const rawTotal = roundCurrency(Number(it.total) || 0);
        const unitPrice =
          Number(it.unitPrice) > 0
            ? roundCurrency(Number(it.unitPrice))
            : qty > 0 && rawTotal > 0
              ? roundCurrency(rawTotal / qty)
              : 0;
        const lineTotal =
          rawTotal > 0 ? rawTotal : roundCurrency(unitPrice * Math.max(qty, 1));
        const unit = (it.unit || 'Kg').trim() || 'Kg';
        const resolvedImg = resolveStockItemImage(cleanName, it.category, it.image);

        let matchedIdx = it.stockItemId
          ? workingStock.findIndex((s) => s.id === it.stockItemId)
          : -1;
        if (matchedIdx < 0 && entryType === 'stock') {
          matchedIdx = workingStock.findIndex(
            (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
          );
        }

        let resolvedStockId = matchedIdx >= 0 ? workingStock[matchedIdx].id : it.stockItemId;

        if (entryType === 'stock' && it.updateStock && qty > 0) {
          stockUpdatedCount += 1;
          if (matchedIdx >= 0) {
            const target = workingStock[matchedIdx];
            const prevQty = roundCurrency(Number(target.currentStock) || 0);
            const nextQty = roundCurrency(prevQty + qty);
            const prevPurchased = roundCurrency(
              Number(target.purchasedTotal ?? prevQty + (Number(target.usedTotal) || 0)) || 0
            );
            const nextPurchased = roundCurrency(prevPurchased + qty);
            const nextCost =
              unitPrice > 0
                ? unitPrice
                : lineTotal > 0 && qty > 0
                  ? roundCurrency(lineTotal / qty)
                  : target.unitCost;
            workingStock[matchedIdx] = {
              ...target,
              category: it.category || target.category,
              currentStock: nextQty,
              purchasedTotal: nextPurchased,
              usedTotal: Number(target.usedTotal) || 0,
              unitCost: nextCost,
              unit: target.unit || unit,
              image: target.image || resolvedImg,
              updatedAt: nowIso,
            };
            resolvedStockId = target.id;
            newLogs.push({
              id: `stklog-${Date.now()}-${idx}`,
              stockItemId: target.id,
              itemName: target.name,
              category: it.category || target.category,
              unit: target.unit || unit,
              unitCost: nextCost,
              totalValue: lineTotal,
              type: 'add',
              qty,
              prevStock: prevQty,
              newStock: nextQty,
              reason: `Purchase · ${input.supplierName.trim() || 'Direct'}`,
              usageDate: input.purchaseDate || nowIso.slice(0, 10),
              createdAt: nowIso,
            });
          } else {
            const createdId = `stk-${Date.now()}-${idx}`;
            const computedRate =
              unitPrice > 0 ? unitPrice : qty > 0 ? roundCurrency(lineTotal / qty) : 0;
            const newItem: StockItem = {
              id: createdId,
              name: cleanName,
              category: it.category || input.category || 'Vegetables',
              unit,
              purchasedTotal: qty,
              usedTotal: 0,
              currentStock: qty,
              minStock: 1,
              unitCost: computedRate,
              image: resolvedImg,
              updatedAt: nowIso,
            };
            workingStock = [newItem, ...workingStock];
            resolvedStockId = createdId;
            newLogs.push({
              id: `stklog-${Date.now()}-${idx}`,
              stockItemId: createdId,
              itemName: cleanName,
              category: newItem.category,
              unit,
              unitCost: computedRate,
              totalValue: lineTotal,
              type: 'add',
              qty,
              prevStock: 0,
              newStock: qty,
              reason: `New stock added via purchase`,
              usageDate: input.purchaseDate || nowIso.slice(0, 10),
              createdAt: nowIso,
            });
          }
        }

        return {
          id: `expline-${Date.now()}-${idx}`,
          stockItemId: resolvedStockId,
          name: cleanName,
          category:
            it.category ||
            input.category ||
            (matchedIdx >= 0 ? workingStock[matchedIdx]?.category : 'Other'),
          unit,
          unitPrice,
          qty,
          total: lineTotal,
          updateStock: Boolean(entryType === 'stock' && it.updateStock),
          image: (matchedIdx >= 0 ? workingStock[matchedIdx]?.image : undefined) || resolvedImg,
        };
      });

    const grandTotal = roundCurrency(
      lineItems.reduce((sum, line) => sum + (Number(line.total) || 0), 0)
    );

    const primaryCategory =
      input.category ||
      lineItems[0]?.category ||
      (entryType === 'salary'
        ? 'Employee Salary'
        : entryType === 'person'
          ? 'Person / Amount'
          : 'Vegetables');

    const newRecord: ExpenseRecord = {
      id: `exp-${Date.now()}`,
      purchaseDate: input.purchaseDate || new Date().toISOString().slice(0, 10),
      createdAt: nowIso,
      entryType,
      direction: input.direction || 'out',
      supplierName: input.supplierName.trim() || 'Local Market',
      paymentMode: input.paymentMode || 'Cash',
      notes: input.notes?.trim() || undefined,
      category: primaryCategory,
      employeeName: input.employeeName,
      salaryType: input.salaryType,
      personName: input.personName,
      purpose: input.purpose,
      items: lineItems,
      grandTotal,
      stockUpdatedCount,
    };

    const nextExpenses = [newRecord, ...expensesRef.current];
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);

    if (stockUpdatedCount > 0) {
      stockItemsRef.current = workingStock;
      setStockItems(workingStock);
      const nextLogs = [...newLogs, ...usageLogsRef.current].slice(0, 500);
      usageLogsRef.current = nextLogs;
      setStockUsageLogs(nextLogs);
    }

    return newRecord;
  }, []);

  const updateExpenseRecord: BillingContextValue['updateExpenseRecord'] = useCallback(
    (expenseId, patch) => {
      const target = expensesRef.current.find((e) => e.id === expenseId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const firstLine = target.items[0];

      const nextQty =
        patch.qty !== undefined
          ? Math.max(0, roundCurrency(Number(patch.qty) || 0))
          : firstLine?.qty ?? 0;
      const nextRate =
        patch.unitPrice !== undefined
          ? Math.max(0, roundCurrency(Number(patch.unitPrice) || 0))
          : firstLine?.unitPrice ?? 0;
      const nextTotal =
        patch.total !== undefined
          ? Math.max(0, roundCurrency(Number(patch.total) || 0))
          : firstLine && patch.qty !== undefined
            ? roundCurrency(nextQty * nextRate)
            : target.grandTotal;
      const derivedRate =
        patch.total !== undefined && nextQty > 0 && patch.unitPrice === undefined
          ? roundCurrency(nextTotal / nextQty)
          : nextRate;

      // Sync linked stock delta when quantity changes on a stock item expense
      if (
        (target.entryType || 'stock') === 'stock' &&
        firstLine?.updateStock &&
        firstLine.stockItemId &&
        patch.qty !== undefined &&
        nextQty !== firstLine.qty
      ) {
        const delta = roundCurrency(nextQty - firstLine.qty);
        const nextStockList = stockItemsRef.current.map((s) => {
          if (s.id !== firstLine.stockItemId) return s;
          const prevCurr = roundCurrency(Number(s.currentStock) || 0);
          const prevPurchased = roundCurrency(
            Number(s.purchasedTotal ?? prevCurr + (Number(s.usedTotal) || 0)) || 0
          );
          return {
            ...s,
            currentStock: Math.max(0, roundCurrency(prevCurr + delta)),
            purchasedTotal: Math.max(0, roundCurrency(prevPurchased + delta)),
            unitCost: derivedRate > 0 ? derivedRate : s.unitCost,
            updatedAt: nowIso,
          };
        });
        stockItemsRef.current = nextStockList;
        setStockItems(nextStockList);
      }

      const nextItems = target.items.map((ln, idx) =>
        idx === 0
          ? {
              ...ln,
              name: patch.itemName?.trim() || ln.name,
              category: patch.category || ln.category,
              qty: nextQty,
              unitPrice: derivedRate,
              total: nextTotal,
            }
          : ln
      );

      const updated: ExpenseRecord = {
        ...target,
        purchaseDate: patch.purchaseDate || target.purchaseDate,
        paymentMode: patch.paymentMode || target.paymentMode,
        notes: patch.notes !== undefined ? patch.notes : target.notes,
        category: patch.category || target.category,
        items: nextItems,
        grandTotal: roundCurrency(
          nextItems.reduce((s, it) => s + (Number(it.total) || 0), 0)
        ),
      };

      const nextExpenses = expensesRef.current.map((e) =>
        e.id === expenseId ? updated : e
      );
      expensesRef.current = nextExpenses;
      setExpenses(nextExpenses);
    },
    []
  );

  const deleteExpenseRecord = useCallback((expenseId: string) => {
    const nextExpenses = expensesRef.current.filter((e) => e.id !== expenseId);
    expensesRef.current = nextExpenses;
    setExpenses(nextExpenses);
  }, []);

  const deductStockItem = useCallback(
    (
      stockItemId: string,
      qtyUsed: number,
      reason = 'Daily Kitchen Usage',
      usageDate?: string
    ): boolean => {
      const cleanQty = roundCurrency(Number(qtyUsed) || 0);
      if (cleanQty <= 0) return false;
      const target = stockItemsRef.current.find((s) => s.id === stockItemId);
      if (!target) return false;

      const nowIso = new Date().toISOString();
      const prevQty = roundCurrency(Number(target.currentStock) || 0);
      const nextQty = Math.max(0, roundCurrency(prevQty - cleanQty));
      const actualDeducted = roundCurrency(prevQty - nextQty);
      if (actualDeducted <= 0) return false;

      const prevUsed = roundCurrency(Number(target.usedTotal) || 0);
      const nextUsed = roundCurrency(prevUsed + actualDeducted);
      const prevPurchased = roundCurrency(
        Number(target.purchasedTotal ?? prevQty + prevUsed) || 0
      );

      const nextStockList = stockItemsRef.current.map((s) =>
        s.id === stockItemId
          ? {
              ...s,
              purchasedTotal: prevPurchased,
              usedTotal: nextUsed,
              currentStock: nextQty,
              updatedAt: nowIso,
            }
          : s
      );
      stockItemsRef.current = nextStockList;
      setStockItems(nextStockList);

      const logEntry: StockUsageLog = {
        id: `stklog-${Date.now()}`,
        stockItemId: target.id,
        itemName: target.name,
        category: target.category,
        unit: target.unit,
        unitCost: target.unitCost,
        totalValue: roundCurrency(actualDeducted * (Number(target.unitCost) || 0)),
        type: 'use',
        qty: actualDeducted,
        prevStock: prevQty,
        newStock: nextQty,
        reason: reason.trim() || 'Daily Kitchen Usage',
        usageDate: usageDate || nowIso.slice(0, 10),
        createdAt: nowIso,
      };
      const nextLogs = [logEntry, ...usageLogsRef.current].slice(0, 500);
      usageLogsRef.current = nextLogs;
      setStockUsageLogs(nextLogs);
      return true;
    },
    []
  );

  const restockStockItem: BillingContextValue['restockStockItem'] = useCallback(
    (stockItemId, qtyAdded, options) => {
      const cleanQty = roundCurrency(Number(qtyAdded) || 0);
      if (cleanQty <= 0) return false;
      const target = stockItemsRef.current.find((s) => s.id === stockItemId);
      if (!target) return false;

      const nowIso = new Date().toISOString();
      const unitCost =
        options?.unitPrice !== undefined && options.unitPrice > 0
          ? roundCurrency(options.unitPrice)
          : target.unitCost;

      if (options?.recordExpense) {
        addExpenseRecord({
          purchaseDate: options.purchaseDate || nowIso.slice(0, 10),
          supplierName: options.supplierName?.trim() || 'Direct Restock',
          paymentMode: 'Cash',
          entryType: 'stock',
          category: target.category,
          items: [
            {
              stockItemId: target.id,
              name: target.name,
              category: target.category,
              unit: target.unit,
              unitPrice: unitCost,
              qty: cleanQty,
              total: roundCurrency(unitCost * cleanQty),
              updateStock: true,
              image: target.image,
            },
          ],
        });
        return true;
      }

      const prevQty = roundCurrency(Number(target.currentStock) || 0);
      const nextQty = roundCurrency(prevQty + cleanQty);
      const prevPurchased = roundCurrency(
        Number(target.purchasedTotal ?? prevQty + (Number(target.usedTotal) || 0)) || 0
      );
      const nextPurchased = roundCurrency(prevPurchased + cleanQty);
      const nextStockList = stockItemsRef.current.map((s) =>
        s.id === stockItemId
          ? {
              ...s,
              purchasedTotal: nextPurchased,
              currentStock: nextQty,
              unitCost,
              updatedAt: nowIso,
            }
          : s
      );
      stockItemsRef.current = nextStockList;
      setStockItems(nextStockList);

      const logEntry: StockUsageLog = {
        id: `stklog-${Date.now()}`,
        stockItemId: target.id,
        itemName: target.name,
        category: target.category,
        unit: target.unit,
        unitCost,
        totalValue: roundCurrency(cleanQty * unitCost),
        type: 'add',
        qty: cleanQty,
        prevStock: prevQty,
        newStock: nextQty,
        reason: options?.supplierName?.trim() || 'Manual Stock Increase',
        usageDate: options?.purchaseDate || nowIso.slice(0, 10),
        createdAt: nowIso,
      };
      const nextLogs = [logEntry, ...usageLogsRef.current].slice(0, 500);
      usageLogsRef.current = nextLogs;
      setStockUsageLogs(nextLogs);
      return true;
    },
    [addExpenseRecord]
  );

  const upsertStockItem: BillingContextValue['upsertStockItem'] = useCallback((input) => {
    const nowIso = new Date().toISOString();
    const cleanName = input.name.trim();
    const existing = input.id
      ? stockItemsRef.current.find((s) => s.id === input.id)
      : stockItemsRef.current.find(
          (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
        );

    const resolvedImg = resolveStockItemImage(cleanName, input.category, input.image);

    if (existing) {
      const nextStockVal =
        input.currentStock !== undefined
          ? Math.max(0, roundCurrency(Number(input.currentStock) || 0))
          : existing.currentStock;
      const usedVal = Number(existing.usedTotal) || 0;
      const updated: StockItem = {
        ...existing,
        name: cleanName || existing.name,
        category: input.category || existing.category,
        unit: input.unit || existing.unit,
        currentStock: nextStockVal,
        purchasedTotal: Math.max(
          Number(existing.purchasedTotal) || 0,
          roundCurrency(nextStockVal + usedVal)
        ),
        usedTotal: usedVal,
        minStock:
          input.minStock !== undefined
            ? Math.max(0, roundCurrency(Number(input.minStock) || 0))
            : existing.minStock,
        unitCost:
          input.unitCost !== undefined
            ? Math.max(0, roundCurrency(Number(input.unitCost) || 0))
            : existing.unitCost,
        image: input.image !== undefined ? resolvedImg : existing.image,
        updatedAt: nowIso,
      };
      const nextStockList = stockItemsRef.current.map((s) =>
        s.id === existing.id ? updated : s
      );
      stockItemsRef.current = nextStockList;
      setStockItems(nextStockList);
      if (nextStockVal !== existing.currentStock) {
        const logEntry: StockUsageLog = {
          id: `stklog-${Date.now()}`,
          stockItemId: updated.id,
          itemName: updated.name,
          category: updated.category,
          unit: updated.unit,
          unitCost: updated.unitCost,
          type: 'adjust',
          qty: Math.abs(roundCurrency(nextStockVal - existing.currentStock)),
          prevStock: existing.currentStock,
          newStock: nextStockVal,
          reason: 'Stock updated manually',
          createdAt: nowIso,
        };
        const nextLogs = [logEntry, ...usageLogsRef.current].slice(0, 500);
        usageLogsRef.current = nextLogs;
        setStockUsageLogs(nextLogs);
      }
      return updated;
    }

    const startStock = Math.max(0, roundCurrency(Number(input.currentStock) || 0));
    const created: StockItem = {
      id: `stk-${Date.now()}`,
      name: cleanName,
      category: input.category || 'Vegetables',
      unit: input.unit || 'Kg',
      purchasedTotal: startStock,
      usedTotal: 0,
      currentStock: startStock,
      minStock: Math.max(0, roundCurrency(Number(input.minStock ?? 1) || 0)),
      unitCost: Math.max(0, roundCurrency(Number(input.unitCost) || 0)),
      image: resolvedImg,
      updatedAt: nowIso,
    };
    const nextStockList = [created, ...stockItemsRef.current];
    stockItemsRef.current = nextStockList;
    setStockItems(nextStockList);
    return created;
  }, []);

  const deleteStockItem = useCallback((stockItemId: string) => {
    const nextStockList = stockItemsRef.current.filter((s) => s.id !== stockItemId);
    stockItemsRef.current = nextStockList;
    setStockItems(nextStockList);
  }, []);

  const clearAllStockData = useCallback(() => {
    stockItemsRef.current = [];
    setStockItems([]);
    usageLogsRef.current = [];
    setStockUsageLogs([]);
  }, []);

  const value: BillingContextValue = {
    cart,
    addToCart,
    updateCartItemVariant,
    updateQty,
    removeFromCart,
    clearCart,
    cartSubtotal,
    parcelCharge,
    deliveryCharge,
    deliveryAddress,
    setDeliveryAddress,
    deliveryChargeOverride,
    setDeliveryChargeOverride,
    cartTotal,
    cartCount,
    orderType,
    setOrderType,
    pendingModeSwitch,
    requestOrderTypeSwitch,
    resolveModeSwitch,
    tables,
    selectedTableId,
    setSelectedTableId,
    activeTokenNo,
    heldBills,
    isTableModalOpen,
    setIsTableModalOpen,
    tableModalTab,
    setTableModalTab,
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
    moveTakeAwayToDineIn,
    assignDineInCustomerAndTable,
    dineInGateTrigger,
    settleHeldBill,
    deleteHeldBill,
    createDineInToken,
    addRoundToDineInToken,
    settleBalanceOnOpenToken,
    collectPayAndCloseDineInToken,
    closeSettledDineInToken,
    addingExtraToken,
    startAddingExtraToToken,
    startNewPosDineInToken,
    startNewPosTakeAwayOrder,
    startNewPosHomeDeliveryOrder,
    cancelAddingExtraToToken,
    holdPosDineInOrder,
    payPosExtraItems,
    discardPosDraft,
    discountDraft,
    setDiscountDraft,
    discountSummary,
    isCartOpen,
    setIsCartOpen,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    paymentMode,
    setPaymentMode,
    splitDraft,
    setSplitDraft,
    resetPaymentDraft,
    editingOrder,
    startEditOrder,
    cancelEditOrder,
    recentlyUpdatedInvoice,
    orders,
    finalizeOrder,
    deleteOrder,
    storeSettings,
    updateStoreSettings,
    categories,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemStatus,
    addCategory,
    updateCategory,
    deleteCategory,
    pricingModes,
    savePricingMode,
    deletePricingMode,
    resetPricingModes,
    comboOffers,
    addComboOffer,
    updateComboOffer,
    deleteComboOffer,
    toggleComboOfferActive,
    addComboToCart,
    exportBackup,
    importBackup,
    staffList,
    staffRoles,
    staffShifts,
    currentUser,
    setCurrentUser,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    toggleStaffStatus,
    recoverMasterAccess,
    saveStaffRole,
    deleteStaffRole,
    saveStaffShift,
    deleteStaffShift,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomLevel,
    zoomHudVisible,
    tabCartCounts,
    activeBillingTabId,
    switchBillingTab,
    removeBillingTabDraft,
    stockItems,
    expenses,
    stockUsageLogs,
    expenseCategories,
    saveExpenseCategory,
    deleteExpenseCategory,
    resetExpenseCategories,
    addExpenseRecord,
    updateExpenseRecord,
    deleteExpenseRecord,
    deductStockItem,
    restockStockItem,
    upsertStockItem,
    deleteStockItem,
    clearAllStockData,
  };

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

