import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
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
  ChevronLeft,
  ChevronRight,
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
  LayoutGrid,
  Armchair,
  Package,
  Clock,
  Plus,
  type LucideIcon,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import logo2 from '../../assets/Logo/Logo_2.png';
import type { TableOrderSection, ViewId } from '../../types/billing';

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
  activeTableSection?: TableOrderSection;
  setActiveTableSection?: (section: TableOrderSection) => void;
  onOpenInNewTab?: (view: ViewId, tableSection?: TableOrderSection) => void;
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
  activeTableSection = 'dine-in',
  setActiveTableSection,
  onOpenInNewTab,
  onLogout,
}: SidebarProps) {
  const { categories, currentUser, tables, heldBills, parcelConfig, zoomLevel } = useBilling();
  const [categoriesExpanded, setCategoriesExpanded] = useState(true);
  const [tableDropdownExpanded, setTableDropdownExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [showConfirmLogout, setShowConfirmLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const navListRef = useRef<HTMLDivElement | null>(null);
  const navItemRefs = useRef<Partial<Record<ViewId, HTMLDivElement | null>>>({});
  const subCatScrollRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState({ top: 0, height: 0, visible: false });
  const [catIndicator, setCatIndicator] = useState({ top: 0, left: 0, width: 0, height: 0, visible: false });

  const syncIndicator = useCallback(() => {
    const container = navListRef.current;
    const activeEl = navItemRefs.current[activeView];
    if (!container || !activeEl) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    let top = 0;
    let el: HTMLElement | null = activeEl;
    while (el && el !== container) {
      top += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    const height = activeEl.offsetHeight;

    setIndicator((prev) => {
      if (
        prev.visible &&
        Math.abs(prev.top - top) < 0.5 &&
        Math.abs(prev.height - height) < 0.5
      ) {
        return prev;
      }
      return { top, height, visible: true };
    });
  }, [activeView]);

  useEffect(() => {
    const raf = requestAnimationFrame(syncIndicator);
    const timer = setTimeout(syncIndicator, 220);

    const container = navListRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        requestAnimationFrame(syncIndicator);
      });
      observer.observe(container);
    }

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [activeView, collapsed, categoriesExpanded, tableDropdownExpanded, isMobile, zoomLevel, syncIndicator]);

  const syncCatIndicator = useCallback(() => {
    if (activeView !== 'billing' || !categoriesExpanded || collapsed || !activeCategory) return;
    const container = subCatScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLElement>(`[data-sidebar-cat="${activeCategory}"]`);
    if (!activeBtn) return;

    const top = activeBtn.offsetTop;
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    const height = activeBtn.offsetHeight;

    setCatIndicator((prev) => {
      if (
        prev.visible &&
        prev.top === top &&
        prev.left === left &&
        prev.width === width &&
        prev.height === height
      ) {
        return prev;
      }
      return { top, left, width, height, visible: true };
    });
  }, [activeCategory, activeView, categoriesExpanded, collapsed]);

  useEffect(() => {
    if (activeView !== 'billing' || !categoriesExpanded || collapsed || !activeCategory) return;
    const container = subCatScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLElement>(`[data-sidebar-cat="${activeCategory}"]`);
    if (!activeBtn) return;

    const raf = requestAnimationFrame(syncCatIndicator);
    const timer = setTimeout(syncCatIndicator, 180);

    const targetTop =
      activeBtn.offsetTop + activeBtn.offsetHeight / 2 - container.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        requestAnimationFrame(syncCatIndicator);
      });
      observer.observe(container);
    }

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [activeCategory, activeView, categoriesExpanded, collapsed, syncCatIndicator]);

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
    { id: 'table-orders', label: 'Table & Order Management', icon: LayoutGrid, hasSub: true },
    { id: 'orders', label: 'Live Orders', icon: ShoppingBag },
    { id: 'insights', label: 'Insights', icon: Sparkles },
    { id: 'menu', label: 'Menu & Inventory', icon: UtensilsCrossed },
    { id: 'staff', label: 'Staff Management', icon: Users },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
  ];

  const TABLE_SUB_ITEMS: {
    id: TableOrderSection;
    label: string;
    icon: LucideIcon;
    badge?: string;
    badgeHighlight?: boolean;
  }[] = [
    {
      id: 'dine-in',
      label: 'Dine in',
      icon: Armchair,
      badge: heldBills.length > 0 ? `${heldBills.length} live` : `${tables.length}`,
      badgeHighlight: heldBills.length > 0,
    },
    {
      id: 'takeaway-parcel',
      label: 'Takeaway Parcel',
      icon: Package,
      badge: parcelConfig.enabled
        ? `₹${parcelConfig.singleItemCharge}/${parcelConfig.multiItemCharge}`
        : 'Off',
    },
    {
      id: 'table-management',
      label: 'Table Management',
      icon: LayoutGrid,
      badge: `${tables.length}`,
    },
    {
      id: 'active-orders',
      label: 'Active Orders',
      icon: Clock,
      badge: heldBills.length > 0 ? `${heldBills.length}` : undefined,
      badgeHighlight: heldBills.length > 0,
    },
  ];

  const handleNavClick = (id: ViewId) => {
    if (id === 'table-orders' && activeView === 'table-orders') {
      setTableDropdownExpanded((v) => !v);
    } else {
      setActiveView(id);
      if (id === 'billing') {
        setCategoriesExpanded(true);
      }
      setTableDropdownExpanded(id === 'table-orders');
    }
    const itemEl = navItemRefs.current[id];
    if (itemEl) {
      itemEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (id !== 'table-orders' && (isMobile || window.innerWidth < 768)) {
      onToggle?.();
    }
  };

  const handleTableSectionClick = (section: TableOrderSection) => {
    setActiveTableSection?.(section);
    setActiveView('table-orders');
    setTableDropdownExpanded(true);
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

  return (
    <>
      {isMobile && !collapsed && (
        <div
          onClick={onToggle}
          className="fixed inset-0 bg-black/60 backdrop-blur-md z-40 animate-fadeSlideUp cursor-pointer"
          title="Click to close sidebar"
        />
      )}

      <aside
        className={`h-screen bg-[#181818] text-[#e8e8e8] flex flex-col transition-all duration-300 select-none border-r border-[#262626] z-50 ${
          isMobile
            ? `fixed inset-y-0 left-0 w-[260px] shadow-2xl ${
                collapsed ? '-translate-x-full pointer-events-none' : 'translate-x-0'
              }`
            : `relative shrink-0 ${collapsed ? 'w-[72px]' : 'w-[260px]'}`
        }`}
      >
        <div className="h-16 border-b border-[#262626] bg-[#141414] shrink-0 px-3 flex items-center justify-between">
          {!collapsed ? (
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-3 overflow-hidden">
                <img
                  src={logo2}
                  alt="BK Logo"
                  className="h-10 w-auto object-contain rounded-md shrink-0"
                />
                <div className="flex flex-col">
                  <span className="font-extrabold text-white tracking-wide text-sm leading-tight whitespace-nowrap">
                    Broasted Kozhi
                  </span>
                  <span className="text-[10px] text-bk-gold font-medium tracking-wider uppercase whitespace-nowrap">
                    POS &amp; Admin
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggle}
                className="hidden md:flex p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#262626] transition-all duration-200 shrink-0"
                title="Minimize Sidebar"
              >
                <ChevronLeft size={22} />
              </button>
            </div>
          ) : (
            <div className="w-full h-full p-1.5 flex items-center justify-center">
              <button
                type="button"
                onClick={onToggle}
                className="w-full h-full flex items-center justify-center relative group transition-all duration-300"
                title="Expand Sidebar"
              >
                <img
                  src={logo2}
                  alt="BK Logo"
                  className="h-10 w-auto object-contain rounded-md transition-all duration-300 group-hover:scale-0 group-hover:opacity-0"
                />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300">
                  <div className="w-10 h-10 rounded-full bg-white text-black shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
                    <ChevronRight size={20} className="stroke-[3] text-black ml-0.5" />
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        <div ref={navListRef} className="relative flex-1 overflow-y-auto py-3 space-y-0.5 min-h-0">
          {indicator.visible && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 bg-[#242424] border-l-[4px] border-bk-red z-0"
              style={{
                height: `${indicator.height}px`,
                transform: `translate3d(0, ${indicator.top}px, 0)`,
                transition:
                  'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          )}

          {NAV_ITEMS.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeView === item.id;
            const showSub = showTextLabels && item.id === 'billing' && isActive && categoriesExpanded;
            const showTableSub =
              showTextLabels && item.id === 'table-orders' && isActive && tableDropdownExpanded;

            return (
              <div key={item.id} className="relative z-10">
                <div
                  ref={(el) => {
                    navItemRefs.current[item.id] = el;
                  }}
                  className={`group w-full flex items-center transition-colors duration-200 border-l-[4px] border-transparent ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-[#b8b8b8] hover:text-white hover:bg-[#202020]'
                  }`}
                >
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
                    className={`relative flex-1 min-w-0 flex items-center gap-3 py-3 text-sm font-medium text-left cursor-pointer ${
                      !showTextLabels ? 'justify-center px-0' : 'px-4'
                    }`}
                  >
                    <IconComponent
                      size={20}
                      className={`shrink-0 transition-colors duration-200 ${
                        isActive ? 'text-bk-gold' : 'text-gray-400'
                      }`}
                    />

                    {showTextLabels && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}

                    {!showTextLabels && item.id === 'table-orders' && heldBills.length > 0 && (
                      <span className="absolute top-2 right-3 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    )}

                    {showTextLabels && item.id === 'table-orders' && heldBills.length > 0 && !tableDropdownExpanded && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-black">
                        {heldBills.length}
                      </span>
                    )}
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
                      className={`hidden group-hover:inline-flex p-1.5 rounded-md text-gray-400 hover:text-bk-gold hover:bg-[#2c2c2c] transition-all shrink-0 cursor-pointer ${
                        !(item.hasSub && isActive) ? 'mr-2' : 'mr-0.5'
                      }`}
                    >
                      <Plus size={13} strokeWidth={2.5} />
                    </button>
                  )}

                  {showTextLabels && item.hasSub && isActive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (item.id === 'billing') {
                          setCategoriesExpanded((v) => !v);
                        } else if (item.id === 'table-orders') {
                          setTableDropdownExpanded((v) => !v);
                        }
                      }}
                      className="p-2 mr-2 text-gray-400 hover:text-white shrink-0 cursor-pointer"
                      title={
                        item.id === 'billing'
                          ? categoriesExpanded
                            ? 'Collapse Categories'
                            : 'Expand Categories'
                          : tableDropdownExpanded
                          ? 'Collapse Table & Order Options'
                          : 'Expand Table & Order Options'
                      }
                    >
                      <motion.span
                        animate={{
                          rotate:
                            (item.id === 'billing' ? categoriesExpanded : tableDropdownExpanded)
                              ? 180
                              : 0,
                        }}
                        transition={{ duration: 0.2 }}
                        className="inline-flex"
                      >
                        <ChevronDown size={14} />
                      </motion.span>
                    </button>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {showTableSub && (
                    <motion.div
                      key="table-orders-submenu"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden bg-[#111111]/85 border-y border-[#262626]"
                    >
                      <p className="text-[10px] uppercase font-bold text-bk-gold/80 tracking-widest pt-2 pb-1 px-4 ml-5">
                        Floor &amp; Parcel Control
                      </p>
                      <div className="pl-9 pr-3 pb-2.5 space-y-0.5">
                        {TABLE_SUB_ITEMS.map((sub) => {
                          const SubIcon = sub.icon;
                          const subActive =
                            activeView === 'table-orders' && activeTableSection === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={(e) => {
                                if ((e.ctrlKey || e.metaKey) && onOpenInNewTab) {
                                  onOpenInNewTab('table-orders', sub.id);
                                  return;
                                }
                                handleTableSectionClick(sub.id);
                              }}
                              onAuxClick={(e) => {
                                if (e.button === 1 && onOpenInNewTab) {
                                  e.preventDefault();
                                  onOpenInNewTab('table-orders', sub.id);
                                }
                              }}
                              className={`relative w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer ${
                                subActive
                                  ? 'text-white font-bold'
                                  : 'text-[#b2b2b2] hover:text-white hover:bg-[#242424]'
                              }`}
                            >
                              {subActive && (
                                <motion.span
                                  layoutId="sidebarTableDropdownPill"
                                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-bk-red to-[#b91520] shadow-md z-0"
                                />
                              )}
                              <SubIcon
                                size={14}
                                className={`relative z-10 shrink-0 ${
                                  subActive ? 'text-white' : 'text-bk-gold/85'
                                }`}
                              />
                              <span className="relative z-10 truncate flex-1 text-left">
                                {sub.label}
                              </span>
                              {sub.badge && (
                                <span
                                  className={`relative z-10 text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0 ${
                                    subActive
                                      ? 'bg-white/20 text-white'
                                      : sub.badgeHighlight
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-white/5 text-gray-400'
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

                {showSub && liveCategories.length > 0 && (
                  <div className="bg-[#111111]/85 border-y border-[#262626] animate-fadeSlideUp">
                    <p className="text-[10px] uppercase font-bold text-bk-gold/80 tracking-widest pt-2 pb-1 px-4 ml-5">
                      Menu Categories
                    </p>
                    <div
                      ref={subCatScrollRef}
                      className="relative max-h-[240px] overflow-y-auto pl-9 pr-3 pb-2 space-y-0.5 scroll-smooth"
                      style={{ scrollbarWidth: 'thin', scrollbarColor: '#E4212B #1c1c1c' }}
                    >
                      {catIndicator.visible && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 left-0 bg-bk-red rounded-md shadow z-0"
                          style={{
                            width: `${catIndicator.width}px`,
                            height: `${catIndicator.height}px`,
                            transform: `translate3d(${catIndicator.left}px, ${catIndicator.top}px, 0)`,
                            transition:
                              'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms ease, height 200ms ease',
                          }}
                        />
                      )}
                      {liveCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          data-sidebar-cat={cat.id}
                          onClick={() => handleCategoryClick(cat.id)}
                          className={`relative z-10 w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors duration-200 cursor-pointer ${
                            activeCategory === cat.id
                              ? 'text-white font-bold'
                              : 'text-[#a8a8a8] hover:text-white hover:bg-[#242424]'
                          }`}
                        >
                          {CATEGORY_ICONS[cat.id] ?? <Drumstick size={14} className="shrink-0" />}
                          <span className="truncate">{cat.name}</span>
                          <span className="ml-auto text-[10px] opacity-50 shrink-0">{cat.items.length}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {onLogout && (
          <div className="p-3 border-t border-[#262626] bg-[#141414] shrink-0 space-y-2">
            {showTextLabels && currentUser?.name && (
              <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#1f1f1f] border border-[#2f2f2f]">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-bk-gold to-amber-500 text-[#2A1B1B] font-black text-[11px] flex items-center justify-center shrink-0">
                  {String(currentUser.name || 'A').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-white truncate leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[9.5px] font-semibold text-bk-gold/80 truncate leading-tight">
                    @{currentUser.username || 'staff'} · {currentUser.role || 'Staff'}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowConfirmLogout(true)}
              disabled={isLoggingOut}
              title="Logout from portal"
              className={`group w-full flex items-center justify-center gap-2 py-2.5 bg-white hover:bg-gradient-to-r hover:from-bk-red hover:to-bk-red-dark text-bk-red hover:text-white rounded-xl border border-red-200 hover:border-bk-red text-sm font-extrabold shadow-sm hover:shadow-[0_6px_16px_rgba(228,33,43,0.24)] hover:-translate-y-0.5 transition-all duration-300 active:scale-95 ${
                !showTextLabels ? 'px-0' : 'px-4'
              }`}
            >
              <LogOut
                size={18}
                className="shrink-0 transition-transform duration-300 group-hover:-translate-x-0.5"
              />
              {showTextLabels && <span>Logout</span>}
            </button>
          </div>
        )}
      </aside>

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

