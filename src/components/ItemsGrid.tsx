import { useState, useRef, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Menu,
  Check,
  Sparkles,
  Calendar,
  Clock,
  EyeOff,
  Eye,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getVariantIconComponent } from '../utils/variantConfig';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';
import VoiceAssistant from './VoiceBilling/VoiceAssistant';
import UpdateNotification from './UpdateNotification';
import ZoomControl from './ZoomControl';
import type { MenuCategory, MenuItem, Order, PricingMode } from '../types/billing';

type GridCols = 3 | 4 | 5 | 6;

const GRID_COL_OPTIONS: Array<{
  cols: GridCols;
  label: string;
  title: string;
  viewBox: string;
  bars: Array<{ x: number; width: number; rx: number }>;
}> = [
  {
    cols: 3,
    label: '3 Cols',
    title: '3 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 2, width: 4.5, rx: 1 },
      { x: 7.75, width: 4.5, rx: 1 },
      { x: 13.5, width: 4.5, rx: 1 },
    ],
  },
  {
    cols: 4,
    label: '4 Cols',
    title: '4 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 1.5, width: 3.25, rx: 0.75 },
      { x: 6, width: 3.25, rx: 0.75 },
      { x: 10.5, width: 3.25, rx: 0.75 },
      { x: 15, width: 3.25, rx: 0.75 },
    ],
  },
  {
    cols: 5,
    label: '5 Cols',
    title: '5 Columns Product Grid View',
    viewBox: '0 0 20 20',
    bars: [
      { x: 1.5, width: 2.2, rx: 0.6 },
      { x: 5.2, width: 2.2, rx: 0.6 },
      { x: 8.9, width: 2.2, rx: 0.6 },
      { x: 12.6, width: 2.2, rx: 0.6 },
      { x: 16.3, width: 2.2, rx: 0.6 },
    ],
  },
  {
    cols: 6,
    label: '6 Cols',
    title: '6 Columns Product Grid View',
    viewBox: '0 0 22 20',
    bars: [
      { x: 1.75, width: 2, rx: 0.5 },
      { x: 5.05, width: 2, rx: 0.5 },
      { x: 8.35, width: 2, rx: 0.5 },
      { x: 11.65, width: 2, rx: 0.5 },
      { x: 14.95, width: 2, rx: 0.5 },
      { x: 18.25, width: 2, rx: 0.5 },
    ],
  },
];

const GRID_CLASSES: Record<GridCols, string> = {
  3: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-6',
  4: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 pb-6',
  5: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 pb-6',
  6: 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5 pb-6',
};

function LiveDateTimePill() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const weekday = now.toLocaleDateString('en-IN', { weekday: 'short' });
  const datePart = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <div
      className="hidden lg:flex items-center gap-2.5 bg-gradient-to-r from-[#fffaf2] via-white to-[#fff5e2] border border-bk-gold/45 rounded-2xl px-3 py-1.5 shadow-[0_2px_10px_rgba(42,27,27,0.04)] shrink-0 select-none"
      title="Live Store Date & Time"
    >
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-bk-red/12 to-bk-gold/20 border border-bk-gold/30 text-bk-red flex items-center justify-center shrink-0">
          <Calendar size={14} />
        </span>
        <div className="leading-tight">
          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/45">
            {weekday}
          </p>
          <p className="text-[11.5px] font-extrabold text-bk-charcoal whitespace-nowrap">
            {datePart}
          </p>
        </div>
      </div>

      <span className="h-6 w-px bg-bk-gold/40 shrink-0" />

      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        <Clock size={13} className="text-bk-red shrink-0" />
        <span className="text-xs font-black text-bk-charcoal tabular-nums tracking-tight whitespace-nowrap">
          {timePart}
        </span>
      </div>
    </div>
  );
}

