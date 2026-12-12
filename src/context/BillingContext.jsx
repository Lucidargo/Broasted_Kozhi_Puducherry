import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { CATEGORIES as INITIAL_CATEGORIES } from '../data/menuData';
import { SPLIT_PAYMENT_MODE, roundCurrency, formatShortAmount } from '../utils/paymentUtils';
import { DEFAULT_PRICING_MODES } from '../utils/variantConfig';
import { getNextInvoiceNo } from '../utils/invoiceUtils';
import {
  DEFAULT_STAFF_ROLES,
  DEFAULT_STAFF_SHIFTS,
  normalizeStaffList,
  DEFAULT_ADMIN_USER,
  DEFAULT_ADMIN_PASS,
} from '../utils/staffConfig';

const BillingContext = createContext(null);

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

export const MIN_ZOOM = 75;
export const MAX_ZOOM = 135;
export const ZOOM_STEP = 5;

function clampZoom(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 100;
  const stepped = Math.round(num / ZOOM_STEP) * ZOOM_STEP;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, stepped));
}

function loadZoom() {
  try {
    const raw = localStorage.getItem(ZOOM_KEY);
    return raw ? clampZoom(raw) : 100;
  } catch {
    return 100;
  }
}

export const INITIAL_STAFF = [
  { id: 'st-1', name: 'Admin Manager', role: 'Store Manager', shift: 'Morning Shift', status: 'Active', phone: '9865644549', email: 'admin@brostedkozhi.com', username: 'admin', password: 'bk@2024', canLogin: true, ordersHandled: 142 },
  { id: 'st-2', name: 'Rahul Sharma', role: 'Head Cashier', shift: 'Morning Shift', status: 'Active', phone: '9876543210', email: 'rahul@brostedkozhi.com', username: 'rahul', password: '', canLogin: false, ordersHandled: 89 },
  { id: 'st-3', name: 'Priya Verma', role: 'Counter Assistant', shift: 'Evening Shift', status: 'On Leave', phone: '9845123789', email: 'priya@brostedkozhi.com', username: 'priya', password: '', canLogin: false, ordersHandled: 54 },
  { id: 'st-4', name: 'Vikram Singh', role: 'Kitchen Chief', shift: 'All Day', status: 'Active', phone: '9789012345', email: 'vikram@brostedkozhi.com', username: 'vikram', password: '', canLogin: false, ordersHandled: 210 },
];

function loadStaff() {
  try {
    const raw = localStorage.getItem(STAFF_KEY);
    const parsed = raw ? JSON.parse(raw) : INITIAL_STAFF;
    const normalized = normalizeStaffList(parsed);
    return normalized.length > 0 ? normalized : INITIAL_STAFF;
  } catch {
    return INITIAL_STAFF;
  }
}

function loadStaffRoles() {
  try {
    const raw = localStorage.getItem(STAFF_ROLES_KEY);
    if (!raw) return DEFAULT_STAFF_ROLES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STAFF_ROLES;
  } catch {
    return DEFAULT_STAFF_ROLES;
  }
}

function loadStaffShifts() {
  try {
    const raw = localStorage.getItem(STAFF_SHIFTS_KEY);
    if (!raw) return DEFAULT_STAFF_SHIFTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STAFF_SHIFTS;
  } catch {
    return DEFAULT_STAFF_SHIFTS;
  }
}

