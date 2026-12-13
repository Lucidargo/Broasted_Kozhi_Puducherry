import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Trash2, Minus, Plus, ReceiptText, X,
  ShoppingCart, ArrowRight, Pencil, Phone, User, Check, AlertCircle, ChevronDown, ChevronUp,
  Banknote, Smartphone, CreditCard, RotateCcw, CheckCircle2, Tag, Percent
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import {
  PAYMENT_MODES,
  SPLIT_PAYMENT_MODE,
  roundCurrency,
  formatShortAmount,
} from '../utils/paymentUtils';
import { getVariantIconComponent } from '../utils/variantConfig';
import { formatDisplayInvoiceNo } from '../utils/invoiceUtils';

const VARIANTS = ['Normal', 'Nashville', 'Korean'];

export default function CartPanel({ onGenerateInvoice }) {
  const {
    cart,
    updateQty,
    updateCartItemVariant,
    removeFromCart,
    clearCart,
    cartSubtotal,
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
    discountDraft,
    setDiscountDraft,
    discountSummary,
    resetPaymentDraft,
    editingOrder,
    cancelEditOrder,
    orders,
    categories,
    pricingModes,
  } = useBilling();

  const itemVariantsMap = useMemo(() => {
    const map = new Map();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        if (it.prices) {
          map.set(it.id, {
            variants: Object.keys(it.prices),
            variantIcons: it.variantIcons,
          });
        }
      });
    });
    return map;
  }, [categories]);

  const [splitWarning, setSplitWarning] = useState('');
  const [activeDropdown, setActiveDropdown] = useState(null); // 'phone' | 'name' | null
  const [openVariantKey, setOpenVariantKey] = useState(null); // cart item key for custom variant dropdown
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [prevIsCartOpen, setPrevIsCartOpen] = useState(isCartOpen);
  const [showCheckoutDetails, setShowCheckoutDetails] = useState(true);

  if (isCartOpen !== prevIsCartOpen) {
    setPrevIsCartOpen(isCartOpen);
    if (isCartOpen) {
      setShowCheckoutDetails(true);
    }
  }
  const containerRef = useRef(null);
  const cashInputRef = useRef(null);
  const warningTimerRef = useRef(null);

  const triggerSplitWarning = (msg) => {
    setSplitWarning(msg);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    warningTimerRef.current = setTimeout(() => setSplitWarning(''), 2600);
  };

  useEffect(() => {
    return () => {
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    };
  }, []);

  // Derive Cash & UPI input strings synchronously from splitDraft + cartTotal
  const { cashAmount, upiAmount } = useMemo(() => {
    if (cartTotal <= 0 || !splitDraft?.source || splitDraft.value === '') {
      return { cashAmount: '', upiAmount: '' };
    }
    const maxAllowed = roundCurrency(cartTotal);
    const rawStr = splitDraft.value;
    const numeric = rawStr === '0.' ? 0 : parseFloat(rawStr);
    if (!Number.isFinite(numeric)) {
      return { cashAmount: '', upiAmount: '' };
    }

    const clamped = numeric > maxAllowed ? maxAllowed : numeric;
    const primaryStr = numeric > maxAllowed ? formatShortAmount(maxAllowed) : rawStr;
    const remainderStr = formatShortAmount(Math.max(0, roundCurrency(maxAllowed - clamped)));

    if (splitDraft.source === 'cash') {
      return { cashAmount: primaryStr, upiAmount: remainderStr };
    }
    return { cashAmount: remainderStr, upiAmount: primaryStr };
  }, [splitDraft, cartTotal]);

  // Extract unique saved customers from live & past orders
  const savedCustomers = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((o) => {
      const phone = (o.customerPhone || '').toString().trim();
      const name = (o.customerName || '').toString().trim();
      if (phone || name) {
        const key = phone || name;
        if (!map.has(key) || (name && !map.get(key).name)) {
          map.set(key, { phone, name });
        }
      }
    });
    return Array.from(map.values());
  }, [orders]);

  // Look up existing registered customer for current phone number
  const existingCustomerForPhone = useMemo(() => {
    if (!customerPhone || !customerPhone.trim()) return null;
    const phone = customerPhone.trim();
    return savedCustomers.find(
      (c) => c.phone && c.phone.trim() === phone && c.name && c.name.trim() !== ''
    );
  }, [savedCustomers, customerPhone]);

  // Check if typed customerName conflicts with existing registered name for this phone number
  const isNameMismatch = useMemo(() => {
    if (!existingCustomerForPhone || !customerName || !customerName.trim()) return false;
    return (
      existingCustomerForPhone.name.trim().toLowerCase() !==
      customerName.trim().toLowerCase()
    );
  }, [existingCustomerForPhone, customerName]);

  // Check if current phone & name already match a saved customer fully
  const isFullySelectedCustomer = useMemo(() => {
    if (!customerPhone || !customerPhone.trim()) return false;
    const phone = customerPhone.trim();
    const name = (customerName || '').trim().toLowerCase();
    return savedCustomers.some(
      (c) => c.phone.trim() === phone && (c.name || '').trim().toLowerCase() === name
    );
  }, [savedCustomers, customerPhone, customerName]);

  // Filter for Phone Input — ONLY show when user starts typing & not fully selected
  const phoneFilteredCustomers = useMemo(() => {
    if (!customerPhone || !customerPhone.trim() || isFullySelectedCustomer) {
      return [];
    }
    const qPhone = customerPhone.trim().toLowerCase();
    const qName = customerName ? customerName.trim().toLowerCase() : '';

    return savedCustomers.filter((c) => {
      const phoneMatch = c.phone && c.phone.toLowerCase().includes(qPhone);
      if (!phoneMatch) return false;

      // If user already typed a customer name, only suggest if name also matches
      if (qName) {
        return c.name && c.name.toLowerCase().includes(qName);
      }
      return true;
    });
  }, [savedCustomers, customerPhone, customerName, isFullySelectedCustomer]);

  // Filter for Name Input — ONLY show when user starts typing & not fully selected
  const nameFilteredCustomers = useMemo(() => {
    if (!customerName || !customerName.trim() || isFullySelectedCustomer) {
      return [];
    }
    const qName = customerName.trim().toLowerCase();
    const qPhone = customerPhone ? customerPhone.trim() : '';

    return savedCustomers.filter((c) => {
      const nameMatch = c.name && c.name.toLowerCase().includes(qName);
      if (!nameMatch) return false;

      // If user already typed a phone number, only suggest if phone also matches
      if (qPhone) {
        return c.phone && c.phone.trim().includes(qPhone);
      }
      return true;
    });
  }, [savedCustomers, customerName, customerPhone, isFullySelectedCustomer]);

  const currentFilteredList = activeDropdown === 'phone' ? phoneFilteredCustomers : nameFilteredCustomers;

  // Keyboard navigation handler (Up/Down Arrow & Enter)
  const handleKeyDown = (e) => {
    if (!activeDropdown || currentFilteredList.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < currentFilteredList.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : currentFilteredList.length - 1));
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (highlightedIndex >= 0 && currentFilteredList[highlightedIndex]) {
        e.preventDefault();
        handleSelectCustomer(currentFilteredList[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setActiveDropdown(null);
      setHighlightedIndex(-1);
    }
  };

  const handleSelectCustomer = (cust) => {
    setCustomerPhone(cust.phone || '');
    setCustomerName(cust.name || '');
    setActiveDropdown(null);
    setHighlightedIndex(-1);
  };

  const handleClearCustomer = () => {
    setCustomerPhone('');
    setCustomerName('');
    setActiveDropdown(null);
    setHighlightedIndex(-1);
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setActiveDropdown(null);
        setHighlightedIndex(-1);
      }
    };

    const handleVariantOutside = (event) => {
      if (openVariantKey) {
        const activeContainer = document.querySelector(`[data-variant-container="${openVariantKey}"]`);
        if (!activeContainer || !activeContainer.contains(event.target)) {
          setOpenVariantKey(null);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('pointerdown', handleVariantOutside, true);
    document.addEventListener('mousedown', handleVariantOutside, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('pointerdown', handleVariantOutside, true);
      document.removeEventListener('mousedown', handleVariantOutside, true);
    };
  }, [openVariantKey]);

  const isSplitMode = paymentMode === SPLIT_PAYMENT_MODE;
  const parsedCash = cashAmount === '' ? NaN : parseFloat(cashAmount);
  const parsedUpi = upiAmount === '' ? NaN : parseFloat(upiAmount);
  const hasValidSplitNumbers =
    Number.isFinite(parsedCash) &&
    Number.isFinite(parsedUpi) &&
    parsedCash >= 0 &&
    parsedUpi >= 0;
  const splitSumMatches =
    hasValidSplitNumbers &&
    Math.abs(roundCurrency(parsedCash + parsedUpi) - roundCurrency(cartTotal)) < 0.01;
  const requiresBothPositive = cartTotal > 1;
  const bothSidesPositive = !requiresBothPositive || (parsedCash > 0 && parsedUpi > 0);
  const isSplitValid = !isSplitMode || (splitSumMatches && bothSidesPositive);

  const handleSelectPaymentMode = (mode) => {
    setPaymentMode(mode);
    setSplitWarning('');
    if (mode === SPLIT_PAYMENT_MODE) {
      setTimeout(() => cashInputRef.current?.focus(), 60);
    }
  };

  const handleSplitAmountChange = (field, rawValue) => {
    // Allow clearing completely
    if (rawValue === '') {
      setSplitDraft({ source: null, value: '' });
      setSplitWarning('');
      return;
    }

    // Permit only digits and up to 2 decimal places
    if (!/^\d*\.?\d{0,2}$/.test(rawValue)) return;

    const normalizedRaw =
      rawValue === '.'
        ? '0.'
        : /^0\d/.test(rawValue)
        ? rawValue.replace(/^0+/, '') || '0'
        : rawValue;
    const numericVal = normalizedRaw === '0.' ? 0 : parseFloat(normalizedRaw);
    if (!Number.isFinite(numericVal)) return;

    const maxAllowed = roundCurrency(cartTotal);
    const prevValue = field === 'cash' ? cashAmount : upiAmount;

    // Prevent entering more than the bill's total item amount
    if (numericVal > maxAllowed) {
      const isJumpOrPaste = normalizedRaw.length - prevValue.length > 1;
      if (isJumpOrPaste) {
        setSplitDraft({ source: field, value: formatShortAmount(maxAllowed) });
        triggerSplitWarning(`Capped at total ₹${formatShortAmount(maxAllowed)}`);
      } else {
        triggerSplitWarning(`Cannot exceed bill total ₹${formatShortAmount(maxAllowed)}`);
      }
      return;
    }

    setSplitWarning('');
    setSplitDraft({ source: field, value: normalizedRaw });
  };

  const handleQuickHalfSplit = () => {
    if (cartTotal <= 0) return;
    const cashHalf = roundCurrency(
      Number.isInteger(cartTotal) ? Math.ceil(cartTotal / 2) : cartTotal / 2
    );
    setSplitDraft({ source: 'cash', value: formatShortAmount(cashHalf) });
    setSplitWarning('');
  };

  const handleClearSplit = () => {
    setSplitDraft({ source: null, value: '' });
    setSplitWarning('');
    cashInputRef.current?.focus();
  };

  const discountMode = discountDraft?.type === 'percent' ? 'percent' : 'amount';
  const discountRaw = discountDraft?.value ?? '';
  const hasDiscount = discountSummary.amount > 0;

  const handleSwitchDiscountMode = (nextMode) => {
    if (nextMode === discountMode) return;
    setDiscountDraft({ type: nextMode, value: '' });
  };

  const handleDiscountValueChange = (rawValue) => {
    if (rawValue === '') {
      setDiscountDraft({ type: discountMode, value: '' });
      return;
    }
    if (!/^\d*\.?\d{0,2}$/.test(rawValue)) return;

    const normalized =
      rawValue === '.'
        ? '0.'
        : /^0\d/.test(rawValue)
        ? rawValue.replace(/^0+/, '') || '0'
        : rawValue;
    const numericVal = normalized === '0.' ? 0 : parseFloat(normalized);
    if (!Number.isFinite(numericVal)) return;

    const maxAllowed = discountMode === 'percent' ? 100 : roundCurrency(cartSubtotal);
    if (numericVal > maxAllowed) {
      setDiscountDraft({ type: discountMode, value: formatShortAmount(maxAllowed) });
      return;
    }
    setDiscountDraft({ type: discountMode, value: normalized });
  };

  const handleQuickDiscountSelect = (presetVal) => {
    const strVal = String(presetVal);
    if (discountRaw === strVal) {
      setDiscountDraft({ type: discountMode, value: '' });
      return;
    }
    setDiscountDraft({ type: discountMode, value: strVal });
  };

  const handleProceed = () => {
    if (cart.length === 0 || isNameMismatch || !isSplitValid) return;
    const paymentSplit = isSplitMode
      ? { cash: roundCurrency(parsedCash), upi: roundCurrency(parsedUpi) }
      : null;
    onGenerateInvoice({
      paymentMode,
      paymentSplit,
      customerName,
      customerPhone,
      discount: discountDraft,
    });
    setCustomerName('');
    setCustomerPhone('');
    resetPaymentDraft();
    setSplitWarning('');
    setShowCheckoutDetails(true);
    setIsCartOpen(false);
  };

  const handleCloseCart = () => {
    setShowCheckoutDetails(true);
    setIsCartOpen(false);
  };

  return (
    <>
      {/* ── Backdrop (Full-Viewport Blur) ── */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm animate-fadeIn cursor-pointer"
          onClick={handleCloseCart}
        />
      )}

      {/* ── Slide-in Current Order Panel ── */}
      <aside
        className={`fixed top-0 right-0 h-full z-[70] w-full max-w-[400px] flex flex-col bg-white border-l border-bk-gold/40 shadow-[-12px_0_40px_rgba(42,27,27,0.18)] transition-all duration-300 ease-out ${
          isCartOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'
        }`}
      >
        {/* Top Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-bk-red via-bk-gold to-bk-red shrink-0" />

        {/* Panel Header */}
        <div className="px-4 py-3.5 border-b border-bk-gold/25 flex items-center justify-between bg-gradient-to-r from-white via-[#fffcf5] to-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-[0_4px_12px_rgba(228,33,43,0.28)] shrink-0">
              <ReceiptText size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-bk-charcoal text-base tracking-tight truncate">
                  {editingOrder ? `Invoice ${formatDisplayInvoiceNo(editingOrder.invoiceNo)}` : 'Current Order'}
                </h3>
                <span className="animate-pop-badge text-[11px] bg-gradient-to-r from-bk-gold to-amber-400 text-bk-charcoal font-black px-2 py-0.5 rounded-full shadow-2xs shrink-0">
                  {cartCount}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-bk-charcoal/50 leading-none mt-0.5">
                {cart.length === 0
                  ? 'Ready to add menu items'
                  : `${cart.length} line item${cart.length !== 1 ? 's' : ''} · ₹${cartTotal}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="flex items-center gap-1 text-[11px] font-extrabold text-bk-red bg-red-50/90 hover:bg-bk-red hover:text-white border border-red-200 hover:border-bk-red px-2.5 py-1.5 rounded-full transition-all duration-200 active:scale-95"
                title="Remove all items from cart"
              >
                <Trash2 size={11} />
                <span>Clear All</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseCart}
              className="w-8 h-8 rounded-full bg-bk-cream hover:bg-gray-200 text-bk-charcoal/60 hover:text-bk-charcoal flex items-center justify-center transition active:scale-90 border border-bk-gold/25"
              title="Close order drawer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Editing Alert Banner */}
        {editingOrder && (
          <div className="bg-gradient-to-r from-amber-100 via-amber-50 to-amber-100 border-b border-amber-300 px-4 py-2 flex items-center justify-between text-xs text-amber-950 font-extrabold shrink-0 animate-fadeSlideUp">
            <span className="flex items-center gap-1.5">
              <Pencil size={13} className="text-amber-700" />
              Editing Active Order {formatDisplayInvoiceNo(editingOrder.invoiceNo)}
            </span>
            <button
              type="button"
              onClick={cancelEditOrder}
              className="text-[10.5px] bg-white hover:bg-amber-600 text-amber-900 hover:text-white border border-amber-300 px-2.5 py-0.5 rounded-full font-extrabold transition active:scale-95 shadow-2xs"
            >
              Cancel Edit
            </button>
          </div>
        )}

        {/* Cart Items List */}
        <div
          className="flex-1 overflow-y-auto px-3.5 pt-3 pb-5 space-y-2.5 bg-gradient-to-b from-[#fffbf3] to-[#f9efe0]"
          onScroll={() => {
            if (openVariantKey) setOpenVariantKey(null);
          }}
        >
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-20 px-4 animate-fadeSlideUp">
              <div className="w-20 h-20 rounded-3xl bg-white border border-bk-gold/30 shadow-md flex items-center justify-center mb-4 relative">
                <ShoppingCart size={32} className="text-bk-red/75" />
                <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-bk-gold text-bk-charcoal text-xs font-black flex items-center justify-center shadow-xs">
                  0
                </span>
              </div>
              <p className="font-black text-bk-charcoal/75 text-base">Your order is empty</p>
              <p className="text-xs text-bk-charcoal/45 mt-1 max-w-[220px] leading-relaxed">
                Tap any dish from the menu grid to start building this bill.
              </p>
            </div>
          ) : (
            cart.map((c, idx) => {
              const isVariantItem = c.variant !== null && c.variant !== undefined;
              const isPopoverOpen = openVariantKey === c.key;
              const openUpward = idx >= cart.length - 2 && idx > 0;
              const lineTotal = roundCurrency(c.unitPrice * c.qty);

              return (
                <div
                  key={c.key}
                  className={`group bg-white rounded-2xl p-3 border transition-all duration-200 animate-fadeSlideUp relative overflow-visible ${
                    isPopoverOpen
                      ? 'z-30 border-bk-red/50 shadow-[0_8px_24px_rgba(228,33,43,0.12)] ring-1 ring-bk-red/20'
                      : 'z-10 border-bk-gold/25 shadow-[0_2px_10px_rgba(42,27,27,0.04)] hover:border-bk-gold/70 hover:shadow-[0_6px_16px_rgba(244,179,36,0.14)]'
                  }`}
                  style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                >
                  {/* Subtle Left Accent Bar */}
                  <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-gradient-to-b from-bk-red to-bk-gold opacity-75 group-hover:opacity-100 transition-opacity" />

                  <div className="pl-1.5 space-y-2">
                    {/* Row 1: Product Name + Line Total & Delete */}
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13.5px] font-extrabold text-bk-charcoal leading-snug break-words flex-1">
                        {c.name}
                      </p>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-black text-bk-red tabular-nums">
                          ₹{lineTotal}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(c.key)}
                          className="w-6 h-6 rounded-lg text-gray-300 hover:text-bk-red hover:bg-red-50 flex items-center justify-center transition active:scale-90"
                          title="Remove item"
                        >
                          <Trash2 size={13.5} />
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Variant Switcher + Unit Rate (Left) | Stepper (Right) */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isVariantItem && (() => {
                          const meta = itemVariantsMap.get(c.itemId || c.key.split('__')[0]);
                          const availableVars = meta?.variants || VARIANTS;
                          const ActiveVarIcon = getVariantIconComponent(
                            c.variant,
                            meta?.variantIcons,
                            pricingModes
                          );
                          return (
                            <div
                              className="relative inline-block variant-popover-container"
                              data-variant-container={c.key}
                            >
                              <button
                                type="button"
                                onClick={() => setOpenVariantKey(isPopoverOpen ? null : c.key)}
                                className={`flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border transition active:scale-95 whitespace-nowrap ${
                                  isPopoverOpen
                                    ? 'bg-bk-red text-white border-bk-red shadow-xs'
                                    : 'text-amber-950 bg-[#fff9ec] hover:bg-amber-100/80 border-amber-400/70'
                                }`}
                                title="Change flavor / variant"
                              >
                                <ActiveVarIcon
                                  size={11}
                                  strokeWidth={2.4}
                                  className={isPopoverOpen ? 'text-white' : 'text-bk-red'}
                                />
                                <span>{c.variant}</span>
                                <ChevronDown
                                  size={11}
                                  strokeWidth={2.6}
                                  className={`transition-transform duration-200 ${
                                    isPopoverOpen ? 'rotate-180 text-white' : 'text-amber-700'
                                  }`}
                                />
                              </button>

                              {isPopoverOpen && (
                                <div
                                  className={`absolute left-0 min-w-[128px] bg-white border border-bk-gold/60 rounded-xl shadow-2xl z-50 overflow-hidden py-0.5 animate-fadeSlideUp divide-y divide-amber-100/60 ${
                                    openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  }`}
                                >
                                  {availableVars.map((v) => {
                                    const isSelected = c.variant === v;
                                    const OptIcon = getVariantIconComponent(
                                      v,
                                      meta?.variantIcons,
                                      pricingModes
                                    );
                                    return (
                                      <button
                                        key={v}
                                        type="button"
                                        onClick={() => {
                                          updateCartItemVariant(c.key, v);
                                          setOpenVariantKey(null);
                                        }}
                                        className={`w-full text-left px-2.5 py-1.5 text-[11px] transition flex items-center justify-between gap-2 ${
                                          isSelected
                                            ? 'bg-red-50 text-bk-red font-black'
                                            : 'text-bk-charcoal hover:bg-[#fffaf0] hover:text-bk-red font-semibold'
                                        }`}
                                      >
                                        <span className="flex items-center gap-1.5 truncate">
                                          <OptIcon
                                            size={12}
                                            strokeWidth={2.3}
                                            className={isSelected ? 'text-bk-red' : 'text-bk-gold-dark'}
                                          />
                                          <span className="truncate">{v}</span>
                                        </span>
                                        {isSelected && (
                                          <Check size={12} className="text-bk-red shrink-0" strokeWidth={2.8} />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <span className="text-[11px] text-bk-charcoal/55 font-semibold whitespace-nowrap">
                          {isVariantItem ? '· ' : ''}₹{c.unitPrice} each
                        </span>
                      </div>

                      {/* Pill Quantity Stepper */}
                      <div className="flex items-center bg-[#fffaf0] rounded-full p-0.5 border border-bk-gold/55 shadow-2xs shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQty(c.key, c.qty - 1)}
                          className="w-6.5 h-6.5 rounded-full bg-white hover:bg-red-50 text-bk-charcoal hover:text-bk-red font-extrabold flex items-center justify-center transition active:scale-90 border border-bk-gold/30"
                          title="Decrease quantity"
                        >
                          <Minus size={12} strokeWidth={3} />
                        </button>
                        <span className="w-7 text-center text-xs font-black text-bk-charcoal tabular-nums">
                          {c.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(c.key, c.qty + 1)}
                          className="w-6.5 h-6.5 rounded-full bg-gradient-to-br from-bk-gold to-amber-500 hover:from-amber-500 hover:to-amber-600 text-bk-charcoal font-extrabold flex items-center justify-center transition active:scale-90 shadow-2xs"
                          title="Increase quantity"
                        >
                          <Plus size={12} strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer — Collapsible Customer & Payment + Grand Total + Proceed */}
        {cart.length > 0 && (
          <div className="border-t border-bk-gold/40 px-4 pt-3 pb-3.5 space-y-2.5 bg-white shadow-[0_-8px_24px_rgba(42,27,27,0.06)] shrink-0 relative z-40">
            {/* Little Up / Down Chevron Handle to Expand Cart Items View */}
            <button
              type="button"
              onClick={() => setShowCheckoutDetails((v) => !v)}
              title={
                showCheckoutDetails
                  ? 'Collapse payment & customer details to show more items'
                  : 'Expand payment & customer details'
              }
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-3 py-0.5 rounded-full bg-white hover:bg-[#fffaf0] text-bk-charcoal/80 hover:text-bk-red border border-bk-gold/55 hover:border-bk-red/50 shadow-sm text-[10px] font-extrabold transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer"
            >
              {showCheckoutDetails ? (
                <>
                  <ChevronDown size={13} strokeWidth={2.8} className="text-bk-red" />
                  <span>Hide Details</span>
                </>
              ) : (
                <>
                  <ChevronUp size={13} strokeWidth={2.8} className="text-bk-red" />
                  <span>Show Details</span>
                </>
              )}
            </button>

            {showCheckoutDetails ? (
              <div className="space-y-2.5">
                {/* Customer Details Section (Compact 2-Column with Icons & Autocomplete) */}
                <div className="space-y-1.5 relative z-[60]" ref={containerRef}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/55">
                      Customer Details
                    </span>
                    {(customerPhone || customerName) && (
                      <button
                        type="button"
                        onClick={handleClearCustomer}
                        className="text-[10.5px] font-bold text-bk-red/80 hover:text-bk-red flex items-center gap-0.5 transition"
                      >
                        <X size={11} />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* 1. Contact No Input with Autocomplete */}
                    <div className="relative">
                      <div className="relative flex items-center">
                        <Phone
                          size={13}
                          className="absolute left-2.5 text-bk-gold-dark pointer-events-none shrink-0"
                        />
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            setCustomerPhone(val);
                            setActiveDropdown('phone');
                            setHighlightedIndex(-1);
                          }}
                          onFocus={() => {
                            if (customerPhone.trim() && !isFullySelectedCustomer) {
                              setActiveDropdown('phone');
                              setHighlightedIndex(-1);
                            }
                          }}
                          onKeyDown={handleKeyDown}
                          placeholder="Contact No"
                          maxLength={15}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          className={`w-full text-xs border rounded-xl pl-7 pr-2.5 py-2 outline-none transition bg-[#fffaf2] focus:bg-white font-semibold ${
                            isNameMismatch
                              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                              : 'border-bk-gold/45 focus:border-bk-red focus:ring-2 focus:ring-bk-red/15'
                          }`}
                        />
                      </div>

                      {/* Phone Dropdown List */}
                      {activeDropdown === 'phone' && phoneFilteredCustomers.length > 0 && (
                        <div className="absolute left-0 w-[260px] bottom-full mb-2 bg-white border border-bk-gold/60 rounded-xl shadow-[0_14px_34px_rgba(42,27,27,0.22)] z-[70] max-h-48 overflow-y-auto divide-y divide-gray-100">
                          <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-amber-50/80 flex items-center justify-between border-b border-gray-100 sticky top-0">
                            <span>Saved ({phoneFilteredCustomers.length})</span>
                            <span className="text-[9px] text-bk-red font-semibold">↑↓ Enter</span>
                          </div>
                          {phoneFilteredCustomers.map((cust, idx) => {
                            const isSelected = idx === highlightedIndex;
                            return (
                              <button
                                key={`phone-${cust.phone}-${idx}`}
                                type="button"
                                onClick={() => handleSelectCustomer(cust)}
                                onMouseEnter={() => setHighlightedIndex(idx)}
                                className={`w-full text-left px-3 py-2 flex items-center justify-between group transition ${
                                  isSelected
                                    ? 'bg-amber-100 border-l-4 border-bk-red text-bk-red font-bold'
                                    : 'hover:bg-bk-cream'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                                      isSelected ? 'bg-bk-red text-white' : 'bg-bk-gold/15 text-bk-gold-dark'
                                    }`}
                                  >
                                    <Phone size={11} />
                                  </div>
                                  <span
                                    className={`text-xs truncate ${
                                      isSelected ? 'font-extrabold text-bk-red' : 'font-bold text-bk-charcoal'
                                    }`}
                                  >
                                    {cust.phone || 'No Phone'}
                                  </span>
                                </div>
                                {cust.name ? (
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-md truncate max-w-[100px] transition ${
                                      isSelected ? 'bg-bk-red text-white font-bold' : 'bg-gray-100 text-gray-600'
                                    }`}
                                  >
                                    {cust.name}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-gray-400 italic">No Name</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 2. Customer Name Input with Autocomplete */}
                    <div className="relative">
                      <div className="relative flex items-center">
                        <User
                          size={13}
                          className="absolute left-2.5 text-bk-gold-dark pointer-events-none shrink-0"
                        />
                        <input
                          value={customerName}
                          onChange={(e) => {
                            const val = e.target.value;
                            const capitalized = val.replace(/\b\w/g, (c) => c.toUpperCase());
                            setCustomerName(capitalized);
                            setActiveDropdown('name');
                            setHighlightedIndex(-1);
                          }}
                          onFocus={() => {
                            if (customerName.trim() && !isFullySelectedCustomer) {
                              setActiveDropdown('name');
                              setHighlightedIndex(-1);
                            }
                          }}
                          onKeyDown={handleKeyDown}
                          placeholder="Customer Name"
                          autoCapitalize="words"
                          autoCorrect="off"
                          className={`w-full text-xs border rounded-xl pl-7 pr-2.5 py-2 outline-none transition bg-[#fffaf2] focus:bg-white font-semibold ${
                            isNameMismatch
                              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 ring-2 ring-red-100'
                              : 'border-bk-gold/45 focus:border-bk-red focus:ring-2 focus:ring-bk-red/15'
                          }`}
                        />
                      </div>

                      {/* Name Dropdown List */}
                      {activeDropdown === 'name' && nameFilteredCustomers.length > 0 && (
                        <div className="absolute right-0 w-[260px] bottom-full mb-2 bg-white border border-bk-gold/60 rounded-xl shadow-[0_14px_34px_rgba(42,27,27,0.22)] z-[70] max-h-48 overflow-y-auto divide-y divide-gray-100">
                          <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-amber-50/80 flex items-center justify-between border-b border-gray-100 sticky top-0">
                            <span>Matching ({nameFilteredCustomers.length})</span>
                            <span className="text-[9px] text-bk-red font-semibold">↑↓ Enter</span>
                          </div>
                          {nameFilteredCustomers.map((cust, idx) => {
                            const isSelected = idx === highlightedIndex;
                            return (
                              <button
                                key={`name-${cust.name}-${idx}`}
                                type="button"
                                onClick={() => handleSelectCustomer(cust)}
                                onMouseEnter={() => setHighlightedIndex(idx)}
                                className={`w-full text-left px-3 py-2 flex items-center justify-between group transition ${
                                  isSelected
                                    ? 'bg-amber-100 border-l-4 border-bk-red text-bk-red font-bold'
                                    : 'hover:bg-bk-cream'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                                      isSelected ? 'bg-bk-red text-white' : 'bg-bk-gold/15 text-bk-gold-dark'
                                    }`}
                                  >
                                    <User size={11} />
                                  </div>
                                  <span
                                    className={`text-xs truncate ${
                                      isSelected ? 'font-extrabold text-bk-red' : 'font-bold text-bk-charcoal'
                                    }`}
                                  >
                                    {cust.name || 'No Name'}
                                  </span>
                                </div>
                                {cust.phone ? (
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-md truncate max-w-[100px] transition ${
                                      isSelected ? 'bg-bk-red text-white font-bold' : 'bg-gray-100 text-gray-600'
                                    }`}
                                  >
                                    {cust.phone}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-gray-400 italic">No Phone</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Name Mismatch Warning Alert */}
                  {isNameMismatch && (
                    <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2 font-semibold animate-fadeSlideUp">
                      <AlertCircle size={15} className="shrink-0 text-red-500 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="leading-tight text-[11px]">
                          Phone <span className="font-bold">{customerPhone}</span> is registered to{' '}
                          <span className="font-bold underline">{existingCustomerForPhone.name}</span>.
                        </p>
                        <button
                          type="button"
                          onClick={() => setCustomerName(existingCustomerForPhone.name)}
                          className="mt-1 text-[10.5px] text-red-700 hover:text-white bg-white hover:bg-red-600 border border-red-300 px-2 py-0.5 rounded-md font-bold transition shadow-2xs"
                        >
                          Use "{existingCustomerForPhone.name}"
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Payment Mode Selector */}
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5 bg-[#fffaf2] p-1 rounded-2xl border border-bk-gold/30">
                    {PAYMENT_MODES.map((m) => {
                      const isActive = paymentMode === m;
                      const isBothBtn = m === SPLIT_PAYMENT_MODE;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleSelectPaymentMode(m)}
                          className={`py-2 px-1.5 rounded-xl text-[11px] font-extrabold transition-all duration-200 flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 ${
                            isActive
                              ? isBothBtn
                                ? 'bg-gradient-to-r from-[#2A1B1B] to-[#4a2b2b] text-bk-gold shadow-sm ring-1 ring-bk-gold/50'
                                : 'bg-bk-charcoal text-white shadow-sm'
                              : 'text-bk-charcoal/70 hover:text-bk-charcoal hover:bg-white/80'
                          }`}
                        >
                          {m === 'Cash' && <Banknote size={13} className="shrink-0" />}
                          {m === 'UPI' && <Smartphone size={13} className="shrink-0" />}
                          {m === 'Card' && <CreditCard size={13} className="shrink-0" />}
                          {isBothBtn && (
                            <span className="flex items-center -space-x-1 shrink-0">
                              <Banknote size={11.5} />
                              <Smartphone size={11.5} />
                            </span>
                          )}
                          <span>{m}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Split Payment Input Box (Cash + UPI) */}
                  {isSplitMode && (
                    <div className="bg-gradient-to-br from-[#fffaf2] to-[#fff3df] border border-bk-gold/60 rounded-2xl p-2.5 space-y-2 shadow-inner animate-fadeSlideUp">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-bk-red animate-pulse" />
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-bk-charcoal">
                            Split Cash + UPI
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleQuickHalfSplit}
                            title="Split total 50/50 between Cash and UPI"
                            className="text-[10px] font-extrabold bg-white hover:bg-bk-gold text-bk-charcoal border border-bk-gold/60 px-2 py-0.5 rounded-full transition active:scale-95 shadow-2xs"
                          >
                            50 / 50
                          </button>
                          {(cashAmount !== '' || upiAmount !== '') && (
                            <button
                              type="button"
                              onClick={handleClearSplit}
                              title="Clear split amounts"
                              className="p-1 rounded-full bg-white hover:bg-red-50 text-gray-500 hover:text-bk-red border border-gray-200 transition active:scale-95"
                            >
                              <RotateCcw size={11} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Synchronized Cash & UPI Input Boxes */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 mb-1">
                            <Banknote size={11} className="text-emerald-600" />
                            <span>Cash (In Hand)</span>
                          </label>
                          <div className="relative flex items-center">
                            <span className="absolute left-2.5 text-xs font-extrabold text-bk-charcoal/60 pointer-events-none">
                              ₹
                            </span>
                            <input
                              ref={cashInputRef}
                              type="text"
                              inputMode="decimal"
                              value={cashAmount}
                              onChange={(e) => handleSplitAmountChange('cash', e.target.value)}
                              placeholder="0"
                              aria-label="Cash paid amount"
                              className={`w-full pl-6 pr-2.5 py-1.5 text-sm font-extrabold rounded-xl border bg-white outline-none transition ${
                                splitWarning
                                  ? 'border-red-400 focus:border-red-500 ring-2 ring-red-100 text-red-700'
                                  : 'border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 text-bk-charcoal'
                              }`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="flex items-center gap-1 text-[10px] font-extrabold text-indigo-800 mb-1">
                            <Smartphone size={11} className="text-indigo-600" />
                            <span>UPI (Transfer)</span>
                          </label>
                          <div className="relative flex items-center">
                            <span className="absolute left-2.5 text-xs font-extrabold text-bk-charcoal/60 pointer-events-none">
                              ₹
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={upiAmount}
                              onChange={(e) => handleSplitAmountChange('upi', e.target.value)}
                              placeholder="0"
                              aria-label="UPI transfer amount"
                              className={`w-full pl-6 pr-2.5 py-1.5 text-sm font-extrabold rounded-xl border bg-white outline-none transition ${
                                splitWarning
                                  ? 'border-red-400 focus:border-red-500 ring-2 ring-red-100 text-red-700'
                                  : 'border-indigo-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 text-bk-charcoal'
                              }`}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Live Calculation & Validation Feedback Bar */}
                      {splitWarning ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 animate-fadeSlideUp">
                          <AlertCircle size={13} className="shrink-0 text-red-600" />
                          <span>{splitWarning}</span>
                        </div>
                      ) : cashAmount === '' && upiAmount === '' ? (
                        <div className="flex items-center justify-between text-[10.5px] font-semibold text-bk-charcoal/65 bg-white/80 border border-bk-gold/30 rounded-lg px-2.5 py-1.5">
                          <span>Type Cash or UPI — other auto-calculates</span>
                          <span className="font-extrabold text-bk-red">Max ₹{formatShortAmount(cartTotal)}</span>
                        </div>
                      ) : requiresBothPositive && (parsedCash === 0 || parsedUpi === 0) ? (
                        <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-amber-800 bg-amber-100/70 border border-amber-300 rounded-lg px-2.5 py-1.5">
                          <AlertCircle size={13} className="shrink-0 text-amber-700" />
                          <span>Enter &gt; ₹0 in both Cash &amp; UPI (or choose single mode)</span>
                        </div>
                      ) : splitSumMatches ? (
                        <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          <span className="flex items-center gap-1">
                            <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                            Cash ₹{formatShortAmount(parsedCash)} + UPI ₹{formatShortAmount(parsedUpi)}
                          </span>
                          <span className="text-emerald-700">= ₹{formatShortAmount(cartTotal)}</span>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Discount Control Box (₹ Flat / % Off + Quick Presets) */}
                <div className="rounded-2xl bg-[#fffaf2] border border-bk-gold/35 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Tag size={12} className="text-bk-red shrink-0" />
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/75">
                        Discount
                      </span>
                      {hasDiscount && (
                        <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 px-1.5 py-0.2 rounded-full whitespace-nowrap">
                          -₹{formatShortAmount(discountSummary.amount)} off
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <div className="inline-flex rounded-lg bg-white border border-bk-gold/40 p-0.5">
                        {[
                          { id: 'amount', label: '₹ Flat' },
                          { id: 'percent', label: '% Off' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleSwitchDiscountMode(m.id)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition cursor-pointer ${
                              discountMode === m.id
                                ? 'bg-bk-charcoal text-bk-gold shadow-2xs'
                                : 'text-bk-charcoal/65 hover:text-bk-charcoal'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      {discountRaw !== '' && (
                        <button
                          type="button"
                          onClick={() => setDiscountDraft({ type: discountMode, value: '' })}
                          title="Clear discount"
                          className="p-1 rounded-md bg-white hover:bg-red-50 text-gray-400 hover:text-bk-red border border-gray-200 transition cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="relative w-24 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-bk-charcoal/60 pointer-events-none">
                        {discountMode === 'percent' ? <Percent size={11} /> : '₹'}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={discountRaw}
                        onChange={(e) => handleDiscountValueChange(e.target.value)}
                        placeholder="0"
                        aria-label="Order discount value"
                        className={`w-full pl-6 pr-2 py-1.5 text-xs font-extrabold rounded-xl border bg-white outline-none transition ${
                          hasDiscount
                            ? 'border-emerald-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 text-emerald-800'
                            : 'border-bk-gold/45 focus:border-bk-red focus:ring-2 focus:ring-bk-red/10 text-bk-charcoal'
                        }`}
                      />
                    </div>

                    <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {(discountMode === 'percent' ? [5, 10, 15, 20] : [10, 20, 50, 100]).map(
                        (preset) => {
                          const isDisabled = discountMode === 'amount' && preset > cartSubtotal;
                          const isSelected = discountRaw === String(preset) && hasDiscount;
                          return (
                            <button
                              key={preset}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => handleQuickDiscountSelect(preset)}
                              className={`flex-1 min-w-[38px] py-1.5 px-1 rounded-xl text-[10.5px] font-extrabold border transition whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                  : 'bg-white hover:bg-amber-50 text-bk-charcoal/80 border-bk-gold/40'
                              }`}
                            >
                              {discountMode === 'percent' ? `${preset}%` : `₹${preset}`}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>

                {/* Receipt Total Card */}
                <div className="rounded-2xl bg-gradient-to-r from-[#fff8ec] via-[#fffcf5] to-[#fff4df] border border-bk-gold/45 px-3.5 py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-bk-charcoal/65 font-semibold">
                    <span>Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})</span>
                    <span className="tabular-nums font-bold text-bk-charcoal">
                      ₹{formatShortAmount(cartSubtotal)}
                    </span>
                  </div>
                  {hasDiscount && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-700 font-extrabold animate-fadeSlideUp">
                      <span>
                        Discount
                        {discountMode === 'percent' && discountSummary.rate > 0
                          ? ` (${formatShortAmount(discountSummary.rate)}%)`
                          : ''}
                      </span>
                      <span className="tabular-nums">-₹{formatShortAmount(discountSummary.amount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1 border-t border-dashed border-bk-gold/50">
                    <span className="text-sm font-black text-bk-charcoal tracking-tight">Total Amount</span>
                    <span className="text-xl font-black text-bk-red tabular-nums tracking-tight">
                      ₹{formatShortAmount(cartTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Collapsed Compact Summary Strip (maximizes visible cart items) */
              <button
                type="button"
                onClick={() => setShowCheckoutDetails(true)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#fffaf2] hover:bg-[#fff4df] border border-bk-gold/40 transition text-left animate-fadeSlideUp cursor-pointer"
                title="Click to expand customer & payment options"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-bk-charcoal truncate">
                    {customerName || customerPhone || 'Walk-in'}
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white border border-bk-gold/45 text-bk-charcoal/80 shrink-0">
                    {isSplitMode && splitSumMatches
                      ? `Cash ₹${formatShortAmount(parsedCash)} + UPI ₹${formatShortAmount(parsedUpi)}`
                      : paymentMode}
                  </span>
                  {hasDiscount && (
                    <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded-full shrink-0">
                      -₹{formatShortAmount(discountSummary.amount)}
                    </span>
                  )}
                  {(isNameMismatch || !isSplitValid) && (
                    <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-full shrink-0">
                      Action needed
                    </span>
                  )}
                </div>
                <span className="text-xs font-black text-bk-red tabular-nums shrink-0">
                  Total ₹{formatShortAmount(cartTotal)}
                </span>
              </button>
            )}

            {/* Proceed to Bill Button */}
            <button
              type="button"
              onClick={handleProceed}
              disabled={isNameMismatch || !isSplitValid}
              className={`group w-full text-white font-extrabold py-3.5 px-4 rounded-2xl transition-all duration-300 active:scale-[0.98] flex items-center justify-between ${
                isNameMismatch || !isSplitValid
                  ? 'bg-gray-400 cursor-not-allowed opacity-70'
                  : editingOrder
                  ? 'btn-sheen bg-gradient-to-r from-amber-600 to-amber-700 hover:shadow-[0_10px_22px_rgba(217,119,6,0.34)] hover:-translate-y-0.5'
                  : 'btn-sheen bg-gradient-to-r from-[#E4212B] via-[#d71923] to-[#B8151E] shadow-[0_8px_20px_rgba(228,33,43,0.32)] hover:shadow-[0_12px_26px_rgba(228,33,43,0.42)] hover:-translate-y-0.5'
              }`}
            >
              <span className="bg-white/20 text-white text-xs font-black px-2.5 py-1 rounded-lg backdrop-blur-xs tabular-nums">
                ₹{cartTotal}
              </span>
              <span className="text-sm tracking-wide">
                {editingOrder ? `Update & Save (${formatDisplayInvoiceNo(editingOrder.invoiceNo)})` : 'Proceed to Bill'}
              </span>
              <ArrowRight
                size={18}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