function GridColsToggle({
  gridCols,
  onChange,
}: {
  gridCols: GridCols;
  onChange: (cols: GridCols) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-[#fdf6ea]/95 p-1 rounded-2xl border border-bk-gold/40 shadow-sm shrink-0">
      {GRID_COL_OPTIONS.map((opt) => {
        const active = gridCols === opt.cols;
        return (
          <button
            key={opt.cols}
            type="button"
            onClick={() => onChange(opt.cols)}
            title={opt.title}
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all duration-300 active:scale-95 ${
              active
                ? 'btn-sheen bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-[0_4px_12px_rgba(228,33,43,0.28)] scale-[1.02]'
                : 'text-bk-charcoal/65 hover:text-bk-charcoal hover:bg-white hover:shadow-2xs'
            }`}
          >
            <svg className="w-4 h-4 fill-current shrink-0 transition-transform duration-200" viewBox={opt.viewBox}>
              {opt.bars.map((b, i) => (
                <rect key={i} x={b.x} y="3" width={b.width} height="14" rx={b.rx} />
              ))}
            </svg>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ItemsGridProps {
  activeCategory: string;
  setActiveCategory: (catId: string) => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
  onViewOrder: (order: Order) => void;
}

export default function ItemsGrid({
  activeCategory,
  setActiveCategory,
  onToggleSidebar,
  onViewOrder,
}: ItemsGridProps) {
  const {
    cart,
    addToCart,
    categories,
    cartCount,
    cartTotal,
    setIsCartOpen,
    editingOrder,
    cancelEditOrder,
    pricingModes,
    comboOffers,
    addComboToCart,
  } = useBilling();
  const activeCombos = useMemo(
    () => (comboOffers || []).filter((c) => c.active),
    [comboOffers]
  );
  const [addingComboId, setAddingComboId] = useState<string | null>(null);
  const handleAddComboWithProgress = (combo: (typeof activeCombos)[number]) => {
    if (addingComboId === combo.id) return;
    setAddingComboId(combo.id);
    setTimeout(() => {
      addComboToCart(combo);
      setAddingComboId((curr) => (curr === combo.id ? null : curr));
    }, 400);
  };
  const [showCombos, setShowCombos] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bk_show_combos') !== '0';
    } catch {
      return true;
    }
  });
  const handleToggleCombos = () => {
    setShowCombos((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('bk_show_combos', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const itemsGridScrollRef = useRef<HTMLDivElement | null>(null);

  const cartQtyByItemId = useMemo(() => {
    const map: Record<string, number> = {};
    (cart || []).forEach((c) => {
      const id = c.itemId || String(c.key).split('__')[0];
      map[id] = (map[id] || 0) + (c.qty || 0);
    });
    return map;
  }, [cart]);

  const menuCategories: MenuCategory[] = categories && categories.length > 0 ? categories : [];
  const category: MenuCategory =
    menuCategories.find((c) => c.id === activeCategory) ||
    menuCategories[0] || { id: 'menu', name: 'Menu', items: [] };

  const isSearching = query.trim().length > 0;
  const searchResults = isSearching
    ? menuCategories.flatMap((cat) =>
        cat.items
          .filter((item) => item.name.toLowerCase().includes(query.toLowerCase()))
          .map((item) => ({ ...item, categoryName: cat.name }))
      )
    : [];

  const scrollCats = (dir: number) => {
    catScrollRef.current?.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  useEffect(() => {
    if (isSearching || !activeCategory) return;

    const strip = catScrollRef.current;
    if (strip) {
      const activePill = strip.querySelector<HTMLElement>(`[data-pos-cat="${activeCategory}"]`);
      if (activePill) {
        const sRect = strip.getBoundingClientRect();
        const pRect = activePill.getBoundingClientRect();
        const targetLeft =
          pRect.left - sRect.left + strip.scrollLeft + pRect.width / 2 - sRect.width / 2;
        strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      }
    }

    if (itemsGridScrollRef.current) {
      itemsGridScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeCategory, isSearching]);

  const [gridCols, setGridCols] = useState<GridCols>(() => {
    try {
      const saved = Number(localStorage.getItem('bk_pos_grid_cols'));
      return saved === 3 || saved === 4 || saved === 5 || saved === 6 ? saved : 3;
    } catch {
      return 3;
    }
  });

  const handleSetGridCols = (cols: GridCols) => {
    setGridCols(cols);
    try {
      localStorage.setItem('bk_pos_grid_cols', String(cols));
    } catch {
      // ignore
    }
  };

  const gridClass = GRID_CLASSES[gridCols] || GRID_CLASSES[3];
  const gridAnimKey = `${isSearching ? 'search' : category.id}-${gridCols}`;

  return (
    <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden animate-pos-enter bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6]">
      {editingOrder && (
        <div className="bg-[#282828] text-white px-4 py-2 border-b border-bk-gold/40 flex items-center justify-between text-xs shrink-0 animate-fadeSlideUp">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="font-extrabold text-bk-gold">
              Currently Editing Invoice {formatDisplayInvoiceNo(editingOrder.invoiceNo)}
            </span>
            <span className="text-gray-300 hidden sm:inline">
              · Adding items from menu will update this bill
            </span>
          </div>
          <button
            type="button"
            onClick={cancelEditOrder}
            className="btn-sheen bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-black text-[11px] font-black px-3 py-1 rounded-lg transition active:scale-95 shadow-sm"
          >
            Cancel Edit
          </button>
        </div>
      )}

      <div className="relative z-30 px-3 sm:px-5 pt-3 sm:pt-4 pb-3 bg-white/95 backdrop-blur-md border-b border-bk-gold/30 flex items-center justify-between gap-2 sm:gap-3 shrink-0 shadow-[0_2px_12px_rgba(42,27,27,0.03)]">
        <div className="flex items-center gap-2 flex-1 max-w-[65%] sm:max-w-xs xl:max-w-sm">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 sm:p-2.5 rounded-xl bg-[#282828] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/20"
            title="Open Navigation Menu"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>

          <div className="relative flex-1">
            <div
              className="relative flex items-center transition-all duration-300"
              style={{
                filter: focused ? 'drop-shadow(0 6px 18px rgba(228,33,43,0.14))' : 'none',
              }}
            >
              <span
                className="absolute left-3.5 transition-colors duration-200"
                style={{ color: focused ? '#E4212B' : '#aaa' }}
              >
                <Search size={18} />
              </span>

              <input
                ref={inputRef}
                id="items-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Search items…"
                className="w-full pl-10 pr-9 py-2 sm:py-2.5 rounded-xl border text-xs sm:text-sm font-medium text-bk-charcoal bg-[#fdf8f0] outline-none placeholder:text-gray-400 transition-all duration-300"
                style={{
                  borderColor: focused ? '#E4212B' : '#f0dfc8',
                  boxShadow: focused ? '0 0 0 3px rgba(228,33,43,0.10)' : 'none',
                }}
              />

              {query && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 text-gray-400 hover:text-bk-red transition active:scale-90"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {isSearching && (
              <p className="text-[11px] text-bk-charcoal/50 mt-1 px-1 animate-fadeSlideUp">
                {searchResults.length > 0
                  ? `${searchResults.length} item${searchResults.length !== 1 ? 's' : ''} found`
                  : 'No items found'}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <UpdateNotification />
          <ZoomControl />
          <VoiceAssistant onViewOrder={onViewOrder} />

          <LiveDateTimePill />

          <button
            type="button"
            onClick={() => setIsCartOpen((v) => !v)}
            title="View current order details"
            className={`btn-sheen group flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-extrabold transition-all duration-300 hover:-translate-y-0.5 active:scale-95 border ${
              cartCount > 0
                ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white border-bk-red shadow-[0_6px_18px_rgba(228,33,43,0.32)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.38)]'
                : 'bg-red-50/90 hover:bg-red-100 text-bk-red border-red-200 shadow-sm hover:shadow-md'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <ShoppingCart
                size={18}
                className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
              />
              {cartCount > 0 && (
                <span className="animate-pop-badge absolute -top-2.5 -right-2.5 bg-white text-bk-red text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center border border-bk-red/20 shadow">
                  {cartCount}
                </span>
              )}
            </div>
            <span>View Order</span>
            {cartCount > 0 && (
              <span className="bg-white/20 text-white text-xs font-extrabold px-2 py-0.5 rounded-lg border border-white/25 backdrop-blur-xs">
                ₹{cartTotal}
              </span>
            )}
          </button>
        </div>
      </div>

      {!isSearching && (
        <div className="relative z-20 bg-white/90 backdrop-blur-sm border-b border-bk-gold/25 px-3 py-2.5 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollCats(-1)}
            className="p-1.5 rounded-full bg-bk-cream/80 text-bk-charcoal/60 hover:text-bk-red hover:bg-red-50 hover:scale-110 border border-bk-gold/30 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
            title="Scroll left"
          >
            <ChevronLeft size={16} />
          </button>

          <div
            ref={catScrollRef}
            className="flex gap-2 overflow-x-auto py-0.5 px-0.5 no-scrollbar flex-1"
          >
            {menuCategories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-pos-cat={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shrink-0 transition-all duration-250 whitespace-nowrap active:scale-95 ${
                    isActive
                      ? 'btn-sheen bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-[0_4px_12px_rgba(228,33,43,0.28)] -translate-y-0.5'
                      : 'bg-bk-cream text-bk-charcoal/75 hover:bg-white hover:text-bk-charcoal hover:border-bk-gold hover:shadow-xs hover:-translate-y-0.5 border border-bk-gold/35'
                  }`}
                >
                  {cat.name}
                  <span
                    className={`ml-1.5 text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-bk-gold/15 text-bk-charcoal/60'
                    }`}
                  >
                    {cat.items.length}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollCats(1)}
            className="p-1.5 rounded-full bg-bk-cream/80 text-bk-charcoal/60 hover:text-bk-red hover:bg-red-50 hover:scale-110 border border-bk-gold/30 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
            title="Scroll right"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      <div
        ref={itemsGridScrollRef}
        className="flex-1 overflow-y-auto p-4 sm:p-5 scroll-smooth"
        style={{ minHeight: 0 }}
      >
        {isSearching ? (
          searchResults.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-bk-red to-bk-gold" />
                  <h2 className="text-xs sm:text-sm font-extrabold text-bk-charcoal/70 uppercase tracking-widest">
                    Search Results — {searchResults.length} item{searchResults.length !== 1 ? 's' : ''}
                  </h2>
                </div>

                <GridColsToggle gridCols={gridCols} onChange={handleSetGridCols} />
              </div>

              <div key={gridAnimKey} className={gridClass}>
                {searchResults.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onAdd={addToCart}
                    sub={item.categoryName}
                    gridCols={gridCols}
                    index={idx}
                    inCartQty={cartQtyByItemId[item.id] || 0}
                    pricingModes={pricingModes}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 animate-fadeSlideUp">
              <span className="text-4xl mb-3">🔍</span>
              <p className="text-bk-charcoal/40 font-medium">
                No items match &quot;<span className="text-bk-red">{query}</span>&quot;
              </p>
            </div>
          )
        ) : (
          <>
            {activeCombos.length > 0 && (
              <div
                className={`transition-all duration-300 ease-out overflow-hidden ${
                  showCombos
                    ? 'max-h-[260px] opacity-100 mb-4'
                    : 'max-h-0 opacity-0 mb-0 pointer-events-none'
                }`}
              >
                <div className="bg-gradient-to-r from-[#FFF5F7] via-white to-[#FFF8EC] border border-rose-200/80 rounded-[5px] p-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles size={14} className="text-[#DC0914]" />
                      <span className="text-xs font-black uppercase tracking-wider text-gray-900">
                        Today&apos;s Combo Offers
                      </span>
                      <span className="text-[10px] font-black bg-[#DC0914] text-white px-2 py-0.5 rounded-[5px]">
                        {activeCombos.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                    {activeCombos.map((combo) => {
                      const saveAmt = Math.max(0, combo.originalPrice - combo.comboPrice);
                      return (
                        <div
                          key={combo.id}
                          className="min-w-[230px] max-w-[280px] bg-white rounded-[5px] border border-rose-200/80 p-2.5 shadow-2xs flex flex-col justify-between gap-2 shrink-0"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-black text-gray-900 truncate">
                                {combo.name}
                              </p>
                              <p className="text-[10px] text-gray-500 font-medium truncate">
                                {combo.items.map((i) => `${i.qty}× ${i.name}`).join(' + ')}
                              </p>
                            </div>
                            {saveAmt > 0 && (
                              <span className="text-[9.5px] font-black bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-[5px] shrink-0">
                                Save ₹{saveAmt}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-rose-100/70">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-sm font-black text-[#DC0914] tabular-nums">
                                ₹{combo.comboPrice}
                              </span>
                              {saveAmt > 0 && (
                                <span className="text-[10px] text-gray-400 line-through tabular-nums">
                                  ₹{combo.originalPrice}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddComboWithProgress(combo)}
                              disabled={addingComboId === combo.id}
                              className="relative overflow-hidden px-3 py-1 rounded-[5px] bg-[#9E0610] text-white text-[10.5px] font-extrabold shadow-2xs hover:shadow-md active:scale-95 transition flex items-center gap-1 cursor-pointer min-w-[96px] justify-center"
                            >
                              {addingComboId === combo.id && (
                                <span
                                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#FF2A3B] to-[#E10914] pointer-events-none"
                                  style={{
                                    animation: 'comboProgressFill 0.4s linear forwards',
                                  }}
                                />
                              )}
                              <span className="relative z-10 flex items-center gap-1">
                                {addingComboId === combo.id ? (
                                  <span>Adding combo…</span>
                                ) : (
                                  <>
                                    <Plus size={11} />
                                    <span>Add Combo</span>
                                  </>
                                )}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-bk-red via-bk-red to-bk-gold shadow-2xs" />
                <h2 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                  {category.name}
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-white text-bk-red border border-bk-gold/40 px-2.5 py-0.5 rounded-full shadow-2xs">
                  <Sparkles size={11} className="text-bk-gold-dark" />
                  {category.items.length} items
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeCombos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleCombos}
                    title={showCombos ? 'Hide Combo Offers' : 'Show Combo Offers'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer shadow-2xs ${
                      showCombos
                        ? 'bg-rose-50 text-[#DC0914] border-rose-200 hover:bg-[#DC0914] hover:text-white'
                        : 'bg-white text-gray-700 border-bk-gold/40 hover:border-[#DC0914] hover:text-[#DC0914]'
                    }`}
                  >
                    {showCombos ? <EyeOff size={13} /> : <Eye size={13} />}
                    <span>{showCombos ? 'Hide Combos' : 'Show Combos'}</span>
                  </button>
                )}
                <GridColsToggle gridCols={gridCols} onChange={handleSetGridCols} />
              </div>
            </div>

            {category.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center">
                <span className="text-4xl mb-3">🍽️</span>
                <p className="text-bk-charcoal/40 font-medium">No items in this category yet.</p>
              </div>
            ) : (
              <div key={gridAnimKey} className={gridClass}>
                {category.items.map((item, idx) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onAdd={addToCart}
                    gridCols={gridCols}
                    index={idx}
                    inCartQty={cartQtyByItemId[item.id] || 0}
                    pricingModes={pricingModes}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface ItemCardProps {
  item: MenuItem;
  onAdd: (item: MenuItem, variant: string | null, price: number) => void;
  sub?: string;
  gridCols?: GridCols;
  index?: number;
  inCartQty?: number;
  pricingModes: PricingMode[];
}

function ItemCard({
  item,
  onAdd,
  sub,
  gridCols = 3,
  index = 0,
  inCartQty = 0,
  pricingModes,
}: ItemCardProps) {
  const itemVariants = useMemo(
    () => (item.prices ? Object.keys(item.prices) : []),
    [item.prices]
  );
  const hasVariants = itemVariants.length > 0;
  const [variant, setVariant] = useState<string | null>(() => (hasVariants ? itemVariants[0] : null));
  const [addState, setAddState] = useState<'idle' | 'ring' | 'tick'>('idle');
  const activeVariant = hasVariants
    ? variant && itemVariants.includes(variant)
      ? variant
      : itemVariants[0]
    : null;
  const price =
    hasVariants && activeVariant && item.prices
      ? item.prices[activeVariant] ?? 0
      : Number(item.price ?? 0);
  const isOutOfStock = item.status === 'Out of Stock';
  const isFiveCols = gridCols === 5;
  const isSixCols = gridCols === 6;

  const handleAddClick = () => {
    if (isOutOfStock || addState !== 'idle') return;
    onAdd(item, activeVariant, price);
    setAddState('ring');

    setTimeout(() => {
      setAddState('tick');
      setTimeout(() => {
        setAddState('idle');
      }, 360);
    }, 220);
  };

  return (
    <div
      style={{ animationDelay: `${Math.min(index * 40, 320)}ms` }}
      className={`animate-card-reveal bg-gradient-to-b from-white via-white to-[#fff9f0] border shadow-[0_4px_16px_rgba(42,27,27,0.05)] transition-all duration-300 ease-out flex flex-col justify-between group ${
        isSixCols
          ? 'rounded-2xl p-2'
          : isFiveCols
          ? 'rounded-[20px] p-2.5'
          : 'rounded-[24px] p-3'
      } ${
        isOutOfStock
          ? 'opacity-70 bg-gray-50 border-gray-200'
          : inCartQty > 0
          ? 'border-bk-red/50 ring-2 ring-bk-red/10 hover:border-bk-red/80 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_-10px_rgba(228,33,43,0.20),0_8px_16px_-6px_rgba(255,199,44,0.28)]'
          : 'border-bk-gold/35 hover:border-bk-gold/90 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_-10px_rgba(228,33,43,0.14),0_8px_16px_-6px_rgba(255,199,44,0.24)]'
      }`}
    >
      <div>
        {item.image ? (
          <div
            className={`w-full overflow-hidden bg-bk-cream relative ring-1 ring-black/5 shadow-xs ${
              isSixCols
                ? 'h-24 rounded-xl'
                : isFiveCols
                ? 'h-28 rounded-2xl'
                : 'h-36 rounded-2xl'
            }`}
          >
            <img
              src={item.image}
              alt={item.name}
              loading="eager"
              decoding="async"
              className={`w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out ${
                isOutOfStock ? 'grayscale' : ''
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-70 group-hover:opacity-45 transition-opacity duration-300 pointer-events-none" />

            {sub && (
              <span
                className={`absolute top-2 left-2 font-bold uppercase tracking-wider text-white bg-bk-charcoal/80 backdrop-blur-md rounded-full shadow ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                {sub}
              </span>
            )}

            {inCartQty > 0 && !isOutOfStock && (
              <span
                key={inCartQty}
                className={`animate-pop-badge absolute top-2 right-2 font-black text-white bg-gradient-to-r from-bk-red to-bk-red-dark rounded-full shadow-md border border-white/40 flex items-center gap-1 ${
                  isSixCols ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2.5 py-0.5'
                }`}
              >
                <ShoppingCart size={isSixCols ? 9 : 10} />
                ×{inCartQty}
              </span>
            )}

            {isOutOfStock && (
              <span
                className={`absolute top-2 right-2 font-extrabold uppercase tracking-wider text-white bg-red-600 rounded-full shadow flex items-center gap-1 ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                <AlertCircle size={isSixCols ? 10 : 12} /> Out of Stock
              </span>
            )}
          </div>
        ) : (
          <div
            className={`w-full bg-gradient-to-br from-bk-gold/25 via-bk-cream to-amber-100/60 flex items-center justify-center relative ring-1 ring-bk-gold/25 ${
              isSixCols
                ? 'h-20 rounded-xl'
                : isFiveCols
                ? 'h-20 rounded-2xl'
                : 'h-24 rounded-2xl'
            }`}
          >
            <span className={`${isSixCols ? 'text-lg' : 'text-xl'} font-black text-bk-gold-dark`}>
              BK
            </span>
            {sub && (
              <span
                className={`absolute top-2 left-2 font-bold uppercase tracking-wider text-white bg-bk-charcoal/80 backdrop-blur-md rounded-full shadow ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                {sub}
              </span>
            )}
            {inCartQty > 0 && !isOutOfStock && (
              <span
                key={inCartQty}
                className={`animate-pop-badge absolute top-2 right-2 font-black text-white bg-gradient-to-r from-bk-red to-bk-red-dark rounded-full shadow-md border border-white/40 ${
                  isSixCols ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[10.5px] px-2.5 py-0.5'
                }`}
              >
                ×{inCartQty}
              </span>
            )}
            {isOutOfStock && (
              <span
                className={`absolute top-2 right-2 font-extrabold uppercase tracking-wider text-white bg-red-600 rounded-full shadow flex items-center gap-1 ${
                  isSixCols ? 'text-[9px] px-2 py-0.5' : 'text-[10px] px-2.5 py-1'
                }`}
              >
                <AlertCircle size={isSixCols ? 10 : 12} /> Out of Stock
              </span>
            )}
          </div>
        )}

        <div className={isSixCols ? 'pt-2 px-0.5 pb-1.5' : isFiveCols ? 'pt-2.5 px-0.5 pb-2' : 'pt-3 px-1 pb-2.5'}>
          {!item.image && sub && (
            <span className="text-[10px] font-semibold uppercase tracking-widest text-bk-gold-dark bg-bk-gold/10 px-2 py-0.5 rounded-full mb-1.5 inline-block">
              {sub}
            </span>
          )}
          <h3
            className={`font-bold text-bk-charcoal leading-snug group-hover:text-bk-red transition-colors duration-200 ${
              isSixCols ? 'text-[14.5px]' : isFiveCols ? 'text-[15.5px]' : 'text-[17px]'
            }`}
            title={item.name}
          >
            {item.name}
          </h3>

          {hasVariants && (
            <div
              className={`grid ${
                itemVariants.length === 1
                  ? 'grid-cols-1 w-1/2'
                  : itemVariants.length === 2
                  ? 'grid-cols-2 w-2/3'
                  : itemVariants.length === 3
                  ? isFiveCols || isSixCols
                    ? 'grid-cols-3 w-full'
                    : 'grid-cols-3 w-3/4'
                  : isFiveCols || isSixCols
                  ? 'grid-cols-2 w-full'
                  : 'grid-cols-4 w-full'
              } bg-[#fffaf0] border border-bk-gold/35 ${
                isSixCols
                  ? 'gap-0.5 p-0.5 mt-1 rounded-lg'
                  : isFiveCols
                  ? 'gap-0.5 p-0.5 mt-1.5 rounded-xl'
                  : 'gap-1 p-1 mt-2 rounded-xl'
              }`}
            >
              {itemVariants.map((v) => {
                const selected = activeVariant === v;
                const VariantIcon = getVariantIconComponent(v, item.variantIcons, pricingModes);
                return (
                  <button
                    key={v}
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => setVariant(v)}
                    className={`relative overflow-hidden bg-white flex flex-col items-center justify-center transition-all duration-200 active:scale-95 min-w-0 ${
                      isSixCols
                        ? 'py-0.5 px-0.5 rounded-md'
                        : isFiveCols
                        ? 'py-1 px-0.5 rounded-lg'
                        : 'py-1 px-1 rounded-lg'
                    } ${
                      selected
                        ? 'border border-bk-red ring-1 ring-bk-red/15 shadow-[0_2px_8px_rgba(228,33,43,0.14)]'
                        : 'border border-bk-gold/35 hover:border-bk-red/50 hover:bg-[#fffdf8]'
                    }`}
                  >
                    {selected && (
                      <span
                        className={`animate-pop-badge absolute top-0 right-0 bg-bk-red text-white rounded-bl-md flex items-center justify-center ${
                          isSixCols
                            ? 'w-2.5 h-2'
                            : isFiveCols
                            ? 'w-3 h-2.5'
                            : 'w-3.5 h-3'
                        }`}
                      >
                        <Check
                          size={isSixCols ? 6 : isFiveCols ? 7 : 8}
                          strokeWidth={3.5}
                        />
                      </span>
                    )}

                    <VariantIcon
                      size={isSixCols ? 10 : isFiveCols ? 11 : 13}
                      strokeWidth={2.2}
                      className={`transition-colors duration-200 shrink-0 ${
                        selected ? 'text-bk-red' : 'text-bk-gold-dark'
                      }`}
                    />
                    <span
                      className={`w-full text-center truncate leading-tight transition-colors duration-200 ${
                        isSixCols
                          ? 'text-[7.5px] mt-0.5 tracking-tighter'
                          : isFiveCols
                          ? 'text-[8.5px] mt-0.5 tracking-tight'
                          : 'text-[10px] mt-0.5'
                      } ${
                        selected
                          ? 'font-extrabold text-bk-red'
                          : 'font-semibold text-bk-charcoal/70'
                      }`}
                    >
                      {v}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div
        className={`flex items-center justify-between border-t border-dashed border-bk-gold/40 ${
          isSixCols
            ? 'pt-2 px-0.5 mt-0.5 h-10'
            : isFiveCols
            ? 'pt-2.5 px-0.5 mt-0.5 h-11'
            : 'pt-3 px-1 mt-0.5 h-12'
        }`}
      >
        <div className="flex flex-col leading-none">
          {!isSixCols && (
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-bk-charcoal/40 mb-0.5">
              Price
            </span>
          )}
          <span
            key={`${activeVariant}-${price}`}
            className={`font-black text-bk-red tracking-tight animate-fadeSlideUp ${
              isSixCols ? 'text-base' : isFiveCols ? 'text-lg' : 'text-xl'
            }`}
          >
            ₹{price}
          </span>
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAddClick}
          title={isOutOfStock ? 'Item is out of stock' : 'Add item to order'}
          className={`group/btn flex items-center justify-center font-extrabold transition-all duration-300 ease-out overflow-hidden ${
            isOutOfStock
              ? `bg-gray-200 text-gray-500 cursor-not-allowed shadow-none ${
                  isSixCols
                    ? 'px-2.5 py-1 rounded-lg text-[11px]'
                    : isFiveCols
                    ? 'px-3 py-1.5 rounded-xl text-xs'
                    : 'px-4 py-2 rounded-xl text-sm'
                }`
              : addState === 'idle'
              ? `btn-sheen bg-gradient-to-r from-[#E4212B] via-[#dc1c26] to-[#B8151E] text-white shadow-[0_4px_14px_rgba(228,33,43,0.32)] hover:shadow-[0_7px_18px_rgba(228,33,43,0.42)] hover:-translate-y-0.5 active:scale-95 ${
                  isSixCols
                    ? 'px-2.5 py-1 rounded-xl text-xs min-w-[60px] h-7.5'
                    : isFiveCols
                    ? 'px-3 py-1.5 rounded-xl text-xs min-w-[68px] h-8.5'
                    : 'px-4 py-2 rounded-xl text-sm min-w-[82px] h-9.5'
                }`
              : addState === 'ring'
              ? `bg-gradient-to-r from-bk-red to-bk-red-dark text-white rounded-full p-0 shadow-lg ring-3 ring-red-200 ${
                  isSixCols
                    ? 'w-7.5 h-7.5 min-w-[30px]'
                    : isFiveCols
                    ? 'w-8.5 h-8.5 min-w-[34px]'
                    : 'w-9.5 h-9.5 min-w-[38px]'
                }`
              : `bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-full p-0 shadow-[0_4px_14px_rgba(16,185,129,0.4)] ring-3 ring-emerald-200 scale-105 ${
                  isSixCols
                    ? 'w-7.5 h-7.5 min-w-[30px]'
                    : isFiveCols
                    ? 'w-8.5 h-8.5 min-w-[34px]'
                    : 'w-9.5 h-9.5 min-w-[38px]'
                }`
          }`}
        >
          {isOutOfStock ? (
            'Sold Out'
          ) : addState === 'ring' ? (
            <svg
              className={`${isSixCols ? 'w-4 h-4' : 'w-5 h-5'} animate-spin text-white shrink-0`}
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-30"
                cx="12"
                cy="12"
                r="8"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                className="opacity-100"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          ) : addState === 'tick' ? (
            <Check
              size={isSixCols ? 15 : 18}
              strokeWidth={3.5}
              className="text-white shrink-0 animate-pop-badge"
            />
          ) : (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Plus
                size={isSixCols ? 13 : isFiveCols ? 14 : 16}
                strokeWidth={2.75}
                className="transition-transform duration-300 group-hover/btn:rotate-90"
              />
              <span>Add</span>
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

