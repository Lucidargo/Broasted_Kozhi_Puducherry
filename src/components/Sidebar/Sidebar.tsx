import { useState, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  Store,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Users,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Flame,
  Drumstick,
  Bird,
  Sandwich,
  ScrollText,
  Zap,
  CupSoda,
  Wine,
  Pizza,
  Salad,
  Cookie,
  LogOut,
  X,
  Clock,
  Plus,
  Ticket,
  Package,
  CheckCircle2,
  Wallet,
  ReceiptText,
  BarChart3,
  History,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import logo2 from '../../assets/Logo/Logo_2.png';
import chickenMascot from '../../../chicken bird image.png';
import ExpressiveShapeBadge from './ExpressiveShapeBadge';
import { getDailyExpressiveShape } from '../../utils/expressiveShape';
import {
  getHeldBillPaidAmount,
  getHeldBillSentItems,
} from '../../utils/tokenOrderUtils';
import { calculateDiscount, roundCurrency } from '../../utils/paymentUtils';
import type { ExpensesSubView, TokenFilterMode, ViewId } from '../../types/billing';

const CATEGORY_ICONS: Record<string, ReactNode> = {
  'bk-starters': <Flame size={14} className="shrink-0" />,
  'fried-chicken': <Drumstick size={14} className="shrink-0" />,
  'special-fried-bird': <Bird size={14} className="shrink-0" />,
  burgers: <Sandwich size={14} className="shrink-0" />,
  wraps: <ScrollText size={14} className="shrink-0" />,
  'loaded-fries': <Zap size={14} className="shrink-0" />,
  'french-fries': <Flame size={14} className="shrink-0" />,
  momos: <UtensilsCrossed size={14} className="shrink-0" />,
  'special-baos': <Cookie size={14} className="shrink-0" />,
  sandwich: <Sandwich size={14} className="shrink-0" />,
  pizza: <Pizza size={14} className="shrink-0" />,
  salads: <Salad size={14} className="shrink-0" />,
  'boba-drink': <CupSoda size={14} className="shrink-0" />,
  milkshakes: <CupSoda size={14} className="shrink-0" />,
  mocktails: <Wine size={14} className="shrink-0" />,
};

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  activeView: ViewId;
  setActiveView: (view: ViewId) => void;
  activeCategory: string;
  setActiveCategory: (catId: string) => void;
  activeTokenFilter?: TokenFilterMode;
  setActiveTokenFilter?: (filter: TokenFilterMode) => void;
  activeExpensesTab?: ExpensesSubView;
  setActiveExpensesTab?: (sub: ExpensesSubView) => void;
  onOpenInNewTab?: (view: ViewId) => void;
  onLogout?: () => void;
}

interface NavItem {
  id: ViewId;
  label: string;
  icon: LucideIcon;
  hasSub?: boolean;
}

