import { useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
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
import { getNextInvoiceNo } from '../utils/invoiceUtils';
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
  DiscountDraft,
  FinalizeOrderMeta,
  MenuCategory,
  MenuItem,
  Order,
  PricingMode,
  SplitDraft,
  StaffMember,
  StaffRoleOption,
  StaffShiftOption,
  StoreSettings,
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
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as Order[]) : INITIAL_ORDERS;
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

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [splitDraft, setSplitDraft] = useState<SplitDraft>({ source: null, value: '' });
  const [discountDraft, setDiscountDraft] = useState<DiscountDraft>({ type: 'amount', value: '' });

  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [recentlyUpdatedInvoice, setRecentlyUpdatedInvoice] = useState<string | number | null>(null);

  const resetPaymentDraft = useCallback(() => {
    setPaymentMode('Cash');
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
  }, []);

  const startEditOrder = useCallback((order: Order) => {
    if (!order) return;
    setEditingOrder(order);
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
  }, []);

  const cancelEditOrder = useCallback(() => {
    setEditingOrder(null);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    resetPaymentDraft();
    setIsCartOpen(false);
  }, [resetPaymentDraft]);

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
      version: '1.0.5',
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

  const addComboToCart = useCallback((offer: ComboOffer) => {
    const key = `combo__${offer.id}`;
    const summary = offer.items
      .map((i) => `${i.qty}x ${i.name}${i.variant ? ` (${i.variant})` : ''}`)
      .join(' + ');
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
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
    });
  }, []);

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

  const addToCart = useCallback((item: MenuItem, variant: string | null, price: number) => {
    const key = `${item.id}__${variant || 'flat'}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        { key, itemId: item.id, name: item.name, variant: variant || null, unitPrice: price, qty: 1 },
      ];
    });
  }, []);

  const updateCartItemVariant = useCallback(
    (oldKey: string, newVariant: string) => {
      setCart((prev) => {
        const targetItem = prev.find((c) => c.key === oldKey);
        if (!targetItem || targetItem.variant === newVariant) return prev;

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
        if (existingIndex >= 0 && newKey !== oldKey) {
          return prev
            .map((c) => (c.key === newKey ? { ...c, qty: c.qty + targetItem.qty } : c))
            .filter((c) => c.key !== oldKey);
        }
        return prev.map((c) =>
          c.key === oldKey ? { ...c, key: newKey, variant: newVariant, unitPrice: newPrice } : c
        );
      });
    },
    [categories]
  );

  const updateQty = useCallback((key: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((c) => c.key !== key);
      return prev.map((c) => (c.key === key ? { ...c, qty } : c));
    });
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSplitDraft({ source: null, value: '' });
    setDiscountDraft({ type: 'amount', value: '' });
  }, []);

  const cartSubtotal = roundCurrency(cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0));
  const discountSummary = calculateDiscount(cartSubtotal, discountDraft);
  const cartTotal = discountSummary.netTotal;
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);

  const finalizeOrder = useCallback(
    ({ paymentMode: nextMode, paymentSplit, customerName: cName, customerPhone: cPhone, discount }: FinalizeOrderMeta): Order => {
      const now = new Date();
      const resolvedMode = nextMode || 'Cash';
      const resolvedDiscount = calculateDiscount(cartSubtotal, discount || discountDraft);
      const finalTotal = resolvedDiscount.netTotal;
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
        total: finalTotal,
      };
      setOrders((prev) => [order, ...prev]);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      return order;
    },
    [cart, cartSubtotal, discountDraft, orders, editingOrder]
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
    cartTotal,
    cartCount,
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
  };

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

