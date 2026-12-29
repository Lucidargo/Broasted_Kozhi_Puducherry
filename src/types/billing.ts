import type { Dispatch, SetStateAction } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ViewId =
  | 'dashboard'
  | 'billing'
  | 'tokenization'
  | 'orders'
  | 'expenses'
  | 'insights'
  | 'menu'
  | 'staff'
  | 'settings'
  | 'new-tab';

export type ExpensesSubView =
  | 'dashboard'
  | 'billing'
  | 'history'
  | 'add-expense'
  | 'stock-overview'
  | 'expense-history';

export type ExpenseEntryType = 'stock' | 'salary' | 'person';

export interface StockExpenseCategory {
  id: string;
  name: string;
  icon: string;
  isDefault?: boolean;
}

export type StockUnit = 'Kg' | 'Ltr' | 'g' | 'ml' | 'Pcs' | 'Pack' | 'Box' | 'Bottle';

export interface StockItem {
  id: string;
  name: string;
  category: string;
  unit: StockUnit | string;
  purchasedTotal?: number;
  usedTotal?: number;
  currentStock: number;
  minStock: number;
  unitCost: number;
  image?: string;
  updatedAt: string;
}

export interface ExpenseLineItem {
  id: string;
  stockItemId?: string;
  name: string;
  category?: string;
  unit: string;
  unitPrice: number;
  qty: number;
  total: number;
  updateStock: boolean;
  image?: string;
}

export interface ExpenseRecord {
  id: string;
  purchaseDate: string;
  createdAt: string;
  entryType?: ExpenseEntryType;
  direction?: 'in' | 'out';
  supplierName: string;
  paymentMode?: string;
  notes?: string;
  category?: string;
  employeeName?: string;
  salaryType?: string;
  personName?: string;
  purpose?: string;
  items: ExpenseLineItem[];
  grandTotal: number;
  stockUpdatedCount: number;
}

export interface StockUsageLog {
  id: string;
  stockItemId: string;
  itemName: string;
  category?: string;
  unit: string;
  unitCost?: number;
  totalValue?: number;
  type: 'add' | 'use' | 'adjust';
  qty: number;
  prevStock: number;
  newStock: number;
  reason?: string;
  usageDate?: string;
  createdAt: string;
}

export type TokenFilterMode = 'all' | 'paid' | 'not-paid' | 'walk-in' | 'closed' | 'parcel';

export type TokenGuestType = 'walk-in' | 'table';

export interface OrderRound {
  roundNo: number;
  items: CartItem[];
  createdAt: string;
  paidImmediately?: boolean;
  miniPrinted?: boolean;
}

export interface TokenPaymentRecord {
  id: string;
  amount: number;
  mode: string;
  split?: PaymentSplit | null;
  time: string;
  roundNo?: number;
}

export interface AppTab {
  id: string;
  view: ViewId;
  tableSection?: TableOrderSection;
  category: string;
  tokenFilter?: TokenFilterMode;
  expensesTab?: ExpensesSubView;
}

export interface TabBillDraft {
  cart: CartItem[];
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryChargeOverride?: number | null;
  paymentMode: string;
  splitDraft: SplitDraft;
  discountDraft: DiscountDraft;
  editingOrder: Order | null;
  orderType: OrderType;
  selectedTableId: string | null;
  activeTokenNo: number | null;
  addingExtraTokenId?: string | null;
  isCartOpen: boolean;
}

export type TableOrderSection =
  | 'dine-in'
  | 'takeaway-parcel'
  | 'table-management'
  | 'active-orders';

export type ItemAvailability = 'Available' | 'Out of Stock' | string;

export interface MenuItem {
  id: string;
  name: string;
  image?: string;
  price?: number;
  prices?: Record<string, number>;
  variantIcons?: Record<string, string>;
  status?: ItemAvailability;
}

export interface MenuCategory {
  id: string;
  name: string;
  image?: string;
  items: MenuItem[];
}

export interface CartItem {
  key: string;
  itemId?: string;
  name: string;
  variant?: string | null;
  unitPrice: number;
  qty: number;
}

