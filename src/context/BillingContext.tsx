import { useEffect, useState, useCallback, useRef, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { CATEGORIES as INITIAL_CATEGORIES } from '../data/menuData';
import { INITIAL_STAFF, DEFAULT_SETTINGS, INITIAL_ORDERS } from '../data/defaultSeedData';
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
  DEFAULT_STAFF_ROLES,
  DEFAULT_STAFF_SHIFTS,
  normalizeStaffList,
  DEFAULT_ADMIN_USER,
  DEFAULT_ADMIN_PASS,
} from '../utils/staffConfig';
import type {
  BillingContextValue,
  CartItem,
  ComboOffer,
  DiningTable,
  DiscountDraft,
  FinalizeOrderMeta,
  HeldTableBill,
  MenuCategory,
  MenuItem,
  Order,
  OrderType,
  ParcelConfig,
  PricingMode,
  SplitDraft,
  StaffMember,
  StaffRoleOption,
  StaffShiftOption,
  StoreSettings,
  TabBillDraft,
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

const DEFAULT_TABLES: DiningTable[] = Array.from({ length: 8 }, (_, idx) => ({
  id: `table-${idx + 1}`,
  name: `Table ${idx + 1}`,
  seats: idx < 4 ? 4 : 6,
}));

const DEFAULT_PARCEL_CONFIG: ParcelConfig = {
  enabled: true,
  singleItemCharge: 10,
  multiItemCharge: 20,
};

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

function loadOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ORDERS;
    return (parsed as Order[]).map((o) => {
      const inv = parseInvoiceNo(o?.invoiceNo);
      const tok = Number(o?.tokenNo || 0);
      if (inv && inv.isPrefixed && inv.seq < 1000 && tok >= 1000) {
        return { ...o, tokenNo: inv.seq };
      }
      return o;
    });
  } catch {
    return INITIAL_ORDERS;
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

export function BillingProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>(loadOrders);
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
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [splitDraft, setSplitDraft] = useState<SplitDraft>({ source: null, value: '' });
  const [discountDraft, setDiscountDraft] = useState<DiscountDraft>({ type: 'amount', value: '' });

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [recentlyUpdatedInvoice, setRecentlyUpdatedInvoice] = useState<string | number | null>(null);

  const [orderType, setOrderTypeState] = useState<OrderType>(() => {
    try {
      return localStorage.getItem(ORDER_TYPE_KEY) === 'take-away' ? 'take-away' : 'dine-in';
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
  const [dineInGateTrigger, setDineInGateTrigger] = useState<number>(0);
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
    selectedTableId,
    activeTokenNo,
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
      selectedTableId,
      activeTokenNo,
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
    selectedTableId,
    activeTokenNo,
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
      paymentMode: prevMeta.paymentMode,
      splitDraft: { ...splitDraftRef.current },
      discountDraft: { ...prevMeta.discountDraft },
      editingOrder: prevMeta.editingOrder,
      orderType: prevMeta.orderType,
      selectedTableId: prevMeta.selectedTableId,
      activeTokenNo: prevMeta.activeTokenNo,
      isCartOpen: isCartOpenRef.current,
    };

    const defaultOrderType: OrderType = (() => {
      try {
        return localStorage.getItem(ORDER_TYPE_KEY) === 'take-away' ? 'take-away' : 'dine-in';
      } catch {
        return 'dine-in';
      }
    })();

    const nextDraft: TabBillDraft = tabDraftsRef.current[nextTabId] || {
      cart: [],
      customerName: '',
      customerPhone: '',
      paymentMode: 'Cash',
      splitDraft: { source: null, value: '' },
      discountDraft: { type: 'amount', value: '' },
      editingOrder: null,
      orderType: defaultOrderType,
      selectedTableId: null,
      activeTokenNo: null,
      isCartOpen: false,
    };

    const nextCart = nextDraft.cart.map((c) => ({ ...c }));
    activeBillingTabIdRef.current = nextTabId;
    cartRef.current = nextCart;
    splitDraftRef.current = { ...nextDraft.splitDraft };
    isCartOpenRef.current = nextDraft.isCartOpen;
    dineInMetaRef.current = {
      orderType: nextDraft.orderType,
      customerName: nextDraft.customerName,
      customerPhone: nextDraft.customerPhone,
      selectedTableId: nextDraft.selectedTableId,
      activeTokenNo: nextDraft.activeTokenNo,
      editingOrder: nextDraft.editingOrder,
      discountDraft: { ...nextDraft.discountDraft },
      paymentMode: nextDraft.paymentMode,
    };

    setActiveBillingTabId(nextTabId);
    setCart(nextCart);
    setCustomerNameState(nextDraft.customerName);
    setCustomerPhoneState(nextDraft.customerPhone);
    setPaymentMode(nextDraft.paymentMode);
    setSplitDraft({ ...nextDraft.splitDraft });
    setDiscountDraft({ ...nextDraft.discountDraft });
    setEditingOrder(nextDraft.editingOrder);
    setOrderTypeState(nextDraft.orderType);
    setSelectedTableIdState(nextDraft.selectedTableId);
    setActiveTokenNo(nextDraft.activeTokenNo);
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
        if (next === 'take-away') {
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
    setOrderTypeState(order.orderType === 'take-away' ? 'take-away' : 'dine-in');
    setSelectedTableId(order.tableId || null);
    setActiveTokenNo(order.tokenNo ?? null);
    setCart((order.items || []).map((it) => ({ ...it })));
    setCustomerName(order.customerName || '');
    setCustomerPhone(order.customerPhone || '');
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
  }, [setCustomerName, setCustomerPhone, setSelectedTableId]);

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
      version: '1.0.8',
      exportedAt: new Date().toISOString(),
      orders,
      storeSettings,
      categories,
      pricingModes,
      staffList,
      staffRoles,
      staffShifts,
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
  }, [orders, storeSettings, categories, pricingModes, staffList, staffRoles, staffShifts]);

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
    if (
      meta.orderType !== 'dine-in' ||
      meta.editingOrder ||
      !meta.customerPhone.trim() ||
      !meta.customerName.trim()
    ) {
      return;
    }

    if (nextCart.length === 0) {
      const currentHeld = heldBillsRef.current;
      const cleanPhone = meta.customerPhone.trim();
      const matchedHeld =
        (meta.activeTokenNo !== null && currentHeld.find((h) => h.tokenNo === meta.activeTokenNo)) ||
        currentHeld.find((h) => (h.customerPhone || '').trim() === cleanPhone) ||
        null;
      if (matchedHeld) {
        const nextHeldList = currentHeld.filter((h) => h.id !== matchedHeld.id);
        heldBillsRef.current = nextHeldList;
        setHeldBills(nextHeldList);
      }
      return;
    }

    const currentTables = tablesRef.current;
    const currentHeld = heldBillsRef.current;
    const currentOrders = ordersRef.current;
    const firstFreeTable = currentTables.find(
      (t) => !currentHeld.some((h) => h.tableId === t.id)
    );
    const targetTable =
      currentTables.find((t) => t.id === meta.selectedTableId) || firstFreeTable || currentTables[0];
    if (!targetTable) return;

    const cleanPhone = meta.customerPhone.trim();
    const cleanName = meta.customerName.trim();
    const matchedHeld =
      (meta.activeTokenNo !== null && currentHeld.find((h) => h.tokenNo === meta.activeTokenNo)) ||
      currentHeld.find((h) => (h.customerPhone || '').trim() === cleanPhone) ||
      null;

    const resolvedToken =
      meta.activeTokenNo ??
      matchedHeld?.tokenNo ??
      getNextTokenNo(currentOrders, currentHeld);

    if (meta.selectedTableId !== targetTable.id) {
      dineInMetaRef.current.selectedTableId = targetTable.id;
      setSelectedTableIdState(targetTable.id);
    }
    if (meta.activeTokenNo !== resolvedToken) {
      dineInMetaRef.current.activeTokenNo = resolvedToken;
      setActiveTokenNo(resolvedToken);
    }

    const nowIso = new Date().toISOString();
    const discVal = meta.discountDraft.value !== '' ? meta.discountDraft : undefined;
    const syncedHeld: HeldTableBill = {
      id: matchedHeld?.id || `held-${Date.now()}`,
      tableId: targetTable.id,
      tableName: targetTable.name,
      tokenNo: resolvedToken,
      items: nextCart.map((c) => ({ ...c })),
      customerName: cleanName,
      customerPhone: cleanPhone,
      discount: discVal,
      paymentMode: meta.paymentMode || 'Cash',
      tableStatus: matchedHeld?.tableStatus,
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
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
    setSelectedTableId(null);
    setActiveTokenNo(null);
    dineInMetaRef.current.activeTokenNo = null;
  }, [setCustomerName, setCustomerPhone, setSelectedTableId]);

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
        if (nextMode === 'take-away') {
          setCustomerName('');
          setCustomerPhone('');
        }
        setOrderType(nextMode);
        return;
      }
      // Dine-In items with a checked-in customer are already auto-held safely in heldBills:
      // switching to Take Away opens a fresh 0-item Take-Away bill immediately without asking.
      if (orderType === 'dine-in' && nextMode === 'take-away') {
        cartRef.current = [];
        dineInMetaRef.current.activeTokenNo = null;
        dineInMetaRef.current.selectedTableId = null;
        dineInMetaRef.current.customerName = '';
        dineInMetaRef.current.customerPhone = '';
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
        setOrderType('take-away');
        setIsCartOpen(false);
        return;
      }
      setPendingModeSwitch(nextMode);
    },
    [orderType, cart.length, resetPaymentDraft, setCustomerName, setCustomerPhone, setOrderType, setSelectedTableId]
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

        const movedName = target.customerName || '';
        const movedPhone = target.customerPhone || '';
        const movedDiscount = target.discount || { type: 'amount' as const, value: '' };
        const movedPayment = target.paymentMode || 'Cash';

        dineInMetaRef.current = {
          ...dineInMetaRef.current,
          orderType: 'take-away',
          selectedTableId: null,
          activeTokenNo: null,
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
        };
      }

      setSelectedTableIdState(null);
      setActiveTokenNo(null);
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

      if (cartRef.current.length > 0 && cleanPhone && cleanName) {
        syncDineInHoldFromCart(cartRef.current);
      }
    },
    [setOrderType, syncDineInHoldFromCart]
  );

  const moveTakeAwayToDineIn = useCallback(() => {
    const meta = dineInMetaRef.current;
    dineInMetaRef.current = {
      ...dineInMetaRef.current,
      orderType: 'dine-in',
    };
    setOrderType('dine-in');
    setPendingModeSwitch(null);

    const hasDetails = Boolean(
      meta.customerPhone.trim() && meta.customerName.trim() && meta.selectedTableId
    );
    if (hasDetails && cartRef.current.length > 0) {
      syncDineInHoldFromCart(cartRef.current);
      return;
    }
    setIsCartOpen(false);
    setDineInGateTrigger((n) => n + 1);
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
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
        setOrderType(targetMode);
        setIsCartOpen(false);
        return;
      }
      if (decision === 'keep-items') {
        if (targetMode === 'take-away') {
          convertHeldToTakeAway();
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

  const deleteHeldBill = useCallback((heldId: string) => {
    const target = heldBills.find((h) => h.id === heldId);
    setHeldBills((prev) => prev.filter((h) => h.id !== heldId));
    if (
      target &&
      ((selectedTableId === target.tableId && activeTokenNo === target.tokenNo) ||
        (customerPhone.trim() && customerPhone.trim() === (target.customerPhone || '').trim()))
    ) {
      cartRef.current = [];
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      resetPaymentDraft();
      setSelectedTableId(null);
      setActiveTokenNo(null);
      dineInMetaRef.current.activeTokenNo = null;
    }
  }, [heldBills, selectedTableId, activeTokenNo, customerPhone, resetPaymentDraft, setCustomerName, setCustomerPhone, setSelectedTableId]);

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
    orderType === 'take-away' && parcelConfig.enabled && cartCount > 0
      ? roundCurrency(cartCount === 1 ? parcelConfig.singleItemCharge : parcelConfig.multiItemCharge)
      : 0;
  const discountSummary = calculateDiscount(cartSubtotal, discountDraft);
  const cartTotal = roundCurrency(Math.max(0, discountSummary.netTotal + parcelCharge));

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
    }: FinalizeOrderMeta): Order => {
      const now = new Date();
      const resolvedMode = nextMode || 'Cash';
      const resolvedOrderType: OrderType = metaOrderType || orderType;
      const resolvedParcel =
        resolvedOrderType === 'take-away'
          ? roundCurrency(metaParcelCharge ?? parcelCharge)
          : 0;
      const resolvedDiscount = calculateDiscount(cartSubtotal, discount || discountDraft);
      const finalTotal = roundCurrency(Math.max(0, resolvedDiscount.netTotal + resolvedParcel));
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
      const resolvedToken =
        metaTokenNo ?? activeTokenNo ?? parseInvoiceNo(invoiceNo)?.seq ?? undefined;
      const order: Order = {
        invoiceNo,
        date: now.toISOString(),
        paymentMode: resolvedMode,
        paymentSplit: normalizedSplit,
        customerName: cName?.trim() || 'Walk-in Customer',
        customerPhone: cPhone?.trim() || '',
        items: cart.map((c) => ({ ...c })),
        subtotal: cartSubtotal,
        discountAmount: resolvedDiscount.amount,
        discountType: resolvedDiscount.amount > 0 ? resolvedDiscount.type : null,
        discountValue: resolvedDiscount.amount > 0 ? resolvedDiscount.rate : 0,
        parcelCharge: resolvedParcel,
        orderType: resolvedOrderType,
        tableId: resolvedTableId,
        tableName: resolvedTableName,
        tokenNo: resolvedToken,
        total: finalTotal,
      };
      setOrders((prev) => [order, ...prev]);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      if (resolvedTableId) {
        setHeldBills((prev) => prev.filter((h) => h.tableId !== resolvedTableId));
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
      setHeldBills((prev) => prev.filter((h) => h.id !== heldId));
      if (selectedTableId === target.tableId && activeTokenNo === target.tokenNo) {
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        resetPaymentDraft();
        setSelectedTableId(null);
        setActiveTokenNo(null);
      }
      return order;
    },
    [heldBills, orders, selectedTableId, activeTokenNo, resetPaymentDraft, setCustomerName, setCustomerPhone, setSelectedTableId]
  );

  const deleteOrder = useCallback(
    (invoiceNo: string | number) => {
      setOrders((prev) => {
        const remaining = prev.filter((o) => String(o.invoiceNo) !== String(invoiceNo));
        localStorage.setItem(COUNTER_KEY, String(getNextInvoiceNo(remaining, new Date())));
        return remaining;
      });
      if (editingOrder && String(editingOrder.invoiceNo) === String(invoiceNo)) {
        cancelEditOrder();
      }
    },
    [editingOrder, cancelEditOrder]
  );

  const value: BillingContextValue = {
    cart,
    addToCart,
    updateCartItemVariant,
    updateQty,
    removeFromCart,
    clearCart,
    cartSubtotal,
    parcelCharge,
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
  };

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