export default function Sidebar({
  collapsed,
  onToggle,
  activeView,
  setActiveView,
  activeCategory,
  setActiveCategory,
  activeTokenFilter = 'all',
  setActiveTokenFilter,
  activeExpensesTab = 'add-expense',
  setActiveExpensesTab,
  onOpenInNewTab,
  onLogout,
}: SidebarProps) {
  const { categories, currentUser, heldBills, parcelConfig, stockItems, expenses } = useBilling();
  const [categoriesExpanded, setCategoriesExpanded] = useState(true);
  const [tokenDropdownExpanded, setTokenDropdownExpanded] = useState(true);
  const [expensesDropdownExpanded, setExpensesDropdownExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [showConfirmLogout, setShowConfirmLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [dayTick, setDayTick] = useState(() => Date.now());
  const navItemRefs = useRef<Partial<Record<ViewId, HTMLDivElement | null>>>({});
  const subCatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setDayTick(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const dailyShape = getDailyExpressiveShape(new Date(dayTick));

  useEffect(() => {
    if (activeView !== 'billing' || !categoriesExpanded || collapsed || !activeCategory) return;
    const container = subCatScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLElement>(`[data-sidebar-cat="${activeCategory}"]`);
    if (!activeBtn) return;

    const targetTop =
      activeBtn.offsetTop + activeBtn.offsetHeight / 2 - container.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [activeCategory, activeView, categoriesExpanded, collapsed]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleConfirmLogout = () => {
    setShowConfirmLogout(false);
    setIsLoggingOut(true);
    setTimeout(() => {
      setIsLoggingOut(false);
      onLogout?.();
    }, 750);
  };

  const NAV_ITEMS: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard (Analytics)', icon: TrendingUp },
    { id: 'billing', label: 'Billing & POS', icon: Store, hasSub: true },
    { id: 'tokenization', label: 'Tokenization', icon: Ticket, hasSub: true },
    { id: 'orders', label: 'Live Orders', icon: ShoppingBag },
    { id: 'expenses', label: 'Expenses Management', icon: Wallet, hasSub: true },
    { id: 'insights', label: 'Insights', icon: Sparkles },
    { id: 'menu', label: 'Menu & Inventory', icon: UtensilsCrossed },
    { id: 'staff', label: 'Staff Management', icon: Users },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
  ];

  const lowStockCount = stockItems.filter(
    (it) => it.currentStock <= it.minStock
  ).length;

  const normalizedExpensesTab: ExpensesSubView =
    activeExpensesTab === 'add-expense'
      ? 'billing'
      : activeExpensesTab === 'stock-overview'
        ? 'billing'
        : activeExpensesTab === 'expense-history'
          ? 'history'
          : activeExpensesTab || 'dashboard';

  const EXPENSES_SUB_ITEMS: {
    id: ExpensesSubView;
    label: string;
    icon: LucideIcon;
    badge?: string;
    badgeHighlight?: boolean;
  }[] = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: BarChart3,
      },
      {
        id: 'billing',
        label: 'Billing',
        icon: ReceiptText,
        badge: lowStockCount > 0 ? `${lowStockCount} Low` : undefined,
        badgeHighlight: lowStockCount > 0,
      },
      {
        id: 'history',
        label: 'History',
        icon: History,
        badge: expenses.length > 0 ? `${expenses.length}` : undefined,
      },
    ];

  const paidTokenCount = heldBills.filter((h) => getHeldBillPaidAmount(h) > 0).length;
  const notPaidTokenCount = heldBills.filter((h) => {
    const sent = getHeldBillSentItems(h);
    const sub = roundCurrency(sent.reduce((s, it) => s + it.unitPrice * it.qty, 0));
    const net = calculateDiscount(sub, h.discount).netTotal;
    const paid = getHeldBillPaidAmount(h);
    return paid <= 0 || net - paid > 0.01;
  }).length;

  const TOKEN_SUB_ITEMS: {
    id: TokenFilterMode;
    label: string;
    icon: LucideIcon;
    badge?: string;
    badgeHighlight?: boolean;
  }[] = [
      {
        id: 'all',
        label: 'Dine In',
        icon: UtensilsCrossed,
        badge: heldBills.length > 0 ? `${heldBills.length} open` : '0',
        badgeHighlight: heldBills.length > 0,
      },
      {
        id: 'paid',
        label: 'Paid / Part Paid',
        icon: CheckCircle2,
        badge: paidTokenCount > 0 ? `${paidTokenCount}` : undefined,
        badgeHighlight: paidTokenCount > 0,
      },
      {
        id: 'not-paid',
        label: 'Due / Unpaid',
        icon: Clock,
        badge: notPaidTokenCount > 0 ? `${notPaidTokenCount}` : undefined,
        badgeHighlight: notPaidTokenCount > 0,
      },
      {
        id: 'parcel',
        label: 'Takeaway Parcel',
        icon: Package,
        badge: parcelConfig.enabled
          ? `₹${parcelConfig.singleItemCharge}/${parcelConfig.multiItemCharge}`
          : 'Off',
      },
    ];

  const handleNavClick = (id: ViewId) => {
    if (id === 'tokenization' && activeView === 'tokenization') {
      setTokenDropdownExpanded((v) => !v);
    } else if (id === 'expenses' && activeView === 'expenses') {
      setExpensesDropdownExpanded((v) => !v);
    } else {
      setActiveView(id);
      if (id === 'billing') {
        setCategoriesExpanded(true);
      }
      setTokenDropdownExpanded(id === 'tokenization');
      setExpensesDropdownExpanded(id === 'expenses');
    }
    const itemEl = navItemRefs.current[id];
    if (itemEl) {
      itemEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (id !== 'tokenization' && id !== 'expenses' && (isMobile || window.innerWidth < 768)) {
      onToggle?.();
    }
  };

  const handleExpensesSubClick = (sub: ExpensesSubView) => {
    setActiveExpensesTab?.(sub);
    setActiveView('expenses');
    setExpensesDropdownExpanded(true);
    if (isMobile || window.innerWidth < 768) {
      onToggle?.();
    }
  };

  const handleTokenFilterClick = (filter: TokenFilterMode) => {
    setActiveTokenFilter?.(filter);
    setActiveView('tokenization');
    setTokenDropdownExpanded(true);
    if (isMobile || window.innerWidth < 768) {
      onToggle?.();
    }
  };

  const handleCategoryClick = (catId: string) => {
    setActiveCategory(catId);
    if (isMobile || window.innerWidth < 768) {
      onToggle?.();
    }
  };

  const liveCategories = categories && categories.length > 0 ? categories : [];
  const showTextLabels = isMobile ? !collapsed : !collapsed;
  const sidebarSpring = { type: 'spring' as const, stiffness: 310, damping: 32, mass: 0.85 };

  return (
    <>
      <AnimatePresence>
        {isMobile && !collapsed && (
          <motion.div
            key="mobile-sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onToggle}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-40 cursor-pointer"
            title="Click to close sidebar"
          />
        )}
      </AnimatePresence>

      <div className={isMobile ? '' : 'h-screen py-1 pl-1 pr-0 shrink-0'}>
        <motion.aside
          initial={false}
          animate={
            isMobile
              ? { x: collapsed ? '-110%' : 0 }
              : { width: collapsed ? 74 : 278 }
          }
          transition={sidebarSpring}
          className={`sidebar-shell relative bg-white text-[#2A1B1B] flex flex-col select-none border border-rose-200/90 shadow-[0_10px_28px_rgba(220,9,20,0.09)] z-50 overflow-hidden ${isMobile
              ? `fixed inset-y-2 left-2 w-[274px] rounded-[4px] shadow-2xl ${collapsed ? 'pointer-events-none' : ''}`
              : 'relative h-full rounded-[4px]'
            }`}
        >
          {/* Decorative top & bottom crimson gradient waves + chicken mascot light shadows */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 155"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute top-0 left-0 w-full h-36 z-0"
          >
            <defs>
              <linearGradient id="bkSidebarTopGradMain" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B80612" />
                <stop offset="55%" stopColor="#E41522" />
                <stop offset="100%" stopColor="#FF5B66" stopOpacity="0.2" />
              </linearGradient>
              <linearGradient id="bkSidebarBottomGradMain" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#B80612" />
                <stop offset="60%" stopColor="#E41522" />
                <stop offset="100%" stopColor="#FF4B57" />
              </linearGradient>
            </defs>
            <path
              d="M0,0 L165,0 C130,42 74,78 0,118 Z"
              fill="#FECDD3"
              fillOpacity="0.45"
            />
            <path
              d="M0,0 L132,0 C98,46 54,74 0,104 Z"
              fill="url(#bkSidebarTopGradMain)"
            />
          </svg>

          <AnimatePresence initial={false}>
            {showTextLabels && (
              <motion.img
                key="sidebar-mascot-left-watermark"
                src={chickenMascot}
                alt=""
                aria-hidden="true"
                initial={{ opacity: 0, x: -18, scale: 0.94 }}
                animate={{ opacity: 0.17, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -18, scale: 0.94 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none select-none absolute bottom-[78px] -left-3 w-52 h-52 object-contain -rotate-2 z-0"
              />
            )}
          </AnimatePresence>

          <svg
            aria-hidden="true"
            viewBox="0 0 260 130"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute bottom-0 left-0 w-full h-32 z-0"
          >
            <path
              d="M0,45 C75,98 165,92 260,28 L260,130 L0,130 Z"
              fill="#FECDD3"
              fillOpacity="0.55"
            />
            <path
              d="M0,74 C78,116 172,102 260,52 L260,130 L0,130 Z"
              fill="url(#bkSidebarBottomGradMain)"
              fillOpacity="0.92"
            />
          </svg>

          <motion.div
            layout
            transition={sidebarSpring}
            className="relative z-10 border-b border-rose-100/80 shrink-0 px-3 py-3 flex items-center justify-between overflow-hidden"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {!collapsed ? (
                <motion.div
                  key="sidebar-header-expanded"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-start justify-between w-full gap-2"
                >
                  <div className="flex flex-col items-start gap-1.5 pl-1">
                    <div className="w-13 h-13 rounded-full bg-gradient-to-br from-[#FF3B47] via-[#E41522] to-[#B00610] p-1 shadow-[0_8px_18px_rgba(220,9,20,0.32)] ring-2 ring-white flex items-center justify-center overflow-hidden">
                      <img
                        src={logo2}
                        alt="BK Logo"
                        className="w-full h-full object-contain rounded-full"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-black text-[#1B1717] tracking-tight text-sm leading-tight whitespace-nowrap">
                        Broasted Kozhi
                      </span>
                      <span className="text-[9.5px] text-[#DC0914] font-extrabold tracking-widest uppercase whitespace-nowrap">
                        POS &amp; ADMIN
                      </span>
                      <span className="w-7 h-[2px] rounded-full bg-gradient-to-r from-[#E41522] to-transparent mt-1" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggle}
                    className="hidden md:flex w-7 h-7 rounded-full bg-gradient-to-br from-[#FF3B47] to-[#C80815] hover:brightness-110 text-white shadow-[0_4px_12px_rgba(220,9,20,0.32)] ring-2 ring-white/90 items-center justify-center transition-all duration-200 active:scale-90 shrink-0 cursor-pointer"
                    title="Minimize Sidebar"
                  >
                    <ChevronsLeft size={15} strokeWidth={2.8} />
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="sidebar-header-collapsed"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full py-0.5 flex items-center justify-center"
                >
                  <button
                    type="button"
                    onClick={onToggle}
                    className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FF3B47] to-[#B00610] p-1 flex items-center justify-center relative group shadow-[0_6px_14px_rgba(220,9,20,0.28)] ring-2 ring-white transition-all duration-300 cursor-pointer"
                    title="Expand Sidebar"
                  >
                    <img
                      src={logo2}
                      alt="BK Logo"
                      className="w-full h-full object-contain rounded-full transition-all duration-300 group-hover:scale-0 group-hover:opacity-0"
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300">
                      <ChevronsRight size={19} className="stroke-[2.8] text-white ml-0.5" />
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <div
            className="sidebar-scroll-area relative z-10 flex-1 overflow-y-auto py-2.5 space-y-1 min-h-0 pr-0.5"
          >
            {NAV_ITEMS.map((item) => {
              const IconComponent = item.icon;
              const isActive = activeView === item.id;
              const showSub = showTextLabels && item.id === 'billing' && isActive && categoriesExpanded;
              const showTokenSub =
                showTextLabels && item.id === 'tokenization' && isActive && tokenDropdownExpanded;
              const showExpensesSub =
                showTextLabels && item.id === 'expenses' && isActive && expensesDropdownExpanded;

              return (
                <div key={item.id} className="relative px-2">
                  <div
                    ref={(el) => {
                      navItemRefs.current[item.id] = el;
                    }}
                    className={`group relative w-full flex items-center rounded-xl transition-all duration-200 overflow-hidden ${isActive
                        ? 'text-[#DC0914] font-extrabold'
                        : 'text-[#3B2628] hover:text-[#DC0914] hover:bg-rose-50/75 font-semibold'
                      }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebarMainActivePill"
                        transition={{ type: 'spring', stiffness: 360, damping: 30, mass: 0.85 }}
                        className="absolute inset-0 bg-gradient-to-r from-[#FFE6E9]/90 via-[#FFF2F3]/85 to-transparent rounded-xl z-0"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[4px] rounded-full bg-[#E11D2E] shadow-[0_2px_6px_rgba(225,29,46,0.22)]"
                        />
                      </motion.span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        if ((e.ctrlKey || e.metaKey) && onOpenInNewTab) {
                          onOpenInNewTab(item.id);
                          return;
                        }
                        handleNavClick(item.id);
                      }}
                      onAuxClick={(e) => {
                        if (e.button === 1 && onOpenInNewTab) {
                          e.preventDefault();
                          onOpenInNewTab(item.id);
                        }
                      }}
                      title={item.label}
                      className={`relative z-10 flex-1 min-w-0 flex items-center py-2 text-[14px] text-left cursor-pointer transition-[padding] duration-300 ${!showTextLabels ? 'px-[14px]' : 'px-2.5'
                        }`}
                    >
                      <ExpressiveShapeBadge
                        shape={dailyShape}
                        active={isActive}
                        rotateWhenActive
                        size="md"
                      >
                        <IconComponent size={15} strokeWidth={2.3} />
                      </ExpressiveShapeBadge>

                      <AnimatePresence initial={false}>
                        {showTextLabels && (
                          <motion.span
                            key={`nav-label-${item.id}`}
                            initial={{ opacity: 0, width: 0, x: -6 }}
                            animate={{ opacity: 1, width: 'auto', x: 0 }}
                            exit={{ opacity: 0, width: 0, x: -6 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            className="ml-2.5 truncate flex-1 text-left whitespace-nowrap overflow-hidden"
                          >
                            {item.label}
                          </motion.span>
                        )}
                      </AnimatePresence>

                      {!showTextLabels && item.id === 'tokenization' && heldBills.length > 0 && (
                        <span className="absolute top-1.5 right-2.5 w-2 h-2 rounded-full bg-[#DC0914] animate-pulse" />
                      )}

                      <AnimatePresence initial={false}>
                        {showTextLabels && item.id === 'tokenization' && heldBills.length > 0 && !tokenDropdownExpanded && (
                          <motion.span
                            key="token-badge-count"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            transition={{ duration: 0.18 }}
                            className="ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-[#DC0914] border border-rose-200 shrink-0"
                          >
                            {heldBills.length}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>

                    {showTextLabels && onOpenInNewTab && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenInNewTab(item.id);
                        }}
                        title={`Open ${item.label} in new tab`}
                        aria-label={`Open ${item.label} in new tab`}
                        className={`relative z-10 hidden group-hover:inline-flex p-1 rounded-lg text-rose-400 hover:text-[#DC0914] hover:bg-rose-100 transition-all shrink-0 cursor-pointer ${!(item.hasSub && isActive) ? 'mr-1.5' : 'mr-0.5'
                          }`}
                      >
                        <Plus size={13} strokeWidth={2.6} />
                      </button>
                    )}

                    {showTextLabels && item.hasSub && isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (item.id === 'billing') {
                            setCategoriesExpanded((v) => !v);
                          } else if (item.id === 'tokenization') {
                            setTokenDropdownExpanded((v) => !v);
                          } else if (item.id === 'expenses') {
                            setExpensesDropdownExpanded((v) => !v);
                          }
                        }}
                        className="relative z-10 mr-1.5 shrink-0 cursor-pointer"
                        title={
                          item.id === 'billing'
                            ? categoriesExpanded
                              ? 'Collapse Categories'
                              : 'Expand Categories'
                            : item.id === 'expenses'
                              ? expensesDropdownExpanded
                                ? 'Collapse Expenses'
                                : 'Expand Expenses'
                              : tokenDropdownExpanded
                                ? 'Collapse Dine-In Tokens'
                                : 'Expand Dine-In Tokens'
                        }
                      >
                        <ExpressiveShapeBadge
                          shape={dailyShape}
                          active={false}
                          rotateWhenActive={false}
                          size="sm"
                        >
                          <motion.span
                            animate={{
                              rotate:
                                (item.id === 'billing'
                                  ? categoriesExpanded
                                  : item.id === 'expenses'
                                    ? expensesDropdownExpanded
                                    : tokenDropdownExpanded)
                                  ? 0
                                  : -90,
                            }}
                            transition={{ duration: 0.2 }}
                            className="inline-flex"
                          >
                            <ChevronDown size={13} strokeWidth={2.6} />
                          </motion.span>
                        </ExpressiveShapeBadge>
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {showTokenSub && (
                      <motion.div
                        key="tokenization-submenu"
                        initial={{ height: 0, opacity: 0, y: -3 }}
                        animate={{ height: 'auto', opacity: 1, y: 0 }}
                        exit={{ height: 0, opacity: 0, y: -3 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden mt-1 rounded-xl bg-[#FFF8F9] border border-rose-200/75 p-1.5 shadow-[0_4px_14px_rgba(220,9,20,0.06)]"
                      >
                        {/* Compact Subheading in Crisp White Pill Box */}
                        <div className="flex items-center justify-between px-1.5 pb-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-rose-200/75 shadow-2xs text-[9px] font-black uppercase tracking-[0.12em] text-[#DC0914]">
                            Dine-In Tokens
                          </span>
                        </div>

                        {/* Static Left Rail + Animated Red Curved Elbow Only on Selected Item */}
                        <div className="relative pl-5 space-y-0.5 pb-1">
                          {TOKEN_SUB_ITEMS.map((sub, idx) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'tokenization' && activeTokenFilter === sub.id;
                            const hasLineBelow = idx < TOKEN_SUB_ITEMS.length - 1;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleTokenFilterClick(sub.id)}
                                className={`group/sub relative w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] transition-all duration-200 cursor-pointer ${subActive
                                    ? 'bg-[#FFF2F3] border border-rose-200 text-[#DC0914] font-extrabold shadow-2xs'
                                    : 'border border-transparent text-[#4A3033] font-semibold hover:text-[#DC0914] hover:bg-rose-50/70'
                                  }`}
                              >
                                {/* Static Rail + Animated Curved Elbow Only When Selected */}
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 18 28"
                                  className="pointer-events-none absolute -left-[15px] -top-[3px] w-[16px] h-[34px] overflow-visible"
                                >
                                  {hasLineBelow && (
                                    <line
                                      x1="2"
                                      y1="0"
                                      x2="2"
                                      y2="28"
                                      stroke="#E2D2D5"
                                      strokeWidth="1.15"
                                      strokeDasharray="3 2.5"
                                    />
                                  )}
                                  <motion.path
                                    d="M 2,0 Q 2,14 14,14"
                                    fill="none"
                                    stroke={subActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={subActive ? '1.65' : '1.2'}
                                    strokeDasharray={subActive ? '3 2' : undefined}
                                    animate={
                                      subActive
                                        ? { strokeDashoffset: [0, -10] }
                                        : undefined
                                    }
                                    transition={
                                      subActive
                                        ? { duration: 0.65, repeat: Infinity, ease: 'linear' }
                                        : undefined
                                    }
                                  />
                                  <motion.path
                                    d="M 10,10.5 L 14.5,14 L 10,17.5"
                                    fill="none"
                                    stroke={subActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={subActive ? '1.75' : '1.2'}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    animate={subActive ? { x: [0, 1.5, 0] } : undefined}
                                    transition={
                                      subActive
                                        ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' }
                                        : undefined
                                    }
                                  />
                                </svg>

                                <ExpressiveShapeBadge
                                  shape={dailyShape}
                                  active={subActive}
                                  rotateWhenActive
                                  ringPulse={subActive}
                                  size="xs"
                                >
                                  <SubIcon size={11.5} strokeWidth={2.4} />
                                </ExpressiveShapeBadge>

                                <span className="truncate flex-1 text-left">
                                  {sub.label}
                                </span>
                                {sub.badge && (
                                  <span
                                    className={`text-[9px] font-black px-1.5 py-0.2 rounded-full shrink-0 ${subActive
                                        ? 'bg-[#DC0914] text-white'
                                        : sub.badgeHighlight
                                          ? 'bg-amber-400 text-[#5C3100]'
                                          : 'text-gray-400 font-bold'
                                      }`}
                                  >
                                    {sub.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {showExpensesSub && (
                      <motion.div
                        key="expenses-submenu"
                        initial={{ height: 0, opacity: 0, y: -3 }}
                        animate={{ height: 'auto', opacity: 1, y: 0 }}
                        exit={{ height: 0, opacity: 0, y: -3 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden mt-1 rounded-xl bg-[#FFF8F9] border border-rose-200/75 p-1.5 shadow-[0_4px_14px_rgba(220,9,20,0.06)]"
                      >
                        <div className="flex items-center justify-between px-1.5 pb-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-rose-200/75 shadow-2xs text-[9px] font-black uppercase tracking-[0.12em] text-[#DC0914]">
                            Expenses Hub
                          </span>
                        </div>

                        <div className="relative pl-5 space-y-0.5 pb-1">
                          {EXPENSES_SUB_ITEMS.map((sub, idx) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'expenses' && normalizedExpensesTab === sub.id;
                            const hasLineBelow = idx < EXPENSES_SUB_ITEMS.length - 1;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleExpensesSubClick(sub.id)}
                                className={`group/sub relative w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] transition-all duration-200 cursor-pointer ${subActive
                                    ? 'bg-[#FFF2F3] border border-rose-200 text-[#DC0914] font-extrabold shadow-2xs'
                                    : 'border border-transparent text-[#4A3033] font-semibold hover:text-[#DC0914] hover:bg-rose-50/70'
                                  }`}
                              >
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 18 28"
                                  className="pointer-events-none absolute -left-[15px] -top-[3px] w-[16px] h-[34px] overflow-visible"
                                >
                                  {hasLineBelow && (
                                    <line
                                      x1="2"
                                      y1="0"
                                      x2="2"
                                      y2="28"
                                      stroke="#E2D2D5"
                                      strokeWidth="1.15"
                                      strokeDasharray="3 2.5"
                                    />
                                  )}
                                  <motion.path
                                    d="M 2,0 Q 2,14 14,14"
                                    fill="none"
                                    stroke={subActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={subActive ? '1.65' : '1.2'}
                                    strokeDasharray={subActive ? '3 2' : undefined}
                                    animate={
                                      subActive
                                        ? { strokeDashoffset: [0, -10] }
                                        : undefined
                                    }
                                    transition={
                                      subActive
                                        ? { duration: 0.65, repeat: Infinity, ease: 'linear' }
                                        : undefined
                                    }
                                  />
                                  <motion.path
                                    d="M 10,10.5 L 14.5,14 L 10,17.5"
                                    fill="none"
                                    stroke={subActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={subActive ? '1.75' : '1.2'}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    animate={subActive ? { x: [0, 1.5, 0] } : undefined}
                                    transition={
                                      subActive
                                        ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' }
                                        : undefined
                                    }
                                  />
                                </svg>

                                <ExpressiveShapeBadge
                                  shape={dailyShape}
                                  active={subActive}
                                  rotateWhenActive
                                  ringPulse={subActive}
                                  size="xs"
                                >
                                  <SubIcon size={11.5} strokeWidth={2.4} />
                                </ExpressiveShapeBadge>

                                <span className="truncate flex-1 text-left">
                                  {sub.label}
                                </span>
                                {sub.badge && (
                                  <span
                                    className={`text-[9px] font-black px-1.5 py-0.2 rounded-full shrink-0 ${subActive
                                        ? 'bg-[#DC0914] text-white'
                                        : sub.badgeHighlight
                                          ? 'bg-amber-400 text-[#5C3100]'
                                          : 'text-gray-400 font-bold'
                                      }`}
                                  >
                                    {sub.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {showSub && liveCategories.length > 0 && (
                      <motion.div
                        key="billing-categories-submenu"
                        initial={{ height: 0, opacity: 0, y: -3 }}
                        animate={{ height: 'auto', opacity: 1, y: 0 }}
                        exit={{ height: 0, opacity: 0, y: -3 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden mt-1 rounded-xl bg-[#FFF8F9] border border-rose-200/75 p-1.5 shadow-[0_4px_14px_rgba(220,9,20,0.06)]"
                      >
                        {/* Compact Subheading in Crisp White Pill Box */}
                        <div className="flex items-center justify-between px-1.5 pb-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-rose-200/75 shadow-2xs text-[9px] font-black uppercase tracking-[0.12em] text-[#DC0914]">
                            Menu Categories
                          </span>
                        </div>

                        <div
                          ref={subCatScrollRef}
                          className="sidebar-scroll-area relative max-h-[175px] overflow-y-auto pl-5 space-y-0.5 scroll-smooth pr-0.5 pb-1"
                        >
                          {liveCategories.map((cat, idx) => {
                            const catActive = activeCategory === cat.id;
                            const hasLineBelow = idx < liveCategories.length - 1;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                data-sidebar-cat={cat.id}
                                onClick={() => handleCategoryClick(cat.id)}
                                className={`group/cat relative w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] transition-all duration-200 cursor-pointer ${catActive
                                    ? 'bg-[#FFF2F3] border border-rose-200 text-[#DC0914] font-extrabold shadow-2xs'
                                    : 'border border-transparent text-[#4A3033] font-semibold hover:text-[#DC0914] hover:bg-rose-50/70'
                                  }`}
                              >
                                {/* Static Rail + Animated Curved Elbow Only When Selected */}
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 18 28"
                                  className="pointer-events-none absolute -left-[15px] -top-[3px] w-[16px] h-[34px] overflow-visible"
                                >
                                  {hasLineBelow && (
                                    <line
                                      x1="2"
                                      y1="0"
                                      x2="2"
                                      y2="28"
                                      stroke="#E2D2D5"
                                      strokeWidth="1.15"
                                      strokeDasharray="3 2.5"
                                    />
                                  )}
                                  <motion.path
                                    d="M 2,0 Q 2,14 14,14"
                                    fill="none"
                                    stroke={catActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={catActive ? '1.65' : '1.2'}
                                    strokeDasharray={catActive ? '3 2' : undefined}
                                    animate={
                                      catActive
                                        ? { strokeDashoffset: [0, -10] }
                                        : undefined
                                    }
                                    transition={
                                      catActive
                                        ? { duration: 0.65, repeat: Infinity, ease: 'linear' }
                                        : undefined
                                    }
                                  />
                                  <motion.path
                                    d="M 10,10.5 L 14.5,14 L 10,17.5"
                                    fill="none"
                                    stroke={catActive ? '#DC0914' : '#D4C2C5'}
                                    strokeWidth={catActive ? '1.75' : '1.2'}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    animate={catActive ? { x: [0, 1.5, 0] } : undefined}
                                    transition={
                                      catActive
                                        ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' }
                                        : undefined
                                    }
                                  />
                                </svg>

                                <ExpressiveShapeBadge
                                  shape={dailyShape}
                                  active={catActive}
                                  rotateWhenActive
                                  ringPulse={catActive}
                                  size="xs"
                                >
                                  {CATEGORY_ICONS[cat.id] ?? <Drumstick size={11.5} className="shrink-0" />}
                                </ExpressiveShapeBadge>
                                <span className="truncate flex-1 text-left">{cat.name}</span>
                                <span
                                  className={`ml-auto text-[10px] font-bold shrink-0 px-1 ${catActive ? 'text-[#DC0914] font-black' : 'text-gray-400'
                                    }`}
                                >
                                  {cat.items.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {onLogout && (
            <div className="relative z-10 p-3 shrink-0">
              <AnimatePresence initial={false}>
                {showTextLabels && currentUser?.name && (
                  <motion.div
                    key="sidebar-user-card"
                    initial={{ opacity: 0, height: 0, y: 8 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: 8 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mb-2 flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-white/85 backdrop-blur-md border border-white/90 shadow-[0_8px_20px_rgba(24,10,14,0.08)]">
                      <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#EE1D2A] to-[#B00610] text-white font-black text-[11px] flex items-center justify-center shrink-0 shadow-xs">
                        {String(currentUser.name || 'A').slice(0, 2).toUpperCase()}
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] font-extrabold text-[#1B1717] truncate leading-tight">
                          {currentUser.name}
                        </p>
                        <p className="text-[9.5px] font-semibold text-gray-500 truncate leading-tight">
                          @{currentUser.username || 'staff'} · {currentUser.role || 'Staff'}
                        </p>
                      </div>
                      <ChevronRight size={14} className="text-gray-400 shrink-0" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <button
                type="button"
                onClick={() => setShowConfirmLogout(true)}
                disabled={isLoggingOut}
                title="Logout from portal"
                className={`group w-full flex items-center justify-center py-2.5 bg-white/60 backdrop-blur-md hover:bg-white/85 text-[#C80815] rounded-full border border-white/85 text-sm font-extrabold shadow-[0_8px_24px_rgba(184,6,18,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] hover:shadow-[0_12px_28px_rgba(184,6,18,0.3)] hover:-translate-y-0.5 transition-all duration-300 active:scale-95 cursor-pointer ${!showTextLabels ? 'px-0' : 'px-4'
                  }`}
              >
                <LogOut
                  size={18}
                  className="shrink-0 transition-transform duration-300 group-hover:-translate-x-0.5"
                />
                <AnimatePresence initial={false}>
                  {showTextLabels && (
                    <motion.span
                      key="sidebar-logout-label"
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="ml-2 whitespace-nowrap overflow-hidden"
                    >
                      Logout
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          )}
        </motion.aside>
      </div>

      {showConfirmLogout &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-fadeSlideUp"
            onClick={() => setShowConfirmLogout(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white border border-bk-border shadow-2xl p-6 relative overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setShowConfirmLogout(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center transition absolute top-4 right-4 cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-bk-red mb-4">
                <LogOut size={22} />
              </div>

              <h3 className="text-lg font-extrabold text-bk-text-dark mb-1">
                Confirm Logout
              </h3>
              <p className="text-xs text-bk-text-light leading-relaxed mb-5">
                Are you sure you want to log out of Broasted Kozhi POS? Any unsaved cart items on this screen will remain safely stored locally.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConfirmLogout(false)}
                  className="py-2.5 px-4 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLogout}
                  className="py-2.5 px-4 rounded-xl bg-bk-red hover:bg-red-700 text-xs font-bold text-white shadow-sm shadow-red-200 transition cursor-pointer"
                >
                  Yes, Logout
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {isLoggingOut &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-fadeSlideUp">
            <div className="rounded-3xl bg-white px-8 py-6 shadow-2xl flex flex-col items-center gap-3 border border-bk-border">
              <div className="w-10 h-10 rounded-full border-4 border-red-100 border-t-bk-red animate-spin" />
              <p className="text-sm font-extrabold text-bk-text-dark">
                Signing out...
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