export type DiscountType = 'amount' | 'percent' | 'flat';

export interface DiscountDraft {
  type: DiscountType;
  value: string | number;
}

export interface DiscountSummary {
  type: 'amount' | 'percent';
  rate: number;
  amount: number;
  netTotal: number;
}

export interface PaymentSplit {
  cash: number;
  upi: number;
}

export interface SplitDraft {
  source: 'cash' | 'upi' | null;
  value: string;
}

export type OrderType = 'dine-in' | 'take-away' | 'home-delivery';

export interface DiningTable {
  id: string;
  name: string;
  seats: number;
}

export interface ParcelConfig {
  enabled: boolean;
  singleItemCharge: number;
  multiItemCharge: number;
  deliveryEnabled?: boolean;
  homeDeliveryCharge?: number;
  freeDeliveryAbove?: number;
  deliveryIncludeParcel?: boolean;
}

export type HeldTableStatus =
  | 'occupied'
  | 'ready'
  | 'bill-requested'
  | 'preparing'
  | 'eating'
  | 'waiting';

export type TokenOrderStatus = 'OPEN' | 'CLOSED';

export type ReceiptPrintMode = 'both' | 'mini-only' | 'customer-only';

export interface HeldTableBill {
  id: string;
  tableId: string;
  tableName: string;
  tokenNo: number;
  guestType?: TokenGuestType;
  status?: TokenOrderStatus;
  items: CartItem[];
  rounds?: OrderRound[];
  payments?: TokenPaymentRecord[];
  invoiceNo?: string | number;
  customerName?: string;
  customerPhone?: string;
  discount?: DiscountDraft;
  paymentMode?: string;
  tableStatus?: HeldTableStatus;
  heldAt: string;
  updatedAt: string;
}

export interface Order {
  invoiceNo: string | number;
  date: string;
  paymentMode: string;
  paymentSplit?: PaymentSplit | null;
  customerName?: string;
  customerPhone?: string;
  items: CartItem[];
  subtotal: number;
  discountAmount?: number;
  discountType?: 'amount' | 'percent' | string | null;
  discountValue?: number;
  parcelCharge?: number;
  deliveryCharge?: number;
  deliveryAddress?: string;
  orderType?: OrderType;
  guestType?: TokenGuestType;
  tableId?: string;
  tableName?: string;
  tokenNo?: number;
  status?: TokenOrderStatus;
  rounds?: OrderRound[];
  payments?: TokenPaymentRecord[];
  paidBefore?: number;
  payNow?: number;
  balanceDue?: number;
  isPaid?: boolean;
  billTitle?: string;
  printMode?: ReceiptPrintMode;
  miniBillItems?: CartItem[];
  miniBillHeaderTag?: string;
  total: number;
  isEdited?: boolean;
}

export interface TokenRoundOrderInput {
  items: CartItem[];
  guestType?: TokenGuestType;
  tableId?: string | null;
  tableName?: string | null;
  customerName?: string;
  customerPhone?: string;
  discount?: DiscountDraft;
  paymentMode?: string;
  paymentSplit?: PaymentSplit | null;
  payImmediately: boolean;
}

export interface TokenClosePaymentInput {
  paymentMode?: string;
  paymentSplit?: PaymentSplit | null;
  discount?: DiscountDraft;
  customerName?: string;
  customerPhone?: string;
  extraItems?: CartItem[];
}

export interface FinalizeOrderMeta {
  paymentMode?: string;
  paymentSplit?: PaymentSplit | null;
  customerName?: string;
  customerPhone?: string;
  discount?: DiscountDraft | null;
  orderType?: OrderType;
  tableId?: string | null;
  tableName?: string | null;
  tokenNo?: number | null;
  parcelCharge?: number;
  deliveryCharge?: number;
  deliveryAddress?: string;
}