function loadCurrentUser() {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadPricingModes() {
  try {
    const raw = localStorage.getItem(PRICING_MODES_KEY);
    if (!raw) return DEFAULT_PRICING_MODES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PRICING_MODES;
  } catch {
    return DEFAULT_PRICING_MODES;
  }
}

export const DEFAULT_SETTINGS = {
  storeName: 'Broasted Kozhi',
  address: `No. 18, West Car Street,
Villianur,
Pondicherry 605110`,
  phone: '9894846478',
  billTitle: 'Bill of Supply',
  currencySymbol: '₹',
  footerNote: 'Thank you for visiting Broasted Kozhi! Come back soon!',
};

export const INITIAL_ORDERS = [
  {
    invoiceNo: 1001,
    date: '2026-10-07T13:30:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Rajesh Kumar',
    customerPhone: '9842155670',
    items: [
      { key: 'item-1', name: '4 Pcs Broasted Chicken', variant: 'Full', unitPrice: 420, qty: 1 },
      { key: 'item-2', name: 'Tropical Delight', variant: 'Regular', unitPrice: 99, qty: 2 }
    ],
    subtotal: 618,
    total: 618
  },
  {
    invoiceNo: 1002,
    date: '2026-10-06T19:15:00.000Z',
    paymentMode: 'Cash',
    customerName: 'Priya Sundaram',
    customerPhone: '9789456123',
    items: [
      { key: 'item-3', name: 'BK Special Fried Bird', variant: 'Full Bird', unitPrice: 480, qty: 1 },
      { key: 'item-4', name: 'Loaded Cheese Fries', variant: 'Large', unitPrice: 160, qty: 1 }
    ],
    subtotal: 640,
    total: 640
  },
  {
    invoiceNo: 1003,
    date: '2026-10-06T14:10:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Rajesh Kumar',
    customerPhone: '9842155670',
    items: [
      { key: 'item-5', name: 'Zinger Crispy Burger', variant: 'Single', unitPrice: 149, qty: 2 },
      { key: 'item-6', name: 'Mint Mojito', variant: 'Regular', unitPrice: 89, qty: 2 }
    ],
    subtotal: 476,
    total: 476
  },
  {
    invoiceNo: 1004,
    date: '2026-10-05T20:45:00.000Z',
    paymentMode: 'Card',
    customerName: 'Karthik Raja',
    customerPhone: '9845123987',
    items: [
      { key: 'item-1', name: '4 Pcs Broasted Chicken', variant: 'Full', unitPrice: 420, qty: 2 },
      { key: 'item-7', name: 'Bluecuraco', variant: 'Regular', unitPrice: 89, qty: 2 }
    ],
    subtotal: 1018,
    total: 1018
  },
  {
    invoiceNo: 1005,
    date: '2026-10-05T13:00:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Rajesh Kumar',
    customerPhone: '9842155670',
    items: [
      { key: 'item-8', name: 'Chicken Crispy Wrap', variant: 'Single', unitPrice: 139, qty: 1 },
      { key: 'item-2', name: 'Tropical Delight', variant: 'Regular', unitPrice: 99, qty: 1 }
    ],
    subtotal: 238,
    total: 238
  },
  {
    invoiceNo: 1006,
    date: '2026-10-04T18:20:00.000Z',
    paymentMode: 'Cash',
    customerName: 'Anand V',
    customerPhone: '9944112233',
    items: [
      { key: 'item-9', name: 'Steam Chicken Momos (6 Pcs)', variant: 'Plate', unitPrice: 120, qty: 2 },
      { key: 'item-10', name: 'Pinacolada', variant: 'Regular', unitPrice: 99, qty: 1 }
    ],
    subtotal: 339,
    total: 339
  },
  {
    invoiceNo: 1007,
    date: '2026-10-03T21:00:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Priya Sundaram',
    customerPhone: '9789456123',
    items: [
      { key: 'item-1', name: '4 Pcs Broasted Chicken', variant: 'Full', unitPrice: 420, qty: 1 },
      { key: 'item-6', name: 'Mint Mojito', variant: 'Regular', unitPrice: 89, qty: 2 }
    ],
    subtotal: 598,
    total: 598
  },
  {
    invoiceNo: 1008,
    date: '2026-10-02T12:45:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Rajesh Kumar',
    customerPhone: '9842155670',
    items: [
      { key: 'item-3', name: 'BK Special Fried Bird', variant: 'Full Bird', unitPrice: 480, qty: 1 },
      { key: 'item-7', name: 'Bluecuraco', variant: 'Regular', unitPrice: 89, qty: 1 }
    ],
    subtotal: 569,
    total: 569
  },
  {
    invoiceNo: 1009,
    date: '2026-10-01T20:10:00.000Z',
    paymentMode: 'Cash',
    customerName: 'Karthik Raja',
    customerPhone: '9845123987',
    items: [
      { key: 'item-5', name: 'Zinger Crispy Burger', variant: 'Single', unitPrice: 149, qty: 3 },
      { key: 'item-4', name: 'Loaded Cheese Fries', variant: 'Large', unitPrice: 160, qty: 1 }
    ],
    subtotal: 607,
    total: 607
  },
  {
    invoiceNo: 1010,
    date: '2026-09-28T19:30:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Devi M',
    customerPhone: '9655887711',
    items: [
      { key: 'item-8', name: 'Chicken Crispy Wrap', variant: 'Single', unitPrice: 139, qty: 2 }
    ],
    subtotal: 278,
    total: 278
  },
  {
    invoiceNo: 1011,
    date: '2026-09-25T14:15:00.000Z',
    paymentMode: 'Cash',
    customerName: 'Suresh Kumar',
    customerPhone: '9443211009',
    items: [
      { key: 'item-11', name: 'Chocolate Milkshake', variant: 'Regular', unitPrice: 110, qty: 2 },
      { key: 'item-12', name: 'Peri Peri Wings (6 Pcs)', variant: 'Plate', unitPrice: 180, qty: 1 }
    ],
    subtotal: 400,
    total: 400
  },
  {
    invoiceNo: 1012,
    date: '2026-09-20T20:00:00.000Z',
    paymentMode: 'UPI',
    customerName: 'Rajesh Kumar',
    customerPhone: '9842155670',
    items: [
      { key: 'item-1', name: '4 Pcs Broasted Chicken', variant: 'Full', unitPrice: 420, qty: 1 },
      { key: 'item-6', name: 'Mint Mojito', variant: 'Regular', unitPrice: 89, qty: 1 }
    ],
    subtotal: 509,
    total: 509
  }
];

function loadOrders() {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ORDERS;
  } catch {
    return INITIAL_ORDERS;
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
    const legacyRaw = localStorage.getItem('bk_settings_v1');
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.selectedPrinter) {
        return { ...DEFAULT_SETTINGS, selectedPrinter: legacy.selectedPrinter };
      }
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadCategories() {
  try {
    const raw = localStorage.getItem(MENU_KEY);
    if (!raw) return INITIAL_CATEGORIES;
    const saved = JSON.parse(raw);

    const initCatMap = new Map();
    const initItemMap = new Map();

    INITIAL_CATEGORIES.forEach((c) => {
      initCatMap.set(c.id, c);
      (c.items || []).forEach((i) => initItemMap.set(i.id, i));
    });

    return saved.map((cat) => {
      const initCat = initCatMap.get(cat.id);
      const isCustomCatImg = cat.image && (cat.image.startsWith('data:') || cat.image.startsWith('http://') || cat.image.startsWith('https://'));
      const catImage = isCustomCatImg ? cat.image : (initCat ? initCat.image : cat.image);

      const items = (cat.items || []).map((item) => {
        const initItem = initItemMap.get(item.id);
        const isCustomItemImg = item.image && (item.image.startsWith('data:') || item.image.startsWith('http://') || item.image.startsWith('https://'));
        const itemImage = isCustomItemImg ? item.image : (initItem ? initItem.image : item.image);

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

export function BillingProvider({ children }) {
  const [cart, setCart] = useState([]); // { key, name, variant, unitPrice, qty }
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orders, setOrders] = useState(loadOrders);
  const [storeSettings, setStoreSettings] = useState(loadSettings);
  const [categories, setCategories] = useState(loadCategories);
  const [pricingModes, setPricingModes] = useState(loadPricingModes);
  const [staffList, setStaffList] = useState(loadStaff);
  const [staffRoles, setStaffRoles] = useState(loadStaffRoles);
  const [staffShifts, setStaffShifts] = useState(loadStaffShifts);
  const [currentUser, setCurrentUser] = useState(loadCurrentUser);
  const [zoomLevel, setZoomLevelState] = useState(loadZoom);
  const [zoomHudVisible, setZoomHudVisible] = useState(false);
  const zoomHudTimerRef = useRef(null);

  const setZoomLevel = useCallback((nextOrUpdater, showHud = false) => {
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

  // Sync UI Zoom (Native Electron webFrame or compensated CSS zoom in browser)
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

  // Global Keyboard Shortcuts: Ctrl/Cmd + (+ / - / 0)
  useEffect(() => {
    const handleZoomKeyDown = (e) => {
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

  // Active POS Customer & Payment state (voice & UI sync)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [splitDraft, setSplitDraft] = useState({ source: null, value: '' });

  // Edit Existing Order State
  const [editingOrder, setEditingOrder] = useState(null);
  const [recentlyUpdatedInvoice, setRecentlyUpdatedInvoice] = useState(null);

  const resetPaymentDraft = useCallback(() => {
    setPaymentMode('Cash');
    setSplitDraft({ source: null, value: '' });
  }, []);

  const startEditOrder = useCallback((order) => {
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
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('orders.json', orders);
    }
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(storeSettings));
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('settings.json', storeSettings);
    }
  }, [storeSettings]);

  useEffect(() => {
    localStorage.setItem(MENU_KEY, JSON.stringify(categories));
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('menu.json', categories);
    }
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STAFF_KEY, JSON.stringify(staffList));
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('staff.json', staffList);
    }
  }, [staffList]);

  useEffect(() => {
    localStorage.setItem(STAFF_ROLES_KEY, JSON.stringify(staffRoles));
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('staff_roles.json', staffRoles);
    }
  }, [staffRoles]);

  useEffect(() => {
    localStorage.setItem(STAFF_SHIFTS_KEY, JSON.stringify(staffShifts));
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('staff_shifts.json', staffShifts);
    }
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
    if (window.electronAPI?.writeFileData) {
      window.electronAPI.writeFileData('pricing_modes.json', pricingModes);
    }
  }, [pricingModes]);

  const addStaffMember = useCallback((newStaff) => {
    const cleanUsername = String(newStaff.username || '').trim();
    const cleanPassword = String(newStaff.password || '');
    const staffObj = {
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
      createdAt: new Date().toISOString()
    };
    setStaffList((prev) => [staffObj, ...prev]);
  }, []);

  const updateStaffMember = useCallback((id, updatedFields) => {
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

  const deleteStaffMember = useCallback((id) => {
    setStaffList((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const toggleStaffStatus = useCallback((id) => {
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

  const recoverMasterAccess = useCallback(() => {
    let recovered = null;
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
        const nextMember = {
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
    const fallbackUser = recovered || {
      id: 'st-1',
      name: 'Admin Manager',
      username: DEFAULT_ADMIN_USER,
      role: 'Store Manager',
      shift: 'Morning Shift',
    };
    const nextCurrent = {
      id: fallbackUser.id,
      name: fallbackUser.name,
      username: fallbackUser.username || DEFAULT_ADMIN_USER,
      role: fallbackUser.role || 'Store Manager',
      shift: fallbackUser.shift || 'Morning Shift',
    };
    setCurrentUser(nextCurrent);
    return nextCurrent;
  }, []);

  const saveStaffRole = useCallback((roleInput) => {
    const cleanName = String(roleInput?.name || '').trim();
    if (!cleanName) return null;
    const colorKey = roleInput?.colorKey || 'indigo';
    let renamedFrom = null;
    let targetId = roleInput?.id;

    setStaffRoles((prev) => {
      const existing = prev.find((r) => r.id === targetId);
      if (existing) {
        if (existing.name !== cleanName) renamedFrom = existing.name;
        return prev.map((r) => (r.id === existing.id ? { ...r, name: cleanName, colorKey } : r));
      }
      targetId = targetId || `role-${Date.now()}`;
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
  }, []);

  const deleteStaffRole = useCallback((roleId) => {
    setStaffRoles((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== roleId);
    });
  }, []);

  const saveStaffShift = useCallback((shiftInput) => {
    const cleanName = String(shiftInput?.name || '').trim();
    if (!cleanName) return null;
    const timeRange = String(shiftInput?.timeRange || '').trim();
    let renamedFrom = null;
    let targetId = shiftInput?.id;

    setStaffShifts((prev) => {
      const existing = prev.find((sh) => sh.id === targetId);
      if (existing) {
        if (existing.name !== cleanName) renamedFrom = existing.name;
        return prev.map((sh) =>
          sh.id === existing.id ? { ...sh, name: cleanName, timeRange } : sh
        );
      }
      targetId = targetId || `shift-${Date.now()}`;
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
  }, []);

  const deleteStaffShift = useCallback((shiftId) => {
    setStaffShifts((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((sh) => sh.id !== shiftId);
    });
  }, []);

  const exportBackup = useCallback(async () => {
    const backupObj = {
      appName: 'Broasted Kozhi Billing',
      version: '1.0.2',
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
    } else {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupObj, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `BroastedKozhi_Backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      return { success: true };
    }
  }, [orders, storeSettings, categories, pricingModes, staffList, staffRoles, staffShifts]);

  const importBackup = useCallback(async () => {
    let imported = null;
    if (window.electronAPI?.importBackup) {
      imported = await window.electronAPI.importBackup();
    }
    if (imported) {
      if (Array.isArray(imported.orders)) {
        setOrders(imported.orders);
        if (
          editingOrder &&
          !imported.orders.some((o) => String(o.invoiceNo) === String(editingOrder.invoiceNo))
        ) {
          cancelEditOrder();
        }
      }
      if (imported.storeSettings) setStoreSettings((prev) => ({ ...prev, ...imported.storeSettings }));
      if (Array.isArray(imported.categories)) setCategories(imported.categories);
      if (Array.isArray(imported.pricingModes) && imported.pricingModes.length > 0) {
        setPricingModes(imported.pricingModes);
      }
      if (Array.isArray(imported.staffList) && imported.staffList.length > 0) {
        setStaffList(normalizeStaffList(imported.staffList));
      }
      if (Array.isArray(imported.staffRoles) && imported.staffRoles.length > 0) {
        setStaffRoles(imported.staffRoles);
      }
      if (Array.isArray(imported.staffShifts) && imported.staffShifts.length > 0) {
        setStaffShifts(imported.staffShifts);
      }
      return true;
    }
    return false;
  }, [editingOrder, cancelEditOrder]);

  const updateStoreSettings = useCallback((newSettings) => {
    setStoreSettings((prev) => ({ ...prev, ...newSettings }));
  }, []);

  // ── Menu CRUD operations ──
  const addMenuItem = useCallback((categoryId, newItem) => {
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id === categoryId) {
          return { ...cat, items: [newItem, ...cat.items] };
        }
        return cat;
      })
    );
  }, []);

  const updateMenuItem = useCallback((itemId, updatedData, targetCategoryId) => {
    setCategories((prev) => {
      let itemToUpdate = null;
      let sourceCatId = null;
      prev.forEach((cat) => {
        const found = cat.items.find((i) => i.id === itemId);
        if (found) {
          itemToUpdate = { ...found, ...updatedData };
          sourceCatId = cat.id;
        }
      });

      if (!itemToUpdate) return prev;

      if (sourceCatId === targetCategoryId) {
        return prev.map((cat) =>
          cat.id === targetCategoryId
            ? { ...cat, items: cat.items.map((i) => (i.id === itemId ? itemToUpdate : i)) }
            : cat
        );
      }

      return prev.map((cat) => {
        const isTarget = cat.id === targetCategoryId;
        const filteredItems = cat.items.filter((i) => i.id !== itemId);
        if (isTarget) {
          return { ...cat, items: [itemToUpdate, ...filteredItems] };
        }
        return { ...cat, items: filteredItems };
      });
    });
  }, []);

  const savePricingMode = useCallback((modePayload) => {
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

    const record = {
      id,
      name: modePayload.name.trim(),
      description: (modePayload.description || '').trim() || cleanVariants.map((v) => v.name).join(', '),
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
  }, []);

  const deletePricingMode = useCallback((modeId) => {
    setPricingModes((prev) => prev.filter((m) => m.id !== modeId));
  }, []);

  const resetPricingModes = useCallback(() => {
    setPricingModes(DEFAULT_PRICING_MODES);
  }, []);

  const deleteMenuItem = useCallback((itemId) => {
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => item.id !== itemId),
      }))
    );
  }, []);

  const toggleItemStatus = useCallback((itemId) => {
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

  const addCategory = useCallback((categoryName) => {
    if (!categoryName.trim()) return null;
    const name = categoryName.trim();
    const newId = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `cat-${Date.now()}`;

    setCategories((prev) => {
      if (prev.some((c) => c.id === newId)) return prev;
      return [...prev, { id: newId, name, items: [] }];
    });
    return newId;
  }, []);

  const updateCategory = useCallback((categoryId, newName) => {
    if (!newName.trim()) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, name: newName.trim() } : c))
    );
  }, []);

  const deleteCategory = useCallback((categoryId) => {
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
  }, []);

  const addToCart = useCallback((item, variant, price) => {
    const key = `${item.id}__${variant || 'flat'}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { key, itemId: item.id, name: item.name, variant: variant || null, unitPrice: price, qty: 1 }];
    });
  }, []);

  const updateCartItemVariant = useCallback((oldKey, newVariant) => {
    setCart((prev) => {
      const targetItem = prev.find((c) => c.key === oldKey);
      if (!targetItem || targetItem.variant === newVariant) return prev;

      const itemId = targetItem.itemId || oldKey.split('__')[0];
      const newKey = `${itemId}__${newVariant}`;

      // Find item definition in categories to update unitPrice for newVariant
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
      } else {
        return prev.map((c) =>
          c.key === oldKey
            ? { ...c, key: newKey, variant: newVariant, unitPrice: newPrice }
            : c
        );
      }
    });
  }, [categories]);

  const updateQty = useCallback((key, qty) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((c) => c.key !== key);
      return prev.map((c) => (c.key === key ? { ...c, qty } : c));
    });
  }, []);

  const removeFromCart = useCallback((key) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSplitDraft({ source: null, value: '' });
  }, []);

  const cartTotal = cart.reduce((sum, c) => sum + c.unitPrice * c.qty, 0);
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);

  const finalizeOrder = useCallback(
    ({ paymentMode, paymentSplit, customerName, customerPhone }) => {
      const now = new Date();
      const resolvedMode = paymentMode || 'Cash';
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

      if (editingTargetExists) {
        // Update existing invoice in place
        const targetInvoiceNo = editingOrder.invoiceNo;
        const resolvedEditMode = paymentMode || editingOrder.paymentMode || 'Cash';
        const editSplit =
          resolvedEditMode === SPLIT_PAYMENT_MODE && paymentSplit
            ? {
                cash: roundCurrency(paymentSplit.cash),
                upi: roundCurrency(paymentSplit.upi),
              }
            : resolvedEditMode === SPLIT_PAYMENT_MODE && editingOrder.paymentSplit
            ? editingOrder.paymentSplit
            : null;

        const updatedOrder = {
          ...editingOrder,
          date: now.toISOString(),
          paymentMode: resolvedEditMode,
          paymentSplit: editSplit,
          customerName: customerName !== undefined ? customerName : editingOrder.customerName,
          customerPhone: customerPhone !== undefined ? customerPhone : editingOrder.customerPhone,
          items: cart.map((c) => ({ ...c })),
          subtotal: cartTotal,
          total: cartTotal,
          isEdited: true,
          updatedAt: now.toISOString(),
        };

        setOrders((prev) =>
          prev.map((o) => (String(o.invoiceNo) === String(targetInvoiceNo) ? updatedOrder : o))
        );

        // Activate 3-second alert dot for Live Orders
        setRecentlyUpdatedInvoice(targetInvoiceNo);
        setTimeout(() => {
          setRecentlyUpdatedInvoice(null);
        }, 3500);

        setEditingOrder(null);
        return updatedOrder;
      }

      // Create brand new year-prefixed invoice (e.g. BK-2026-1, auto-resetting to BK-2027-1 in 2027)
      const invoiceNo = getNextInvoiceNo(orders, now);
      const order = {
        invoiceNo,
        date: now.toISOString(),
        paymentMode: resolvedMode,
        ...(normalizedSplit ? { paymentSplit: normalizedSplit } : {}),
        customerName: customerName || '',
        customerPhone: customerPhone || '',
        items: cart.map((c) => ({ ...c })),
        subtotal: cartTotal,
        total: cartTotal,
      };
      setOrders((prev) => [order, ...prev]);
      localStorage.setItem(COUNTER_KEY, String(invoiceNo));
      return order;
    },
    [cart, cartTotal, orders, editingOrder]
  );

  const deleteOrder = useCallback((invoiceNo) => {
    setOrders((prev) => {
      const remaining = prev.filter((o) => String(o.invoiceNo) !== String(invoiceNo));
      localStorage.setItem(COUNTER_KEY, String(getNextInvoiceNo(remaining, new Date())));
      return remaining;
    });
    if (editingOrder && String(editingOrder.invoiceNo) === String(invoiceNo)) {
      cancelEditOrder();
    }
  }, [editingOrder, cancelEditOrder]);

  const value = {
    cart,
    addToCart,
    updateCartItemVariant,
    updateQty,
    removeFromCart,
    clearCart,
    cartTotal,
    cartCount,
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

export function useBilling() {
  const ctx = useContext(BillingContext);
  if (!ctx) throw new Error('useBilling must be used within BillingProvider');
  return ctx;
}
