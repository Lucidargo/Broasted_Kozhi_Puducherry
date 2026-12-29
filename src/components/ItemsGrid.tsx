import { useState, useRef, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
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
  EyeOff,
  Eye,
  UtensilsCrossed,
  Package,
  Bike,
  Ticket,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import { getVariantIconComponent } from '../utils/variantConfig';
import { formatDisplayInvoiceNo, getNextTokenNo } from '../utils/invoiceUtils';
import { formatShortAmount, roundCurrency } from '../utils/paymentUtils';
import { getHeldBillPaidAmount, getHeldBillSentItems } from '../utils/tokenOrderUtils';
import UpdateNotification from './UpdateNotification';
import ZoomControl from './ZoomControl';
import ComboOfferCard from './ComboOfferCard';
import type {
  MenuCategory,
  MenuItem,
  Order,
  OrderType,
  PricingMode,
} from '../types/billing';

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
  const dayNum = now.toLocaleDateString('en-IN', { day: '2-digit' });
  const monthShort = now.toLocaleDateString('en-IN', { month: 'short' });
  const compactDate = `${weekday}, ${dayNum} ${monthShort}`;
  const timePart = now
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  return (
    <div
      className="hidden lg:flex items-center gap-2 bg-white border border-rose-200/80 rounded-full px-3.5 py-1.5 shadow-[0_2px_10px_rgba(42,27,27,0.04)] shrink-0 select-none"
      title="Live Store Date & Time"
    >
      <Calendar size={15} className="text-[#DC0914] shrink-0" />
      <div className="leading-tight">
        <p className="text-[10px] font-bold text-[#7a5a4e] whitespace-nowrap leading-none">
          {compactDate}
        </p>
        <p className="text-[12.5px] font-black text-[#1B1717] tabular-nums tracking-tight whitespace-nowrap leading-none mt-0.5">
          {timePart}
        </p>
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
  onOpenParcelConfig?: () => void;
}

export default function ItemsGrid({
  activeCategory,
  setActiveCategory,
  onToggleSidebar,
  onViewOrder: _onViewOrder,
  onOpenParcelConfig,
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
    orderType,
    requestOrderTypeSwitch,
    parcelCharge,
    deliveryCharge,
    parcelConfig,
    activeTokenNo,
    heldBills,
    orders,
    addingExtraToken,
    cancelAddingExtraToToken,
  } = useBilling();
  const nextTokenNo = useMemo(() => getNextTokenNo(orders, heldBills), [orders, heldBills]);
  const displayDineInTokenNo = addingExtraToken?.tokenNo ?? activeTokenNo ?? nextTokenNo;
  const isLiveRunningToken = Boolean(addingExtraToken || activeTokenNo);
  const unpaidContinuationSummary = useMemo(() => {
    if (orderType !== 'dine-in' || !addingExtraToken) {
      return { count: 0, total: 0, isUnpaid: false };
    }
    const paidAmt = roundCurrency(getHeldBillPaidAmount(addingExtraToken));
    if (paidAmt > 0) {
      return { count: 0, total: 0, isUnpaid: false };
    }
    const sent = getHeldBillSentItems(addingExtraToken);
    const prevQty = sent.reduce((s, it) => s + (Number(it.qty) || 0), 0);
    const prevSub = roundCurrency(sent.reduce((s, it) => s + it.unitPrice * it.qty, 0));
    const newSub = roundCurrency(cart.reduce((s, it) => s + it.unitPrice * it.qty, 0));
    return {
      count: prevQty + cartCount,
      total: roundCurrency(prevSub + newSub),
      isUnpaid: prevQty > 0,
    };
  }, [orderType, addingExtraToken, cart, cartCount]);
  const viewOrderBadgeCount = unpaidContinuationSummary.isUnpaid
    ? unpaidContinuationSummary.count
    : cartCount;
  const viewOrderDisplayTotal = unpaidContinuationSummary.isUnpaid
    ? unpaidContinuationSummary.total
    : cartTotal;
  const itemImageMap = useMemo(() => {
    const map = new Map<string, string>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        if (it.image) {
          map.set(it.id, it.image);
          map.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return map;
  }, [categories]);

  const handleSelectOrderMode = (mode: OrderType) => {
    if (mode === orderType) return;
    requestOrderTypeSwitch(mode);
  };

  const guardedAddToCart = (item: MenuItem, variant: string | null, price: number) => {
    addToCart(item, variant, price);
  };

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

  const trimmedQuery = query.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;
  const comboSearchResults = useMemo(() => {
    if (!isSearching) return [];
    return activeCombos.filter((combo) => {
      if (combo.name.toLowerCase().includes(trimmedQuery)) return true;
      return (combo.items || []).some(
        (it) =>
          it.name.toLowerCase().includes(trimmedQuery) ||
          (it.variant ? it.variant.toLowerCase().includes(trimmedQuery) : false)
      );
    });
  }, [activeCombos, isSearching, trimmedQuery]);
  const searchResults = isSearching
    ? menuCategories.flatMap((cat) =>
        cat.items
          .filter((item) => item.name.toLowerCase().includes(trimmedQuery))
          .map((item) => ({ ...item, categoryName: cat.name }))
      )
    : [];
  const totalSearchMatches = comboSearchResults.length + searchResults.length;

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
    <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden animate-pos-enter bg-gradient-to-b from-[#FFFDF7] via-[#FFF9E6] to-[#FFF2CE]">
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

      <div className="relative z-30 px-3 sm:px-5 pt-2.5 sm:pt-3 pb-2.5 bg-gradient-to-r from-white via-[#FFF9FA] to-[#FFF5F7] backdrop-blur-md border-b border-rose-100/90 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 shrink-0 shadow-[0_2px_12px_rgba(42,27,27,0.03)]">
        {/* Left Side: Search + [Dine In | Take Away] + Token Indicator */}
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-2 w-[185px] sm:w-[225px]">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 rounded-full bg-gradient-to-br from-[#EE1D2A] to-[#C80815] text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center"
            title="Open Navigation Menu"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={18} />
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
                <Search size={16} />
              </span>

              <input
                ref={inputRef}
                id="items-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Search items..."
                className="w-full pl-9 pr-8 py-2 rounded-full border text-xs sm:text-sm font-medium text-bk-charcoal bg-white outline-none placeholder:text-gray-400 transition-all duration-300"
                style={{
                  borderColor: focused ? '#E4212B' : '#FECDD3',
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
                {totalSearchMatches > 0
                  ? `${totalSearchMatches} match${totalSearchMatches !== 1 ? 'es' : ''} found`
                  : 'No items found'}
              </p>
            )}
          </div>
          </div>

          {/* Dine In / Take Away / Home Delivery Motion Toggle right beside Search bar */}
          <div className="inline-flex items-center bg-rose-50/95 border border-rose-200/80 rounded-full p-0.5 gap-0.5 shadow-2xs shrink-0">
            {(
              [
                { id: 'dine-in', label: 'Dine In', icon: UtensilsCrossed },
                { id: 'take-away', label: 'Take Away', icon: Package },
                { id: 'home-delivery', label: 'Delivery', icon: Bike },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const isActive = orderType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleSelectOrderMode(mode.id)}
                  className={`relative px-2.5 py-1.5 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1 cursor-pointer ${
                    isActive ? 'text-white' : 'text-gray-700 hover:text-[#DC0914]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="posTopBarOrderModePill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#E10914] to-[#B00610] shadow-xs"
                    />
                  )}
                  <Icon size={12} className="relative z-10 shrink-0" />
                  <span className="relative z-10 whitespace-nowrap">{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Take-Away Parcel Indicator */}
          {orderType === 'take-away' && (
            <button
              type="button"
              onClick={onOpenParcelConfig}
              title={
                parcelConfig.enabled
                  ? `Auto Parcel: 1 item +₹${parcelConfig.singleItemCharge}, 2+ items +₹${parcelConfig.multiItemCharge} (click to manage)`
                  : 'Parcel charges paused (click to manage)'
              }
              className="relative inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-extrabold cursor-pointer transition active:scale-95"
            >
              <Package size={14} className="text-[#DC0914]" />
              {parcelConfig.enabled ? (
                <span className="tabular-nums">
                  +₹{cartCount > 0 ? parcelCharge : parcelConfig.singleItemCharge}
                </span>
              ) : (
                <span>Off</span>
              )}
            </button>
          )}

          {/* Home Delivery Charge Indicator */}
          {orderType === 'home-delivery' && (
            <button
              type="button"
              onClick={onOpenParcelConfig}
              title={
                parcelConfig.deliveryEnabled !== false
                  ? `Home Delivery Fee: ₹${parcelConfig.homeDeliveryCharge ?? 30}${
                      Number(parcelConfig.freeDeliveryAbove || 0) > 0
                        ? ` (Free ≥ ₹${parcelConfig.freeDeliveryAbove})`
                        : ''
                    } (click to configure)`
                  : 'Home Delivery fee is Off (click to configure)'
              }
              className="relative inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-950 text-[11px] font-extrabold cursor-pointer transition active:scale-95"
            >
              <Bike size={14} className="text-[#DC0914]" />
              <span className="tabular-nums">
                {cartCount > 0
                  ? deliveryCharge > 0
                    ? `+₹${deliveryCharge}`
                    : 'Free'
                  : parcelConfig.deliveryEnabled !== false
                  ? `+₹${parcelConfig.homeDeliveryCharge ?? 30}`
                  : 'Free'}
              </span>
            </button>
          )}

          {orderType === 'dine-in' && addingExtraToken && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-rose-300 bg-rose-50 text-[#C81020] text-[11px] font-black shadow-2xs shrink-0 animate-fadeSlideUp">
              <UtensilsCrossed size={12} className="shrink-0" />
              <span className="whitespace-nowrap">Adding Extra · Token #{addingExtraToken.tokenNo}</span>
              <button
                type="button"
                onClick={cancelAddingExtraToToken}
                title="Cancel adding extra items to this token"
                aria-label="Cancel adding extra items"
                className="w-4 h-4 rounded-full bg-white hover:bg-[#DC0914] text-[#C81020] hover:text-white border border-rose-200 flex items-center justify-center transition cursor-pointer"
              >
                <X size={10} strokeWidth={3} />
              </button>
            </div>
          )}

          {!(orderType === 'dine-in' && addingExtraToken) && (
            <button
              type="button"
              onClick={() => {
                if (cartCount > 0) setIsCartOpen(true);
              }}
              title={
                orderType === 'take-away'
                  ? `Take-Away Token #${nextTokenNo}${cartCount > 0 ? ' (click to view order)' : ''}`
                  : orderType === 'home-delivery'
                  ? `Home Delivery Token #${nextTokenNo}${cartCount > 0 ? ' (click to view order)' : ''}`
                  : isLiveRunningToken
                  ? `Active Dine-In Token #${displayDineInTokenNo} (click to view order)`
                  : `Next Dine-In Token will be #${displayDineInTokenNo}`
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-black shrink-0 transition animate-fadeSlideUp ${
                orderType === 'take-away' || orderType === 'home-delivery'
                  ? 'bg-gradient-to-r from-[#FFF0C2] via-[#FFE596] to-[#FFD56B] text-[#1B1717] border-[#E8A800] shadow-[0_4px_14px_rgba(220,9,20,0.18)] ring-2 ring-rose-300/80'
                  : isLiveRunningToken
                  ? 'bg-gradient-to-r from-[#FFF0C2] to-[#FFE29A] text-[#1B1717] border-amber-400 shadow-[0_4px_12px_rgba(234,179,8,0.28)] ring-2 ring-rose-200/70'
                  : 'bg-gradient-to-r from-[#FFF8E1] to-[#FFF1C7] text-[#1B1717] border-amber-300/90 shadow-2xs'
              } ${cartCount > 0 ? 'cursor-pointer hover:brightness-105 active:scale-95' : 'cursor-default'}`}
            >
              <Ticket
                size={12.5}
                className="shrink-0 text-[#C81020]"
              />
              <span className="whitespace-nowrap tabular-nums">
                Token #{orderType === 'take-away' || orderType === 'home-delivery' ? nextTokenNo : displayDineInTokenNo}
              </span>
              {(orderType === 'take-away' || orderType === 'home-delivery' ? cartCount > 0 : isLiveRunningToken) && (
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                    orderType === 'take-away' || orderType === 'home-delivery'
                      ? 'bg-[#C81020]'
                      : 'bg-emerald-600'
                  }`}
                />
              )}
            </button>
          )}
        </div>

        {/* Right Side: Version, Zoom, Live Calendar/Timer & View Order */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
          <UpdateNotification />
          <ZoomControl />

          <LiveDateTimePill />

          <button
            type="button"
            onClick={() => setIsCartOpen((v) => !v)}
            title="View current order details"
            className={`btn-sheen group flex items-center gap-2 px-4 py-2 rounded-full text-sm font-extrabold transition-all duration-300 hover:-translate-y-0.5 active:scale-95 border cursor-pointer ${
              viewOrderBadgeCount > 0
                ? 'bg-gradient-to-r from-[#EE1D2A] to-[#C80815] text-white border-[#C80815] shadow-[0_6px_18px_rgba(228,33,43,0.32)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.38)]'
                : 'bg-white hover:bg-rose-50 text-[#DC0914] border-rose-200/90 shadow-2xs hover:shadow-sm'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <ShoppingCart
                size={18}
                className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
              />
              {viewOrderBadgeCount > 0 && (
                <span className="animate-pop-badge absolute -top-2.5 -right-2.5 bg-white text-bk-red text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center border border-bk-red/20 shadow">
                  {viewOrderBadgeCount}
                </span>
              )}
            </div>
            <span>View Order</span>
            {viewOrderBadgeCount > 0 && (
              <span className="bg-white/20 text-white text-xs font-extrabold px-2 py-0.5 rounded-lg border border-white/25 backdrop-blur-xs">
                ₹{formatShortAmount(viewOrderDisplayTotal)}
              </span>
            )}
          </button>
        </div>
      </div>

      {!isSearching && (
        <div className="relative z-20 bg-white/95 backdrop-blur-sm border-b border-rose-100/80 px-3 py-2 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollCats(-1)}
            className="p-1.5 rounded-full bg-rose-50/80 text-[#DC0914]/70 hover:text-[#DC0914] hover:bg-rose-100 hover:scale-110 border border-rose-200/75 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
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
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shrink-0 transition-all duration-250 whitespace-nowrap active:scale-95 cursor-pointer ${
                    isActive
                      ? 'btn-sheen bg-gradient-to-r from-[#EE1D2A] to-[#C80815] text-white shadow-[0_4px_12px_rgba(228,33,43,0.28)] -translate-y-0.5'
                      : 'bg-white text-[#2A1B1B]/80 hover:bg-rose-50/70 hover:text-[#DC0914] hover:border-rose-300 border border-rose-200/75'
                  }`}
                >
                  {cat.name}
                  <span
                    className={`ml-1.5 text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-white/25 text-white' : 'bg-rose-100/80 text-[#DC0914]'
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
            className="p-1.5 rounded-full bg-rose-50/80 text-[#DC0914]/70 hover:text-[#DC0914] hover:bg-rose-100 hover:scale-110 border border-rose-200/75 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs"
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
          totalSearchMatches > 0 ? (
            <>
              {comboSearchResults.length > 0 && (
                <div className="bg-gradient-to-r from-[#FFF5F7] via-white to-[#FFF8EC] border border-rose-200/80 rounded-[7px] p-3 shadow-xs mb-4 animate-fadeSlideUp">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <Sparkles size={14} className="text-[#DC0914]" />
                      <span className="text-xs font-black uppercase tracking-wider text-gray-900">
                        Matching Combo Offers
                      </span>
                      <span className="text-[10px] font-black bg-[#DC0914] text-white px-2 py-0.5 rounded-[5px]">
                        {comboSearchResults.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-stretch gap-3 overflow-x-auto pt-1 pb-1.5">
                    {comboSearchResults.map((combo) => (
                      <ComboOfferCard
                        key={combo.id}
                        combo={combo}
                        itemImageMap={itemImageMap}
                        isAdding={addingComboId === combo.id}
                        onAddCombo={handleAddComboWithProgress}
                      />
                    ))}
                  </div>
                </div>
              )}

              {searchResults.length > 0 && (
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
                        onAdd={guardedAddToCart}
                        sub={item.categoryName}
                        gridCols={gridCols}
                        index={idx}
                        inCartQty={cartQtyByItemId[item.id] || 0}
                        pricingModes={pricingModes}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 animate-fadeSlideUp">
              <span className="text-4xl mb-3">🔍</span>
              <p className="text-bk-charcoal/40 font-medium">
                No items or combos match &quot;<span className="text-bk-red">{query}</span>&quot;
              </p>
            </div>
          )
        ) : (
          <>
            {activeCombos.length > 0 && (
              <div
                className={`transition-all duration-300 ease-out overflow-hidden ${
                  showCombos
                    ? 'max-h-[280px] opacity-100 mb-4'
                    : 'max-h-0 opacity-0 mb-0 pointer-events-none'
                }`}
              >
                <div className="bg-gradient-to-r from-[#FFF5F7] via-white to-[#FFF8EC] border border-rose-200/80 rounded-[7px] p-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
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

                  <div className="flex items-stretch gap-3 overflow-x-auto pt-1 pb-1.5">
                    {activeCombos.map((combo) => (
                      <ComboOfferCard
                        key={combo.id}
                        combo={combo}
                        itemImageMap={itemImageMap}
                        isAdding={addingComboId === combo.id}
                        onAddCombo={handleAddComboWithProgress}
                      />
                    ))}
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
                    onAdd={guardedAddToCart}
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
            <div
              className="w-full h-full animate-image-focus"
              style={{ animationDelay: `${Math.min(index * 28, 180)}ms` }}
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
            </div>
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