export interface StoreSettings {
  storeName: string;
  address: string;
  phone: string;
  billTitle: string;
  currencySymbol: string;
  footerNote: string;
  selectedPrinter?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  shift: string;
  status: 'Active' | 'On Leave' | string;
  phone?: string;
  email?: string;
  username?: string;
  password?: string;
  canLogin?: boolean;
  ordersHandled?: number;
  createdAt?: string;
}

export interface StaffRoleOption {
  id: string;
  name: string;
  colorKey: string;
}

export interface StaffShiftOption {
  id: string;
  name: string;
  timeRange: string;
}

export interface VariantOption {
  name: string;
  icon: string;
  defaultPrice: number;
}

export interface PricingMode {
  id: string;
  name: string;
  description?: string;
  variants: VariantOption[];
}

export interface VariantIconOption {
  id: string;
  label: string;
  Icon: LucideIcon;
}

export interface PrinterDevice {
  name: string;
  displayName?: string;
  isDefault?: boolean;
}

export interface UpdateCheckResult {
  available: boolean;
  version?: string;
  releaseNotes?: string;
  error?: string;
}

export interface ElectronAPI {
  isElectron?: boolean;
  platform?: string;
  setZoomFactor?: (factor: number) => void;
  getZoomFactor?: () => number;
  getAppDataPath?: () => Promise<string>;
  readFileData?: <T = unknown>(filename: string) => Promise<T | null>;
  writeFileData?: (filename: string, data: unknown) => Promise<boolean>;
  exportBackup?: (dataJson: unknown) => Promise<{ success: boolean; filePath?: string; reason?: string }>;
  importBackup?: () => Promise<Record<string, unknown> | null>;
  printSilent?: (options: {
    deviceName?: string;
    html?: string;
  }) => Promise<{ success: boolean; printer?: string; failureReason?: string; error?: string }>;
  getPrinters?: () => Promise<PrinterDevice[]>;
  getAppVersion?: () => Promise<string>;
  checkForUpdates?: () => Promise<UpdateCheckResult>;
  startDownloadUpdate?: () => Promise<{ success: boolean; error?: string }>;
  restartAndInstall?: () => Promise<void>;
  onUpdateProgress?: (cb: (data: { percent: number; bytesPerSecond?: number }) => void) => () => void;
  onUpdateDownloaded?: (cb: (info: { version?: string }) => void) => () => void;
  onUpdateError?: (cb: (message: string) => void) => () => void;
}

export interface ComboOfferItem {
  itemId: string;
  name: string;
  variant?: string | null;
  qty: number;
  unitPrice: number;
}

export interface ComboOffer {
  id: string;
  name: string;
  description?: string;
  items: ComboOfferItem[];
  comboPrice: number;
  originalPrice: number;
  active: boolean;
  createdAt: string;
}

