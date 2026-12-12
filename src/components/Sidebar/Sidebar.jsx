import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  X
} from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import logo2 from '../../assets/Logo/Logo_2.png';

const CATEGORY_ICONS = {
  'bk-starters': <Flame size={14} className="shrink-0" />,
  'fried-chicken': <Drumstick size={14} className="shrink-0" />,
  'special-fried-bird': <Bird size={14} className="shrink-0" />,
  'burgers': <Sandwich size={14} className="shrink-0" />,
  'wraps': <ScrollText size={14} className="shrink-0" />,
  'loaded-fries': <Zap size={14} className="shrink-0" />,
  'french-fries': <Flame size={14} className="shrink-0" />,
  'momos': <UtensilsCrossed size={14} className="shrink-0" />,
  'special-baos': <Cookie size={14} className="shrink-0" />,
  'sandwich': <Sandwich size={14} className="shrink-0" />,
  'pizza': <Pizza size={14} className="shrink-0" />,
  'salads': <Salad size={14} className="shrink-0" />,
  'boba-drink': <CupSoda size={14} className="shrink-0" />,
  'milkshakes': <CupSoda size={14} className="shrink-0" />,
  'mocktails': <Wine size={14} className="shrink-0" />,
};

export default function Sidebar({
  collapsed,
  onToggle,
  activeView,
  setActiveView,
  activeCategory,
  setActiveCategory,
  onLogout
}) {
  const { categories } = useBilling();
  const [categoriesExpanded, setCategoriesExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [showConfirmLogout, setShowConfirmLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const subCatScrollRef = useRef(null);

  useEffect(() => {
    if (activeView !== 'billing' || !categoriesExpanded || collapsed || !activeCategory) return;
    const container = subCatScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector(`[data-sidebar-cat="${activeCategory}"]`);
    if (!activeBtn) return;
    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    const targetTop =
      bRect.top - cRect.top + container.scrollTop + bRect.height / 2 - cRect.height / 2;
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

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard (Analytics)', icon: TrendingUp },
    { id: 'billing', label: 'Billing & POS', icon: Store, hasSub: true },
    { id: 'orders', label: 'Live Orders', icon: ShoppingBag },
    { id: 'insights', label: 'Insights', icon: Sparkles },
    { id: 'menu', label: 'Menu & Inventory', icon: UtensilsCrossed },
    { id: 'staff', label: 'Staff Management', icon: Users },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
  ];

  const handleNavClick = (id) => {
    setActiveView(id);
    if (id === 'billing') {
      setCategoriesExpanded(true);
    }
    // On mobile view, automatically hide sidebar drawer after selecting any tab
    if (isMobile || window.innerWidth < 768) {
      onToggle?.();
    }
  };

  const handleCategoryClick = (catId) => {
    setActiveCategory(catId);
    // On mobile view, automatically hide sidebar drawer after selecting any category
    if (isMobile || window.innerWidth < 768) {
      onToggle?.();
    }
  };

  const liveCategories = categories && categories.length > 0 ? categories : [];

  // Determine if full layout text is visible
  const showTextLabels = isMobile ? !collapsed : !collapsed;

  return (
    <>
      {/* Mobile Dark Backdrop Overlay with Blur */}
      {isMobile && !collapsed && (
        <div
          onClick={onToggle}
          className="fixed inset-0 bg-black/60 backdrop-blur-md z-40 animate-fadeSlideUp cursor-pointer"
          title="Click to close sidebar"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`h-screen bg-[#181818] text-[#e8e8e8] flex flex-col transition-all duration-300 select-none border-r border-[#262626] z-50 ${
          isMobile
            ? `fixed inset-y-0 left-0 w-[260px] shadow-2xl ${
                collapsed ? '-translate-x-full pointer-events-none' : 'translate-x-0'
              }`
            : `relative shrink-0 ${collapsed ? 'w-[72px]' : 'w-[260px]'}`
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 border-b border-[#262626] bg-[#141414] shrink-0 px-3 flex items-center justify-between">
          {!collapsed ? (
            /* ── Expanded State ── */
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
            /* ── Collapsed State ── */
            <div className="w-full h-full p-1.5 flex items-center justify-center">
              <button
                type="button"
                onClick={onToggle}
                className="w-full h-full flex items-center justify-center relative group transition-all duration-300"
                title="Expand Sidebar"
              >
                {/* Default: Logo_2.png centered */}
                <img
                  src={logo2}
                  alt="BK Logo"
                  className="h-10 w-auto object-contain rounded-md transition-all duration-300 group-hover:scale-0 group-hover:opacity-0"
                />
                {/* Hover: White Circle Badge with Black ChevronRight Arrow */}
                <div className="absolute inset-0 flex items-center justify-center opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300">
                  <div className="w-10 h-10 rounded-full bg-white text-black shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
                    <ChevronRight size={20} className="stroke-[3] text-black ml-0.5" />
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Navigation List — scrollable */}
        <div className="flex-1 overflow-y-auto py-3 space-y-0.5 min-h-0">
          {NAV_ITEMS.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeView === item.id;
            const showSub = showTextLabels && item.id === 'billing' && isActive && categoriesExpanded;

            return (
              <div key={item.id}>
                <div
                  className={`w-full flex items-center transition-all duration-200 border-l-[4px] ${
                    isActive
                      ? 'bg-[#242424] text-white border-bk-red font-semibold'
                      : 'border-transparent text-[#b8b8b8] hover:text-white hover:bg-[#202020]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    title={item.label}
                    className={`flex-1 min-w-0 flex items-center gap-3 py-3 text-sm font-medium text-left ${
                      !showTextLabels ? 'justify-center px-0' : 'px-4'
                    }`}
                  >
                    <IconComponent
                      size={20}
                      className={`shrink-0 ${
                        isActive ? 'text-bk-gold' : 'text-gray-400'
                      }`}
                    />

                    {showTextLabels && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}
                  </button>

                  {showTextLabels && item.hasSub && isActive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCategoriesExpanded((v) => !v);
                      }}
                      className="p-2 mr-2 text-gray-400 hover:text-white shrink-0"
                      title={categoriesExpanded ? 'Collapse Categories' : 'Expand Categories'}
                    >
                      {categoriesExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                  )}
                </div>

                {/* Sub-categories for Billing view */}
                {showSub && liveCategories.length > 0 && (
                  <div className="bg-[#111111]/85 border-y border-[#262626] animate-fadeSlideUp">
                    <p className="text-[10px] uppercase font-bold text-bk-gold/80 tracking-widest pt-2 pb-1 px-4 ml-5">
                      Menu Categories
                    </p>
                    <div
                      ref={subCatScrollRef}
                      className="max-h-[240px] overflow-y-auto pl-9 pr-3 pb-2 space-y-0.5 scroll-smooth"
                      style={{ scrollbarWidth: 'thin', scrollbarColor: '#E4212B #1c1c1c' }}
                    >
                      {liveCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          data-sidebar-cat={cat.id}
                          onClick={() => handleCategoryClick(cat.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                            activeCategory === cat.id
                              ? 'bg-bk-red text-white font-bold shadow'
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

        {/* Bottom Logout Action */}
        {onLogout && (
          <div className="p-3 border-t border-[#262626] bg-[#141414] shrink-0">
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

      {/* Confirm Logout Modal (Portaled to document.body for full-viewport centering) */}
      {showConfirmLogout && createPortal(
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

      {/* Logging Out Fullscreen Spinner */}
      {isLoggingOut && createPortal(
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
