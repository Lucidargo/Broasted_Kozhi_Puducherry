import type { Dispatch, SetStateAction } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ViewId =
  | 'dashboard'
  | 'billing'
  | 'orders'
  | 'insights'
  | 'menu'
  | 'staff'
  | 'settings';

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
  total: number;
  isEdited?: boolean;
}

export interface FinalizeOrderMeta {
  paymentMode?: string;
  paymentSplit?: PaymentSplit | null;
  customerName?: string;
  customerPhone?: string;
  discount?: DiscountDraft | null;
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
  cartTotal: number;
  cartCount: number;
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
}