export interface BillingContextValue {
  cart: CartItem[];
  addToCart: (item: MenuItem, variant: string | null, price: number) => void;
  updateCartItemVariant: (oldKey: string, newVariant: string) => void;
  updateQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  cartSubtotal: number;
  parcelCharge: number;
  deliveryCharge: number;
  deliveryAddress: string;
  setDeliveryAddress: Dispatch<SetStateAction<string>>;
  deliveryChargeOverride: number | null;
  setDeliveryChargeOverride: Dispatch<SetStateAction<number | null>>;
  cartTotal: number;
  cartCount: number;
  orderType: OrderType;
  setOrderType: Dispatch<SetStateAction<OrderType>>;
  pendingModeSwitch: OrderType | null;
  requestOrderTypeSwitch: (nextMode: OrderType) => void;
  resolveModeSwitch: (decision: 'hold-and-new' | 'clear-and-new' | 'keep-items' | 'cancel') => void;
  tables: DiningTable[];
  selectedTableId: string | null;
  setSelectedTableId: Dispatch<SetStateAction<string | null>>;
  activeTokenNo: number | null;
  heldBills: HeldTableBill[];
  isTableModalOpen: boolean;
  setIsTableModalOpen: Dispatch<SetStateAction<boolean>>;
  tableModalTab: 'tables' | 'held' | 'manage';
  setTableModalTab: Dispatch<SetStateAction<'tables' | 'held' | 'manage'>>;
  parcelConfig: ParcelConfig;
  updateParcelConfig: (patch: Partial<ParcelConfig>) => void;
  addTable: (name: string, seats?: number) => DiningTable | null;
  updateTable: (id: string, patch: Partial<DiningTable>) => void;
  deleteTable: (id: string) => void;
  holdCurrentBill: (tableId?: string) => HeldTableBill | null;
  resumeHeldBill: (heldId: string, openCart?: boolean) => void;
  updateHeldBill: (heldId: string, patch: Partial<HeldTableBill>) => void;
  switchHeldTable: (heldId: string, newTableId: string) => boolean;
  convertHeldToTakeAway: (heldId?: string) => void;
  moveTakeAwayToDineIn: () => void;
  assignDineInCustomerAndTable: (phone: string, name: string, tableId: string | null) => void;
  dineInGateTrigger: number;
  settleHeldBill: (heldId: string, meta?: FinalizeOrderMeta) => Order | null;
  deleteHeldBill: (heldId: string) => void;
  createDineInToken: (input: TokenRoundOrderInput) => { token: HeldTableBill; order: Order } | null;
  addRoundToDineInToken: (
    heldId: string,
    items: CartItem[],
    options: {
      payImmediately: boolean;
      paymentMode?: string;
      paymentSplit?: PaymentSplit | null;
      discount?: DiscountDraft;
    }
  ) => { token: HeldTableBill; order: Order } | null;
  settleBalanceOnOpenToken: (
    heldId: string,
    options?: {
      paymentMode?: string;
      paymentSplit?: PaymentSplit | null;
      discount?: DiscountDraft;
    }
  ) => { token: HeldTableBill; order: Order } | null;
  collectPayAndCloseDineInToken: (
    heldId: string,
    input?: TokenClosePaymentInput
  ) => Order | null;
  closeSettledDineInToken: (heldId: string, printFinalBill?: boolean) => Order | null;
  addingExtraToken: HeldTableBill | null;
  startAddingExtraToToken: (heldId: string) => void;
  startNewPosDineInToken: () => void;
  startNewPosTakeAwayOrder: () => void;
  startNewPosHomeDeliveryOrder: () => void;
  cancelAddingExtraToToken: () => void;
  holdPosDineInOrder: (printMiniBill?: boolean) => Order | null;
  payPosExtraItems: (meta: FinalizeOrderMeta) => Order | null;
  discardPosDraft: () => void;
  discountDraft: DiscountDraft;
  setDiscountDraft: Dispatch<SetStateAction<DiscountDraft>>;
  discountSummary: DiscountSummary;
  isCartOpen: boolean;
  setIsCartOpen: Dispatch<SetStateAction<boolean>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  customerPhone: string;
  setCustomerPhone: Dispatch<SetStateAction<string>>;
  paymentMode: string;
  setPaymentMode: Dispatch<SetStateAction<string>>;
  splitDraft: SplitDraft;
  setSplitDraft: Dispatch<SetStateAction<SplitDraft>>;
  resetPaymentDraft: () => void;
  editingOrder: Order | null;
  startEditOrder: (order: Order) => void;
  cancelEditOrder: () => void;
  recentlyUpdatedInvoice: string | number | null;
  orders: Order[];
  finalizeOrder: (meta: FinalizeOrderMeta) => Order;
  deleteOrder: (invoiceNo: string | number) => void;
  storeSettings: StoreSettings;
  updateStoreSettings: (newSettings: Partial<StoreSettings>) => void;
  categories: MenuCategory[];
  addMenuItem: (categoryId: string, newItem: MenuItem) => void;
  updateMenuItem: (itemId: string, updatedData: Partial<MenuItem>, targetCategoryId: string) => void;
  deleteMenuItem: (itemId: string) => void;
  toggleItemStatus: (itemId: string) => void;
  addCategory: (categoryName: string) => string | null;
  updateCategory: (categoryId: string, newName: string) => void;
  deleteCategory: (categoryId: string) => void;
  pricingModes: PricingMode[];
  savePricingMode: (modePayload: Partial<PricingMode> & { name: string }) => PricingMode | null;
  deletePricingMode: (modeId: string) => void;
  resetPricingModes: () => void;
  comboOffers: ComboOffer[];
  addComboOffer: (offer: Omit<ComboOffer, 'id' | 'createdAt'>) => ComboOffer;
  updateComboOffer: (id: string, patch: Partial<ComboOffer>) => void;
  deleteComboOffer: (id: string) => void;
  toggleComboOfferActive: (id: string) => void;
  addComboToCart: (offer: ComboOffer) => void;
  exportBackup: () => Promise<{ success: boolean; filePath?: string; reason?: string }>;
  importBackup: () => Promise<boolean>;
  staffList: StaffMember[];
  staffRoles: StaffRoleOption[];
  staffShifts: StaffShiftOption[];
  currentUser: StaffMember | null;
  setCurrentUser: Dispatch<SetStateAction<StaffMember | null>>;
  addStaffMember: (newStaff: Partial<StaffMember> & { name: string }) => void;
  updateStaffMember: (id: string, updatedFields: Partial<StaffMember>) => void;
  deleteStaffMember: (id: string) => void;
  toggleStaffStatus: (id: string) => void;
  recoverMasterAccess: () => StaffMember;
  saveStaffRole: (payload: Partial<StaffRoleOption> & { name: string }) => StaffRoleOption | null;
  deleteStaffRole: (roleId: string) => void;
  saveStaffShift: (payload: Partial<StaffShiftOption> & { name: string }) => StaffShiftOption | null;
  deleteStaffShift: (shiftId: string) => void;
  zoomLevel: number;
  zoomIn: (showToast?: boolean) => void;
  zoomOut: (showToast?: boolean) => void;
  resetZoom: (showToast?: boolean) => void;
  setZoomLevel: (nextZoom: number, showToast?: boolean) => void;
  zoomHudVisible: boolean;
  tabCartCounts: Record<string, number>;
  activeBillingTabId: string;
  switchBillingTab: (nextTabId: string) => void;
  removeBillingTabDraft: (tabId: string) => void;
  stockItems: StockItem[];
  expenses: ExpenseRecord[];
  stockUsageLogs: StockUsageLog[];
  expenseCategories: StockExpenseCategory[];
  saveExpenseCategory: (payload: { id?: string; name: string; icon: string }) => StockExpenseCategory | null;
  deleteExpenseCategory: (categoryId: string) => void;
  resetExpenseCategories: () => void;
  addExpenseRecord: (input: {
    purchaseDate: string;
    supplierName: string;
    paymentMode?: string;
    notes?: string;
    entryType?: ExpenseEntryType;
    direction?: 'in' | 'out';
    category?: string;
    employeeName?: string;
    salaryType?: string;
    personName?: string;
    purpose?: string;
    items: Array<{
      stockItemId?: string;
      name: string;
      category?: string;
      unit: string;
      unitPrice: number;
      qty: number;
      total: number;
      updateStock: boolean;
      image?: string;
    }>;
  }) => ExpenseRecord;
  updateExpenseRecord: (
    expenseId: string,
    patch: {
      purchaseDate?: string;
      paymentMode?: string;
      notes?: string;
      category?: string;
      qty?: number;
      unitPrice?: number;
      total?: number;
      itemName?: string;
    }
  ) => void;
  deleteExpenseRecord: (expenseId: string) => void;
  deductStockItem: (
    stockItemId: string,
    qtyUsed: number,
    reason?: string,
    usageDate?: string
  ) => boolean;
  restockStockItem: (
    stockItemId: string,
    qtyAdded: number,
    options?: {
      unitPrice?: number;
      supplierName?: string;
      recordExpense?: boolean;
      purchaseDate?: string;
    }
  ) => boolean;
  upsertStockItem: (
    input: Partial<StockItem> & { name: string; unit: string; category: string }
  ) => StockItem;
  deleteStockItem: (stockItemId: string) => void;
  clearAllStockData: () => void;
}
