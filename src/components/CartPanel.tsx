import { useState, useRef, useEffect, useMemo, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trash2, Minus, Plus, ReceiptText, X,
  ShoppingCart, ArrowRight, Pencil, Phone, User, Check, AlertCircle, ChevronDown, ChevronUp,
  Banknote, Smartphone, CreditCard, RotateCcw, CheckCircle2, Tag, Percent, LayoutGrid, Rows3,
  UtensilsCrossed, Package, Bike, MapPin, Printer, Clock,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import {
  PAYMENT_MODES,
  SPLIT_PAYMENT_MODE,
  roundCurrency,
  formatShortAmount,
  calculateDiscount,
} from '../utils/paymentUtils';
import { getVariantIconComponent } from '../utils/variantConfig';
import { formatDisplayInvoiceNo, getNextTokenNo } from '../utils/invoiceUtils';
import { getHeldBillPaidAmount, getHeldBillSentItems } from '../utils/tokenOrderUtils';
import StackedComboDeck, { type ComboDeckSlide } from './StackedComboDeck';
import { useSyncedComboTick } from '../utils/comboSyncTick';
import type { FinalizeOrderMeta, HeldTableBill, Order } from '../types/billing';

const VARIANTS = ['Normal', 'Nashville', 'Korean'];

interface CustomerSuggestion {
  phone: string;
  name: string;
  heldBill?: HeldTableBill;
}

interface CartPanelProps {
  onGenerateInvoice: (meta: FinalizeOrderMeta) => void;
  onPreviewOrder?: (order: Order) => void;
}

export default function CartPanel({ onGenerateInvoice, onPreviewOrder }: CartPanelProps) {
  const {
    cart,
    updateQty,
    updateCartItemVariant,
    removeFromCart,
    cartSubtotal,
    cartTotal,
    cartCount,
    isCartOpen,
    setIsCartOpen,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    deliveryAddress,
    setDeliveryAddress,
    deliveryChargeOverride,
    setDeliveryChargeOverride,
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
    heldBills,
    categories,
    comboOffers,
    pricingModes,
    orderType,
    requestOrderTypeSwitch,
    tables,
    selectedTableId,
    activeTokenNo,
    parcelCharge,
    deliveryCharge,
    parcelConfig,
    addingExtraToken,
    cancelAddingExtraToToken,
    holdPosDineInOrder,
    payPosExtraItems,
    discardPosDraft,
    resumeHeldBill,
    convertHeldToTakeAway,
    moveTakeAwayToDineIn,
  } = useBilling();
  const activeTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId]
  );
  const nextTokenNo = useMemo(() => getNextTokenNo(orders, heldBills), [orders, heldBills]);

  const { itemMetaMap, itemImageByNameMap } = useMemo(() => {
    const metaMap = new Map<
      string,
      { image?: string; variants?: string[]; variantIcons?: Record<string, string> }
    >();
    const byNameMap = new Map<string, string>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        metaMap.set(it.id, {
          image: it.image,
          variants: it.prices ? Object.keys(it.prices) : undefined,
          variantIcons: it.variantIcons,
        });
        if (it.image) {
          byNameMap.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return { itemMetaMap: metaMap, itemImageByNameMap: byNameMap };
  }, [categories]);

  const comboSlidesById = useMemo(() => {
    const map = new Map<string, ComboDeckSlide[]>();
    (comboOffers || []).forEach((offer) => {
      map.set(
        offer.id,
        (offer.items || []).map((it) => ({
          label: `${it.qty}× ${it.name}`,
          image:
            (it.itemId && itemMetaMap.get(it.itemId)?.image) ||
            itemImageByNameMap.get(it.name.toLowerCase()),
        }))
      );
    });
    return map;
  }, [comboOffers, itemMetaMap, itemImageByNameMap]);

  const [hoveredComboKey, setHoveredComboKey] = useState<string | null>(null);
  const [comboAdvanceOffset, setComboAdvanceOffset] = useState<Record<string, number>>({});
  const cartSyncTick = useSyncedComboTick();

  const [splitWarning, setSplitWarning] = useState('');
  const [activeDropdown, setActiveDropdown] = useState<'phone' | 'name' | null>(null);
  const [openVariantKey, setOpenVariantKey] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [prevIsCartOpen, setPrevIsCartOpen] = useState(isCartOpen);
  const [showCheckoutDetails, setShowCheckoutDetails] = useState(true);
  const [isProceeding, setIsProceeding] = useState(false);
  const [itemCols, setItemCols] = useState<1 | 2>(() => {
    try {
      return localStorage.getItem('bk_cart_item_cols') === '2' ? 2 : 1;
    } catch {
      return 1;
    }
  });

  const handleSetItemCols = (cols: 1 | 2) => {
    setItemCols(cols);
    setOpenVariantKey(null);
    try {
      localStorage.setItem('bk_cart_item_cols', String(cols));
    } catch {
      // Ignore storage failures
    }
  };

  if (isCartOpen !== prevIsCartOpen) {
    setPrevIsCartOpen(isCartOpen);
    if (isCartOpen) {
      setShowCheckoutDetails(true);
      setIsProceeding(false);
    }
  }
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cashInputRef = useRef<HTMLInputElement | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proceedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSplitWarning = (msg: string) => {
    setSplitWarning(msg);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    warningTimerRef.current = setTimeout(() => setSplitWarning(''), 2600);
  };

  useEffect(() => {
    return () => {
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (proceedTimerRef.current) clearTimeout(proceedTimerRef.current);
    };
  }, []);

  const isAddingExtra = Boolean(orderType === 'dine-in' && addingExtraToken);
  const previousSentItems = useMemo(
    () => (addingExtraToken ? getHeldBillSentItems(addingExtraToken) : []),
    [addingExtraToken]
  );
  const previousSentQty = useMemo(
    () => previousSentItems.reduce((s, it) => s + (Number(it.qty) || 0), 0),
    [previousSentItems]
  );
  const previousSentSubtotal = useMemo(
    () => roundCurrency(previousSentItems.reduce((s, it) => s + it.unitPrice * it.qty, 0)),
    [previousSentItems]
  );
  const paidBefore = useMemo(
    () => (addingExtraToken ? roundCurrency(getHeldBillPaidAmount(addingExtraToken)) : 0),
    [addingExtraToken]
  );
  const isUnpaidContinuation = Boolean(
    isAddingExtra && paidBefore <= 0 && previousSentItems.length > 0
  );
  const canSubmitOrder = cart.length > 0 || isUnpaidContinuation;
  const displayItemCount = isUnpaidContinuation ? previousSentQty + cartCount : cartCount;
  const combinedSubtotal = useMemo(
    () => (isAddingExtra ? roundCurrency(previousSentSubtotal + cartSubtotal) : cartSubtotal),
    [isAddingExtra, previousSentSubtotal, cartSubtotal]
  );
  const effectiveDiscountSummary = useMemo(
    () =>
      isAddingExtra
        ? calculateDiscount(combinedSubtotal, discountDraft)
        : discountSummary,
    [isAddingExtra, combinedSubtotal, discountDraft, discountSummary]
  );
  const effectiveHasDiscount = effectiveDiscountSummary.amount > 0;
  const chargeTotal = useMemo(() => {
    if (isAddingExtra) {
      return Math.max(0, roundCurrency(effectiveDiscountSummary.netTotal - paidBefore));
    }
    return cartTotal;
  }, [isAddingExtra, effectiveDiscountSummary.netTotal, paidBefore, cartTotal]);

  const { cashAmount, upiAmount } = useMemo(() => {
    if (chargeTotal <= 0 || !splitDraft?.source || splitDraft.value === '') {
      return { cashAmount: '', upiAmount: '' };
    }
    const maxAllowed = roundCurrency(chargeTotal);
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
  }, [splitDraft, chargeTotal]);

  const savedCustomers = useMemo<CustomerSuggestion[]>(() => {
    const map = new Map<string, CustomerSuggestion>();
    (orders || []).forEach((o) => {
      const phone = (o.customerPhone || '').toString().trim();
      const name = (o.customerName || '').toString().trim();
      const isGenericWalkIn =
        !phone && (name.toLowerCase() === 'walk-in customer' || name.toLowerCase() === 'walk-in');
      if ((phone || name) && !isGenericWalkIn) {
        const key = phone || name;
        const existing = map.get(key);
        if (!existing || (name && !existing.name)) {
          map.set(key, { phone, name });
        }
      }
    });
    return Array.from(map.values());
  }, [orders]);

  const existingCustomerForPhone = useMemo(() => {
    if (!customerPhone || !customerPhone.trim()) return null;
    const phone = customerPhone.trim();
    return (
      savedCustomers.find(
        (c) => c.phone && c.phone.trim() === phone && c.name && c.name.trim() !== ''
      ) || null
    );
  }, [savedCustomers, customerPhone]);

  const isNameMismatch = useMemo(() => {
    if (!existingCustomerForPhone || !customerName || !customerName.trim()) return false;
    return (
      existingCustomerForPhone.name.trim().toLowerCase() !==
      customerName.trim().toLowerCase()
    );
  }, [existingCustomerForPhone, customerName]);

  const isFullySelectedCustomer = useMemo(() => {
    const phone = (customerPhone || '').trim();
    const name = (customerName || '').trim().toLowerCase();
    if (!phone && (name === 'walk-in customer' || name === 'walk-in')) {
      return true;
    }
    if (!phone && !name) return false;
    return savedCustomers.some(
      (c) => c.phone.trim() === phone && (c.name || '').trim().toLowerCase() === name
    );
  }, [savedCustomers, customerPhone, customerName]);

  const phoneFilteredCustomers = useMemo(() => {
    if (!customerPhone || !customerPhone.trim() || isFullySelectedCustomer) {
      return [];
    }
    const qPhone = customerPhone.trim().toLowerCase();
    const qName = customerName ? customerName.trim().toLowerCase() : '';

    return savedCustomers.filter((c) => {
      const phoneMatch = c.phone && c.phone.toLowerCase().startsWith(qPhone);
      if (!phoneMatch) return false;
      if (qName) {
        return Boolean(c.name && c.name.toLowerCase().startsWith(qName));
      }
      return true;
    });
  }, [savedCustomers, customerPhone, customerName, isFullySelectedCustomer]);

  const nameFilteredCustomers = useMemo(() => {
    if (!customerName || !customerName.trim() || isFullySelectedCustomer) {
      return [];
    }
    const qName = customerName.trim().toLowerCase();
    const qPhone = customerPhone ? customerPhone.trim() : '';

    return savedCustomers.filter((c) => {
      const nameMatch = c.name && c.name.toLowerCase().startsWith(qName);
      if (!nameMatch) return false;
      if (qPhone) {
        return Boolean(c.phone && c.phone.trim().startsWith(qPhone));
      }
      return true;
    });
  }, [savedCustomers, customerName, customerPhone, isFullySelectedCustomer]);

  const currentFilteredList = activeDropdown === 'phone' ? phoneFilteredCustomers : nameFilteredCustomers;

  const handleSelectCustomer = (cust: CustomerSuggestion) => {
    if (cust.heldBill) {
      resumeHeldBill(cust.heldBill.id, true);
      setActiveDropdown(null);
      setHighlightedIndex(-1);
      return;
    }
    setCustomerPhone(cust.phone || '');
    setCustomerName(cust.name || '');
    setActiveDropdown(null);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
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

  const handleClearCustomer = () => {
    setCustomerPhone('');
    setCustomerName('');
    setActiveDropdown(null);
    setHighlightedIndex(-1);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && event.target instanceof Node && !containerRef.current.contains(event.target)) {
        setActiveDropdown(null);
        setHighlightedIndex(-1);
      }
    };

    const handleVariantOutside = (event: Event) => {
      if (openVariantKey) {
        const activeContainer = document.querySelector(`[data-variant-container="${openVariantKey}"]`);
        if (!activeContainer || (event.target instanceof Node && !activeContainer.contains(event.target))) {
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
    Math.abs(roundCurrency(parsedCash + parsedUpi) - roundCurrency(chargeTotal)) < 0.01;
  const requiresBothPositive = chargeTotal > 1;
  const bothSidesPositive = !requiresBothPositive || (parsedCash > 0 && parsedUpi > 0);
  const isSplitValid = !isSplitMode || (splitSumMatches && bothSidesPositive);
  const isDineInCustomerMissing = false;

  const discountMode: 'amount' | 'percent' = discountDraft?.type === 'percent' ? 'percent' : 'amount';
  const discountRaw = String(discountDraft?.value ?? '');
  const hasDiscount = effectiveHasDiscount;

  const handleSelectPaymentMode = (mode: string) => {
    setPaymentMode(mode);
    setSplitWarning('');
    if (mode === SPLIT_PAYMENT_MODE) {
      setTimeout(() => cashInputRef.current?.focus(), 60);
    }
  };

  const handleSplitAmountChange = (field: 'cash' | 'upi', rawValue: string) => {
    if (rawValue === '') {
      setSplitDraft({ source: null, value: '' });
      setSplitWarning('');
      return;
    }

    if (!/^\d*\.?\d{0,2}$/.test(rawValue)) return;

    const normalizedRaw =
      rawValue === '.'
        ? '0.'
        : /^0\d/.test(rawValue)
        ? rawValue.replace(/^0+/, '') || '0'
        : rawValue;
    const numericVal = normalizedRaw === '0.' ? 0 : parseFloat(normalizedRaw);
    if (!Number.isFinite(numericVal)) return;

    const maxAllowed = roundCurrency(chargeTotal);
    const prevValue = field === 'cash' ? cashAmount : upiAmount;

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
    if (chargeTotal <= 0) return;
    const cashHalf = roundCurrency(
      Number.isInteger(chargeTotal) ? Math.ceil(chargeTotal / 2) : chargeTotal / 2
    );
    setSplitDraft({ source: 'cash', value: formatShortAmount(cashHalf) });
    setSplitWarning('');
  };

  const handleClearSplit = () => {
    setSplitDraft({ source: null, value: '' });
    setSplitWarning('');
    cashInputRef.current?.focus();
  };

  const handleSwitchDiscountMode = (nextMode: 'amount' | 'percent') => {
    if (nextMode === discountMode) return;
    setDiscountDraft({ type: nextMode, value: '' });
  };

  const handleDiscountValueChange = (rawValue: string) => {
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

    const maxAllowed = discountMode === 'percent' ? 100 : roundCurrency(combinedSubtotal);
    if (numericVal > maxAllowed) {
      setDiscountDraft({ type: discountMode, value: formatShortAmount(maxAllowed) });
      return;
    }
    setDiscountDraft({ type: discountMode, value: normalized });
  };

  const handleQuickDiscountSelect = (presetVal: number) => {
    const strVal = String(presetVal);
    if (discountRaw === strVal) {
      setDiscountDraft({ type: discountMode, value: '' });
      return;
    }
    setDiscountDraft({ type: discountMode, value: strVal });
  };

  const handleHoldDineIn = (printMiniBill: boolean) => {
    if (cart.length === 0 || isProceeding) return;
    const previewOrder = holdPosDineInOrder(printMiniBill);
    setCustomerName('');
    setCustomerPhone('');
    resetPaymentDraft();
    setSplitWarning('');
    setShowCheckoutDetails(true);
    if (previewOrder && onPreviewOrder) {
      onPreviewOrder(previewOrder);
    }
  };

  const handleProceed = () => {
    if (!canSubmitOrder || isNameMismatch || !isSplitValid || isDineInCustomerMissing || isProceeding) return;
    const paymentSplit = isSplitMode
      ? { cash: roundCurrency(parsedCash), upi: roundCurrency(parsedUpi) }
      : null;
    const snapshot: FinalizeOrderMeta = {
      paymentMode,
      paymentSplit,
      customerName,
      customerPhone,
      discount: discountDraft,
      orderType,
      tableId: orderType === 'dine-in' ? selectedTableId : null,
      tableName: orderType === 'dine-in' ? activeTable?.name || null : null,
      tokenNo: orderType === 'dine-in' ? activeTokenNo : null,
      parcelCharge:
        orderType === 'take-away' || (orderType === 'home-delivery' && parcelCharge > 0)
          ? parcelCharge
          : 0,
      deliveryCharge: orderType === 'home-delivery' ? deliveryCharge : 0,
      deliveryAddress: orderType === 'home-delivery' ? deliveryAddress.trim() : '',
    };

    setIsProceeding(true);
    if (proceedTimerRef.current) clearTimeout(proceedTimerRef.current);
    proceedTimerRef.current = setTimeout(() => {
      if (isAddingExtra) {
        const extraOrder = payPosExtraItems(snapshot);
        setCustomerName('');
        setCustomerPhone('');
        setDeliveryAddress('');
        setDeliveryChargeOverride(null);
        resetPaymentDraft();
        setSplitWarning('');
        setShowCheckoutDetails(true);
        setIsProceeding(false);
        setIsCartOpen(false);
        if (extraOrder && onPreviewOrder) {
          onPreviewOrder(extraOrder);
        }
        return;
      }
      onGenerateInvoice(snapshot);
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setDeliveryChargeOverride(null);
      resetPaymentDraft();
      setSplitWarning('');
      setShowCheckoutDetails(true);
      setIsProceeding(false);
      setIsCartOpen(false);
    }, 240);
  };

  const handleCloseCart = () => {
    if (proceedTimerRef.current) {
      clearTimeout(proceedTimerRef.current);
      proceedTimerRef.current = null;
    }
    setIsProceeding(false);
    setShowCheckoutDetails(true);
    setIsCartOpen(false);
  };

  const displayPaymentModes = useMemo(
    () => [PAYMENT_MODES[0], PAYMENT_MODES[1], PAYMENT_MODES[3], PAYMENT_MODES[2]] as const,
    []
  );

  const subtotalSummaryCard = (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-[#FFF7F8] to-[#FFEBEF] border border-rose-200/80 px-3 py-2.5 flex flex-col justify-center gap-1 h-full shadow-[0_2px_10px_rgba(220,9,20,0.05)]">
      {/* Subtle soft-rose organic wave accent */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 120"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-55"
      >
        <path
          d="M0,78 C55,55 110,98 175,65 C205,50 225,52 240,62 L240,120 L0,120 Z"
          fill="#FECDD3"
          fillOpacity="0.32"
        />
        <path
          d="M0,96 C65,78 135,108 240,80 L240,120 L0,120 Z"
          fill="#FDA4AF"
          fillOpacity="0.22"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-gray-600 font-semibold">
        <span className="truncate">
          {isUnpaidContinuation
            ? `Added New (${cartCount} ${cartCount === 1 ? 'item' : 'items'})`
            : isAddingExtra
            ? 'New Extra'
            : 'Subtotal'}{' '}
          {!isUnpaidContinuation ? `(${cartCount} ${cartCount === 1 ? 'item' : 'items'})` : ''}
        </span>
        <span className="tabular-nums font-bold text-gray-900 shrink-0">
          ₹{formatShortAmount(cartSubtotal)}
        </span>
      </div>
      {isAddingExtra && (
        <>
          <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-gray-600 font-semibold">
            <span className="truncate">
              {isUnpaidContinuation ? `Previous Held (${previousSentQty} items)` : 'Previous Rounds'}
            </span>
            <span className="tabular-nums font-bold text-gray-900 shrink-0">
              ₹{formatShortAmount(previousSentSubtotal)}
            </span>
          </div>
          {paidBefore > 0 && (
            <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-emerald-700 font-bold">
              <span className="truncate">Already Paid</span>
              <span className="tabular-nums shrink-0">-₹{formatShortAmount(paidBefore)}</span>
            </div>
          )}
        </>
      )}
      {parcelCharge > 0 && (
        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-amber-700 font-bold animate-fadeSlideUp">
          <span className="truncate">Parcel Charge</span>
          <span className="tabular-nums shrink-0">+₹{formatShortAmount(parcelCharge)}</span>
        </div>
      )}
      {orderType === 'home-delivery' && cartCount > 0 && (
        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-orange-700 font-bold animate-fadeSlideUp">
          <span className="flex items-center gap-1 min-w-0 truncate">
            <Bike size={11.5} className="shrink-0" />
            <span className="truncate">Delivery Charge</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <input
              type="number"
              min={0}
              value={deliveryChargeOverride !== null ? deliveryChargeOverride : deliveryCharge}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  setDeliveryChargeOverride(0);
                } else {
                  setDeliveryChargeOverride(Math.max(0, Number(raw) || 0));
                }
              }}
              aria-label="Home delivery charge"
              className="w-14 px-1.5 py-0.5 rounded-md bg-white/95 border border-orange-300 text-right text-[11px] font-black text-orange-950 tabular-nums outline-none focus:border-[#DC0914]"
            />
            {deliveryChargeOverride !== null && (
              <button
                type="button"
                onClick={() => setDeliveryChargeOverride(null)}
                title={`Reset to Auto Delivery (₹${parcelConfig.homeDeliveryCharge ?? 30})`}
                className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-orange-100 hover:bg-orange-200 text-orange-900 cursor-pointer"
              >
                Auto
              </button>
            )}
          </div>
        </div>
      )}
      {hasDiscount && (
        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] text-emerald-600 font-bold animate-fadeSlideUp">
          <span className="truncate">
            Discount
            {discountMode === 'percent' && effectiveDiscountSummary.rate > 0
              ? ` (${formatShortAmount(effectiveDiscountSummary.rate)}%)`
              : ''}
          </span>
          <span className="tabular-nums shrink-0">
            -₹{formatShortAmount(effectiveDiscountSummary.amount)}
          </span>
        </div>
      )}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t border-rose-200/75">
        <span className="text-[13px] font-black text-gray-900 tracking-tight">
          {isUnpaidContinuation ? 'Total Bill' : isAddingExtra ? 'Balance Due' : 'Total Amount'}
        </span>
        <span className="text-xl sm:text-[22px] font-black text-[#DC0914] tabular-nums tracking-tight leading-none">
          ₹{formatShortAmount(chargeTotal)}
        </span>
      </div>
    </div>
  );

  const renderProceedButton = (compact = false) => (
    <button
      type="button"
      onClick={handleProceed}
      disabled={!canSubmitOrder || isNameMismatch || !isSplitValid || isDineInCustomerMissing || isProceeding}
      className={`group relative overflow-hidden w-full ${
        compact ? 'py-2.5 px-3' : 'py-2.5 px-3'
      } text-white font-extrabold rounded-full transition-all duration-300 active:scale-[0.98] flex items-center justify-between gap-2 cursor-pointer ${
        isProceeding
          ? 'scale-[0.98] bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 shadow-[0_8px_22px_rgba(16,185,129,0.38)] ring-2 ring-emerald-300/60'
          : !canSubmitOrder || isNameMismatch || !isSplitValid || isDineInCustomerMissing
          ? 'bg-gray-400 cursor-not-allowed opacity-70'
          : editingOrder
          ? 'btn-sheen bg-gradient-to-r from-amber-600 via-amber-600 to-amber-700 shadow-[0_8px_22px_rgba(217,119,6,0.34)] hover:shadow-[0_12px_28px_rgba(217,119,6,0.42)] hover:-translate-y-0.5'
          : 'btn-sheen bg-gradient-to-r from-[#FF1E2E] via-[#DC0914] to-[#B00610] shadow-[0_8px_22px_rgba(220,9,20,0.36)] hover:shadow-[0_12px_28px_rgba(220,9,20,0.46)] hover:-translate-y-0.5'
      }`}
    >
      {/* Subtle glossy ribbon curve inside CTA */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 60"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-30"
      >
        <path
          d="M0,45 C90,10 210,55 320,18 C355,6 382,12 400,22 L400,60 L0,60 Z"
          fill="#FFFFFF"
          fillOpacity="0.18"
        />
      </svg>

      {/* Animated circular arrow/check icon: starts on LEFT, glides smoothly to RIGHT on click */}
      <span
        className={`absolute top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-sm transition-all duration-300 ease-out ${
          isProceeding
            ? 'left-[calc(100%-34px)] text-emerald-600 scale-105'
            : 'left-1.5 text-[#DC0914] group-hover:translate-x-0.5'
        }`}
      >
        {isProceeding ? (
          <CheckCircle2 size={15} className="animate-pop-badge text-emerald-600" />
        ) : (
          <ArrowRight size={15} strokeWidth={2.8} />
        )}
      </span>

      {/* Left balance slot so title stays dead-center */}
      {!compact && (
        <span className="relative z-10 min-w-[30px] flex items-center justify-start shrink-0 pl-8">
          <span className="bg-white/18 text-white text-[10.5px] font-black px-2 py-0.5 rounded-full backdrop-blur-xs tabular-nums">
            ₹{formatShortAmount(chargeTotal)}
          </span>
        </span>
      )}

      <span
        className={`relative z-10 font-black tracking-wide flex items-center justify-center gap-1.5 truncate ${
          compact ? 'text-xs flex-1 px-8' : 'text-[13.5px] sm:text-sm pr-2'
        }`}
      >
        <ReceiptText size={16} className="shrink-0 opacity-95" />
        <span>
          {isProceeding
            ? editingOrder
              ? 'Updating Bill…'
              : isUnpaidContinuation
              ? 'Generating Customer Bill…'
              : isAddingExtra
              ? 'Settling Extra…'
              : 'Generating Bill…'
            : editingOrder
            ? `Update (${formatDisplayInvoiceNo(editingOrder.invoiceNo)})`
            : isUnpaidContinuation
            ? `Pay ₹${formatShortAmount(chargeTotal)} · Customer Bill`
            : isAddingExtra
            ? `Pay Extra ₹${formatShortAmount(chargeTotal)} & Print`
            : 'Proceed to Bill'}
        </span>
      </span>
    </button>
  );

  const renderDineInHoldActions = () => {
    if (orderType !== 'dine-in' || editingOrder || cart.length === 0) return null;
    return (
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => handleHoldDineIn(true)}
          disabled={isProceeding}
          title="Keep token open as Not Paid and print Mini Bill only (kitchen copy)"
          className="h-9 px-3 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300/90 text-[11px] font-black flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-2xs"
        >
          <Printer size={12.5} className="text-[#C81020] shrink-0" />
          <span className="truncate">{isAddingExtra ? 'Hold Extra · Mini Bill' : 'Hold · Mini Bill'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleHoldDineIn(false)}
          disabled={isProceeding}
          title="Hold in running tokens as waiting / not paid without printing yet"
          className="h-9 px-3 rounded-full bg-white hover:bg-rose-50 text-gray-800 hover:text-[#C81020] border border-rose-200/90 text-[11px] font-black flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-2xs"
        >
          <Clock size={12.5} className="text-[#C81020] shrink-0" />
          <span className="truncate">{isAddingExtra ? 'Hold Extra Only' : 'Hold Only'}</span>
        </button>
      </div>
    );
  };

  return (
    <>
      {isCartOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm animate-fadeIn cursor-pointer"
          onClick={handleCloseCart}
        />
      )}

      <aside
        className={`fixed top-0 right-0 h-full z-[70] w-full sm:w-1/2 flex flex-col bg-[#FFF8F9] border-l border-rose-200/80 shadow-[-12px_0_40px_rgba(24,10,14,0.2)] transition-all duration-300 ease-out ${
          isCartOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#DC0914] via-[#FB7185] to-[#DC0914] shrink-0" />

        <div className="relative overflow-hidden px-4 py-3.5 border-b border-rose-100 flex items-center justify-between bg-gradient-to-r from-[#FFF7F8] via-white to-[#FFF0F3] shrink-0">
          {/* Soft rose wave background */}
          <svg
            aria-hidden="true"
            viewBox="0 0 560 80"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-75"
          >
            <path
              d="M170,0 C245,45 350,15 445,48 C495,65 535,55 560,35 L560,80 L170,80 Z"
              fill="#FFE4E8"
              fillOpacity="0.45"
            />
            <path
              d="M260,80 C340,25 430,68 560,12 L560,80 Z"
              fill="#FECDD3"
              fillOpacity="0.3"
            />
          </svg>

          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF2737] to-[#C40712] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(220,9,20,0.28)] shrink-0">
              <ReceiptText size={19} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-gray-900 text-base tracking-tight truncate">
                  {editingOrder ? `Invoice ${formatDisplayInvoiceNo(editingOrder.invoiceNo)}` : 'Current Order'}
                </h3>
                <span className="animate-pop-badge text-[11px] bg-[#FFE1E6] text-[#C80815] font-black px-2 py-0.5 rounded-full border border-rose-200/80 shrink-0">
                  {displayItemCount}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-gray-500 leading-none mt-0.5">
                {!canSubmitOrder
                  ? 'Ready to add menu items'
                  : isUnpaidContinuation
                  ? `${previousSentQty + cartCount} items (${previousSentItems.length} held${cart.length > 0 ? ` + ${cart.length} new` : ''}) · ₹${formatShortAmount(chargeTotal)}`
                  : `${cart.length} line item${cart.length !== 1 ? 's' : ''} · ₹${formatShortAmount(cartTotal)}`}
              </p>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
            {cart.length > 0 && (
              <>
                <div
                  className="inline-flex items-center bg-white border border-rose-200/80 rounded-full p-0.5 shadow-2xs"
                  role="group"
                  aria-label="Order items layout"
                >
                  <button
                    type="button"
                    onClick={() => handleSetItemCols(1)}
                    title="1-column list view"
                    aria-label="1-column list view"
                    className={`w-6.5 h-6.5 rounded-full flex items-center justify-center transition cursor-pointer ${
                      itemCols === 1
                        ? 'bg-gradient-to-r from-[#E10914] to-[#B90611] text-white shadow-2xs'
                        : 'text-gray-500 hover:text-[#DC0914] hover:bg-rose-50'
                    }`}
                  >
                    <Rows3 size={12.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetItemCols(2)}
                    title="1 row 2 columns grid view"
                    aria-label="2-column grid view"
                    className={`w-6.5 h-6.5 rounded-full flex items-center justify-center transition cursor-pointer ${
                      itemCols === 2
                        ? 'bg-gradient-to-r from-[#E10914] to-[#B90611] text-white shadow-2xs'
                        : 'text-gray-500 hover:text-[#DC0914] hover:bg-rose-50'
                    }`}
                  >
                    <LayoutGrid size={12.5} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={isAddingExtra ? cancelAddingExtraToToken : discardPosDraft}
                  className="flex items-center gap-1 text-[11px] font-extrabold text-[#DC0914] bg-[#FFF1F2] hover:bg-[#DC0914] hover:text-white border border-rose-200 hover:border-[#DC0914] px-2.5 py-1.5 rounded-full transition-all duration-200 active:scale-95 cursor-pointer"
                  title={isAddingExtra ? 'Cancel adding extra items to this token' : 'Remove all items from cart'}
                >
                  <Trash2 size={11.5} />
                  <span>{isAddingExtra ? 'Cancel Extra' : 'Clear All'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleCloseCart}
              className="w-8 h-8 rounded-full bg-white hover:bg-rose-50 text-gray-700 hover:text-[#DC0914] flex items-center justify-center transition active:scale-90 border border-gray-200/90 shadow-xs cursor-pointer"
              title="Close order drawer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Order Mode (Dine In / Take Away / Home Delivery) & Hold Table Strip */}
        <div className="px-4 py-2 bg-white/95 border-b border-rose-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center bg-rose-50/90 border border-rose-200/80 rounded-full p-0.5 gap-0.5">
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
                  onClick={() => requestOrderTypeSwitch(mode.id)}
                  className={`relative px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1 cursor-pointer ${
                    isActive ? 'text-white' : 'text-gray-700 hover:text-[#DC0914]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="cartOrderTypePill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#E10914] to-[#B00610] shadow-2xs"
                    />
                  )}
                  <Icon size={11.5} className="relative z-10 shrink-0" />
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>

          {orderType === 'dine-in' ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {(activeTable || activeTokenNo) && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-emerald-50 text-emerald-800 border-emerald-200">
                  <UtensilsCrossed size={11} className="shrink-0" />
                  <span>{activeTable ? activeTable.name : 'Dine In'}</span>
                  {activeTokenNo && (
                    <span className="text-[10px] font-black text-[#DC0914]">
                      · #{activeTokenNo}
                    </span>
                  )}
                </div>
              )}
              {cartCount > 0 && (
                <button
                  type="button"
                  onClick={() => convertHeldToTakeAway()}
                  title="Move this Dine-In order to Take-Away Parcel (frees table & applies parcel charge)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-white border border-amber-300 transition cursor-pointer active:scale-95"
                >
                  <Package size={11} />
                  <span>Move to Parcel</span>
                </button>
              )}
            </div>
          ) : orderType === 'home-delivery' ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-orange-50 text-orange-950 border border-orange-300">
                <Bike size={11} className="text-[#DC0914]" />
                <span>
                  {deliveryCharge > 0 ? `Delivery +₹${deliveryCharge}` : 'Free Delivery'}
                </span>
                <span className="text-[10px] font-black text-[#DC0914]">
                  · #{nextTokenNo}
                </span>
              </div>
              {cartCount > 0 && (
                <button
                  type="button"
                  onClick={() => requestOrderTypeSwitch('take-away')}
                  title="Switch to counter Take-Away Parcel"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-white border border-amber-300 transition cursor-pointer active:scale-95"
                >
                  <Package size={11} />
                  <span>Take Away</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-900 border border-amber-300">
                <Package size={11} className="text-[#DC0914]" />
                <span>
                  {parcelCharge > 0 ? `Parcel +₹${parcelCharge}` : 'Take Away Parcel'}
                </span>
                <span className="text-[10px] font-black text-[#DC0914]">
                  · #{nextTokenNo}
                </span>
              </div>
              {cartCount > 0 && (
                <button
                  type="button"
                  onClick={moveTakeAwayToDineIn}
                  title="Move this Parcel order to a Dine-In Table (removes parcel fee)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border border-emerald-300 transition cursor-pointer active:scale-95"
                >
                  <UtensilsCrossed size={11} />
                  <span>Move to Dine-In</span>
                </button>
              )}
            </div>
          )}
        </div>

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

        {isAddingExtra && addingExtraToken && (
          <div className="bg-gradient-to-r from-rose-100 via-rose-50 to-amber-50 border-b border-rose-200 px-4 py-2 flex items-center justify-between text-xs text-rose-950 font-extrabold shrink-0 animate-fadeSlideUp">
            <span className="flex items-center gap-1.5 truncate">
              <UtensilsCrossed size={13} className="text-[#C81020] shrink-0" />
              <span className="truncate">
                {isUnpaidContinuation
                  ? `Unpaid Token #${addingExtraToken.tokenNo} · Held ₹${formatShortAmount(previousSentSubtotal)}`
                  : `Adding Extra · Token #${addingExtraToken.tokenNo} · Paid ₹${formatShortAmount(paidBefore)}`}
              </span>
            </span>
            <button
              type="button"
              onClick={cancelAddingExtraToToken}
              className="text-[10.5px] bg-white hover:bg-[#C81020] text-[#C81020] hover:text-white border border-rose-300 px-2.5 py-0.5 rounded-full font-extrabold transition active:scale-95 shadow-2xs shrink-0 cursor-pointer"
            >
              Cancel Extra
            </button>
          </div>
        )}

        <div
          className="flex-1 overflow-y-auto px-3.5 pt-3 pb-5 space-y-2.5 bg-gradient-to-b from-[#FFFDFD] via-[#FFF8F9] to-[#FFF1F3]"
          onScroll={() => {
            if (openVariantKey) setOpenVariantKey(null);
          }}
        >
          {isAddingExtra && previousSentItems.length > 0 && (
            <div
              className={`rounded-2xl border px-3 py-2.5 space-y-2 shadow-2xs ${
                isUnpaidContinuation
                  ? 'bg-gradient-to-br from-amber-50/75 via-white to-rose-50/60 border-amber-300/90'
                  : 'bg-white/85 border-[#E5DAC8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                <span className={isUnpaidContinuation ? 'text-amber-950' : 'text-[#6E645A]'}>
                  {isUnpaidContinuation
                    ? `Previous Held Items · Unpaid (${previousSentQty} qty)`
                    : `Already Sent (${previousSentItems.length} item${previousSentItems.length === 1 ? '' : 's'})`}
                </span>
                <span className="tabular-nums text-[#C81020]">
                  ₹{formatShortAmount(previousSentSubtotal)}
                </span>
              </div>
              <div className="space-y-1.5 border-t border-dashed border-[#E6DAC6] pt-2">
                {previousSentItems.map((it) => {
                  const prevImage =
                    (it.itemId && itemMetaMap.get(it.itemId)?.image) ||
                    itemMetaMap.get(it.key.split('__')[0])?.image ||
                    itemImageByNameMap.get(it.name.toLowerCase());
                  return (
                    <div
                      key={it.key}
                      className="flex items-center justify-between gap-2.5 rounded-xl bg-white/90 border border-rose-100/90 px-2 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {isUnpaidContinuation && (
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-rose-50 border border-rose-100 shrink-0 flex items-center justify-center">
                            {prevImage ? (
                              <img
                                src={prevImage}
                                alt={it.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-[10px] font-black text-[#DC0914]">BK</span>
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#1B1717] truncate text-[12px]">
                            {it.qty} × {it.name}
                          </p>
                          {it.variant && !it.key.startsWith('combo__') && (
                            <p className="text-[10px] font-semibold text-[#7D7165] truncate">
                              {it.variant} · ₹{formatShortAmount(it.unitPrice)} each
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="tabular-nums font-black text-[#1B1717] shrink-0 text-[12.5px]">
                        ₹{formatShortAmount(it.unitPrice * it.qty)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isUnpaidContinuation && cart.length > 0 && (
            <div className="flex items-center justify-between px-1 pt-0.5 text-[10.5px] font-black uppercase tracking-wider text-[#DC0914]">
              <span>Newly Added Items ({cartCount} qty)</span>
              <span className="tabular-nums">₹{formatShortAmount(cartSubtotal)}</span>
            </div>
          )}

          {cart.length === 0 ? (
            isUnpaidContinuation ? (
              <div className="rounded-2xl border border-dashed border-rose-200 bg-white/80 py-6 px-4 text-center space-y-1">
                <p className="text-xs font-extrabold text-gray-800">
                  Add extra items from the menu OR tap Pay below to finish Customer Bill
                </p>
                <p className="text-[11px] text-gray-500">
                  Previous held items above are included in the Customer Bill (no Mini Bill).
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center py-20 px-4 animate-fadeSlideUp">
                <div className="w-20 h-20 rounded-3xl bg-white border border-rose-200/70 shadow-md flex items-center justify-center mb-4 relative">
                  <ShoppingCart size={32} className="text-[#DC0914]/80" />
                  <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#DC0914] text-white text-xs font-black flex items-center justify-center shadow-xs">
                    0
                  </span>
                </div>
                <p className="font-black text-gray-800 text-base">
                  {isAddingExtra && addingExtraToken
                    ? `Adding extra to Token #${addingExtraToken.tokenNo}`
                    : 'Your order is empty'}
                </p>
                <p className="text-xs text-gray-500 mt-1 max-w-[240px] leading-relaxed">
                  {isAddingExtra
                    ? 'Tap any dish from the menu grid to add extra items to this running token.'
                    : 'Tap any dish from the menu grid to start building this bill.'}
                </p>
              </div>
            )
          ) : (
            <div
              className={
                itemCols === 2
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch'
                  : 'space-y-2.5'
              }
            >
              {cart.map((c, idx) => {
                const isComboItem = c.key.startsWith('combo__');
                const isVariantItem = !isComboItem && c.variant !== null && c.variant !== undefined;
                const isPopoverOpen = openVariantKey === c.key;
                const openUpward =
                  itemCols === 2
                    ? idx >= Math.floor((cart.length - 1) / 2) * 2 && idx >= 2
                    : idx >= cart.length - 2 && idx > 0;
                const lineTotal = roundCurrency(c.unitPrice * c.qty);
                const meta = itemMetaMap.get(c.itemId || c.key.split('__')[0]);
                const availableVars = meta?.variants || VARIANTS;
                const itemImage = meta?.image;
                const comboId = isComboItem ? c.key.slice('combo__'.length) : '';
                let comboSlides: ComboDeckSlide[] = [];
                if (isComboItem) {
                  comboSlides = comboSlidesById.get(comboId) || [];
                  if (comboSlides.length === 0 && c.variant && c.variant !== 'Combo Offer') {
                    comboSlides = c.variant.split(' + ').map((part) => {
                      const cleanName = part
                        .replace(/^\d+\s*[x×]\s*/i, '')
                        .replace(/\s*\([^)]*\)\s*$/, '')
                        .trim();
                      return {
                        label: part.trim(),
                        image: itemImageByNameMap.get(cleanName.toLowerCase()),
                      };
                    });
                  }
                }

                return (
                  <div
                    key={c.key}
                    onMouseEnter={() => {
                      if (isComboItem) setHoveredComboKey(c.key);
                    }}
                    onMouseLeave={() => {
                      if (!isComboItem) return;
                      setHoveredComboKey((curr) => (curr === c.key ? null : curr));
                    }}
                    className={`group bg-white rounded-2xl border transition-all duration-200 animate-fadeSlideUp relative overflow-visible flex flex-col justify-center ${
                      itemCols === 2 ? 'p-2.5 h-full' : 'p-2.5 sm:p-3'
                    } ${
                      isPopoverOpen
                        ? 'z-30 border-[#DC0914]/50 shadow-[0_8px_24px_rgba(220,9,20,0.12)] ring-1 ring-rose-200'
                        : 'z-10 border-rose-100/90 shadow-[0_3px_12px_rgba(17,24,39,0.05)] hover:border-rose-300/80 hover:shadow-[0_6px_18px_rgba(220,9,20,0.09)]'
                    }`}
                    style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                  >
                    <div className={`flex items-center ${itemCols === 2 ? 'gap-2.5' : 'gap-3'}`}>
                      {/* Item Thumbnail (Stacked Card Deck for Combo items) */}
                      {isComboItem && comboSlides.length > 0 ? (
                        <StackedComboDeck
                          id={`cart-${c.key}`}
                          slides={comboSlides}
                          size={itemCols === 2 ? 'xs' : 'sm'}
                          advanceOffset={comboAdvanceOffset[c.key] || 0}
                          isHovered={hoveredComboKey === c.key}
                          onAdvance={() =>
                            setComboAdvanceOffset((prev) => ({
                              ...prev,
                              [c.key]: (prev[c.key] || 0) + 1,
                            }))
                          }
                        />
                      ) : (
                        <div
                          className={`rounded-xl overflow-hidden bg-gradient-to-br from-rose-50 to-rose-100/70 border border-rose-100 shrink-0 shadow-2xs relative flex items-center justify-center ${
                            itemCols === 2 ? 'w-11 h-11' : 'w-13 h-13 sm:w-14 sm:h-14'
                          }`}
                        >
                          {itemImage ? (
                            <img
                              src={itemImage}
                              alt={c.name}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <span className="text-xs font-black text-[#DC0914]/80 tracking-tight">BK</span>
                          )}
                        </div>
                      )}

                      <div className={`flex-1 min-w-0 ${itemCols === 2 ? 'space-y-1.5' : 'space-y-2'}`}>
                        <div className="flex items-start justify-between gap-1.5">
                          <p
                            className={`font-extrabold text-gray-900 leading-snug break-words flex-1 ${
                              itemCols === 2 ? 'text-[12.5px] line-clamp-2' : 'text-[13.5px]'
                            }`}
                            title={c.name}
                          >
                            {c.name}
                          </p>

                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`font-black text-[#DC0914] tabular-nums ${
                                itemCols === 2 ? 'text-sm' : 'text-[15px]'
                              }`}
                            >
                              ₹{formatShortAmount(lineTotal)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(c.key)}
                              className="w-5.5 h-5.5 rounded-lg text-gray-300 hover:text-[#DC0914] hover:bg-rose-50 flex items-center justify-center transition active:scale-90 cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 size={itemCols === 2 ? 12.5 : 13.5} />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {isComboItem && (c.variant || comboSlides.length > 0) && (() => {
                              const offset = comboAdvanceOffset[c.key] || 0;
                              const activeComboIdx =
                                comboSlides.length > 0
                                  ? (cartSyncTick + offset) % comboSlides.length
                                  : 0;
                              const activeLabel =
                                comboSlides[activeComboIdx]?.label || c.variant || 'Combo';
                              return (
                                <div
                                  className="flex items-center gap-1.5 min-w-0 flex-1"
                                  title={c.variant || activeLabel}
                                >
                                  <span className="text-[10px] font-bold text-[#DC0914] bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-full shrink-0">
                                    Combo
                                  </span>
                                  <div className="min-w-0 flex-1 overflow-hidden">
                                    <AnimatePresence mode="wait" initial={false}>
                                      <motion.span
                                        key={`${c.key}-${activeComboIdx}`}
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -4 }}
                                        transition={{ duration: 0.22, ease: 'easeOut' }}
                                        className="block text-[10.5px] font-bold text-gray-700 truncate"
                                      >
                                        {activeLabel}
                                      </motion.span>
                                    </AnimatePresence>
                                  </div>
                                </div>
                              );
                            })()}
                            {isVariantItem && (() => {
                              const ActiveVarIcon = getVariantIconComponent(
                                c.variant || '',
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
                                    className={`flex items-center gap-1 font-bold rounded-full border transition active:scale-95 whitespace-nowrap cursor-pointer ${
                                      itemCols === 2 ? 'text-[10px] px-2 py-0.5' : 'text-[11px] px-2.5 py-0.5'
                                    } ${
                                      isPopoverOpen
                                        ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                        : 'text-gray-800 bg-[#FFF1F2] hover:bg-[#FFE4E8] border-rose-200/80'
                                    }`}
                                    title="Change flavor / variant"
                                  >
                                    <ActiveVarIcon
                                      size={itemCols === 2 ? 10 : 11}
                                      strokeWidth={2.4}
                                      className={isPopoverOpen ? 'text-white' : 'text-[#DC0914]'}
                                    />
                                    <span>{c.variant}</span>
                                    <ChevronDown
                                      size={itemCols === 2 ? 10 : 11}
                                      strokeWidth={2.6}
                                      className={`transition-transform duration-200 ${
                                        isPopoverOpen ? 'rotate-180 text-white' : 'text-rose-500'
                                      }`}
                                    />
                                  </button>

                                  {isPopoverOpen && (
                                    <div
                                      className={`absolute left-0 min-w-[128px] bg-white border border-rose-200 rounded-xl shadow-2xl z-50 overflow-hidden py-0.5 animate-fadeSlideUp divide-y divide-rose-50 ${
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
                                            className={`w-full text-left px-2.5 py-1.5 text-[11px] transition flex items-center justify-between gap-2 cursor-pointer ${
                                              isSelected
                                                ? 'bg-rose-50 text-[#DC0914] font-black'
                                                : 'text-gray-800 hover:bg-rose-50/60 hover:text-[#DC0914] font-semibold'
                                            }`}
                                          >
                                            <span className="flex items-center gap-1.5 truncate">
                                              <OptIcon
                                                size={12}
                                                strokeWidth={2.3}
                                                className={isSelected ? 'text-[#DC0914]' : 'text-gray-500'}
                                              />
                                              <span className="truncate">{v}</span>
                                            </span>
                                            {isSelected && (
                                              <Check size={12} className="text-[#DC0914] shrink-0" strokeWidth={2.8} />
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            <span
                              className={`text-gray-500 font-semibold whitespace-nowrap tabular-nums ${
                                itemCols === 2 ? 'text-[10.5px]' : 'text-[11px]'
                              }`}
                            >
                              {isVariantItem ? '· ' : ''}₹{formatShortAmount(c.unitPrice)}
                              {itemCols === 1 ? ' each' : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5 bg-white rounded-full p-0.5 border border-gray-200/90 shadow-2xs shrink-0">
                            <button
                              type="button"
                              onClick={() => updateQty(c.key, c.qty - 1)}
                              className={`rounded-full bg-white hover:bg-rose-50 text-gray-700 hover:text-[#DC0914] font-extrabold flex items-center justify-center transition active:scale-90 border border-gray-200/80 cursor-pointer ${
                                itemCols === 2 ? 'w-5.5 h-5.5' : 'w-6.5 h-6.5'
                              }`}
                              title="Decrease quantity"
                            >
                              <Minus size={itemCols === 2 ? 11 : 12} strokeWidth={3} />
                            </button>
                            <span
                              className={`text-center font-black text-gray-900 tabular-nums ${
                                itemCols === 2 ? 'w-5.5 text-[11.5px]' : 'w-7 text-xs'
                              }`}
                            >
                              {c.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(c.key, c.qty + 1)}
                              className={`rounded-full bg-gradient-to-br from-[#FF2030] to-[#C80815] hover:from-[#DC0914] hover:to-[#A50610] text-white font-extrabold flex items-center justify-center transition active:scale-90 shadow-[0_2px_6px_rgba(220,9,20,0.3)] cursor-pointer ${
                                itemCols === 2 ? 'w-5.5 h-5.5' : 'w-6.5 h-6.5'
                              }`}
                              title="Increase quantity"
                            >
                              <Plus size={itemCols === 2 ? 11 : 12} strokeWidth={3} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {canSubmitOrder && (
          <div className="border-t border-rose-200/70 px-3.5 sm:px-4 pt-3 pb-3 space-y-2.5 bg-gradient-to-b from-[#FFF5F7] via-[#FFF9FA] to-[#FFF1F4] shadow-[0_-10px_28px_rgba(24,10,14,0.06)] shrink-0 relative z-40">
            {/* Soft rose curved wave backdrop inside checkout area (clipped independently so popovers stay unclipped) */}
            <div className="pointer-events-none select-none absolute inset-0 overflow-hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 560 320"
                preserveAspectRatio="none"
                className="w-full h-full opacity-55"
              >
                <path
                  d="M0,42 C140,85 260,5 420,52 C485,72 530,55 560,38 L560,320 L0,320 Z"
                  fill="#FFE4E8"
                  fillOpacity="0.45"
                />
                <path
                  d="M0,210 C150,155 310,255 560,175 L560,320 L0,320 Z"
                  fill="#FECDD3"
                  fillOpacity="0.3"
                />
              </svg>
            </div>

            <button
              type="button"
              onClick={() => setShowCheckoutDetails((v) => !v)}
              title={
                showCheckoutDetails
                  ? 'Collapse payment & customer details to show more items'
                  : 'Expand payment & customer details'
              }
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-3.5 py-0.5 rounded-full bg-white hover:bg-rose-50 text-gray-800 hover:text-[#DC0914] border border-rose-200/80 hover:border-rose-300 shadow-[0_2px_8px_rgba(17,24,39,0.08)] text-[10.5px] font-extrabold transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer"
            >
              {showCheckoutDetails ? (
                <>
                  <ChevronDown size={13} strokeWidth={2.8} className="text-[#DC0914]" />
                  <span>Hide Details</span>
                </>
              ) : (
                <>
                  <ChevronUp size={13} strokeWidth={2.8} className="text-[#DC0914]" />
                  <span>Show Details</span>
                </>
              )}
            </button>

            {showCheckoutDetails ? (
              <div className="relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch">
                {/* ── Left Column: Customer Details + Payment Mode ── */}
                <div className="min-w-0 bg-white/95 rounded-t-2xl rounded-br-2xl rounded-bl-none border border-rose-100/90 p-2.5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] flex flex-col justify-between gap-2.5">
                  {/* Customer Details */}
                  <div className="space-y-1.5 relative z-[60]" ref={containerRef}>
                    <div className="flex items-center justify-between gap-1.5 min-h-[22px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User size={12.5} className="text-[#DC0914] shrink-0" />
                        <span className="text-[10.5px] font-black uppercase tracking-wider text-gray-800 truncate">
                          Customer Details
                        </span>
                      </div>
                      {(customerPhone || customerName) && (
                        <button
                          type="button"
                          onClick={handleClearCustomer}
                          className="text-[10px] font-bold text-[#DC0914]/80 hover:text-[#DC0914] flex items-center gap-0.5 transition cursor-pointer"
                        >
                          <X size={10.5} />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="relative">
                        <div className="relative flex items-center">
                          <Phone
                            size={12.5}
                            className="absolute left-3 text-[#DC0914] pointer-events-none shrink-0"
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
                            className={`w-full h-[34px] text-xs border rounded-full pl-8 pr-3 outline-none transition bg-white font-semibold shadow-2xs ${
                              isNameMismatch
                                ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
                                : 'border-gray-200/90 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100'
                            }`}
                          />
                        </div>

                        {activeDropdown === 'phone' && phoneFilteredCustomers.length > 0 && (
                          <div className="absolute left-0 w-[260px] bottom-full mb-2 bg-white border border-rose-200 rounded-xl shadow-[0_14px_34px_rgba(24,10,14,0.2)] z-[70] max-h-48 overflow-y-auto divide-y divide-gray-100">
                            <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-rose-50/80 flex items-center justify-between border-b border-rose-100 sticky top-0">
                              <span>Saved ({phoneFilteredCustomers.length})</span>
                              <span className="text-[9px] text-[#DC0914] font-semibold">↑↓ Enter</span>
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
                                      ? 'bg-rose-50 border-l-4 border-[#DC0914] text-[#DC0914] font-bold'
                                      : 'hover:bg-rose-50/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                                        isSelected ? 'bg-[#DC0914] text-white' : 'bg-rose-50 text-[#DC0914]'
                                      }`}
                                    >
                                      <Phone size={11} />
                                    </div>
                                    <span
                                      className={`text-xs truncate ${
                                        isSelected ? 'font-extrabold text-[#DC0914]' : 'font-bold text-gray-900'
                                      }`}
                                    >
                                      {cust.heldBill && cust.name
                                        ? `${cust.phone} · ${cust.name}`
                                        : cust.phone || 'No Phone'}
                                    </span>
                                  </div>
                                  {cust.heldBill ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-black truncate max-w-[125px]">
                                      Hold · {cust.heldBill.tableName}
                                    </span>
                                  ) : cust.name ? (
                                    <span
                                      className={`text-[11px] px-2 py-0.5 rounded-md truncate max-w-[100px] transition ${
                                        isSelected ? 'bg-[#DC0914] text-white font-bold' : 'bg-gray-100 text-gray-600'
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

                      <div className="relative">
                        <div className="relative flex items-center">
                          <User
                            size={12.5}
                            className="absolute left-3 text-[#DC0914] pointer-events-none shrink-0"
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
                            className={`w-full h-[34px] text-xs border rounded-full pl-8 pr-3 outline-none transition bg-white font-semibold shadow-2xs ${
                              isNameMismatch
                                ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100 ring-2 ring-red-100'
                                : 'border-gray-200/90 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100'
                            }`}
                          />
                        </div>

                        {activeDropdown === 'name' && nameFilteredCustomers.length > 0 && (
                          <div className="absolute left-0 w-[260px] bottom-full mb-2 bg-white border border-rose-200 rounded-xl shadow-[0_14px_34px_rgba(24,10,14,0.2)] z-[70] max-h-48 overflow-y-auto divide-y divide-gray-100">
                            <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-rose-50/80 flex items-center justify-between border-b border-rose-100 sticky top-0">
                              <span>Matching ({nameFilteredCustomers.length})</span>
                              <span className="text-[9px] text-[#DC0914] font-semibold">↑↓ Enter</span>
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
                                      ? 'bg-rose-50 border-l-4 border-[#DC0914] text-[#DC0914] font-bold'
                                      : 'hover:bg-rose-50/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                                        isSelected ? 'bg-[#DC0914] text-white' : 'bg-rose-50 text-[#DC0914]'
                                      }`}
                                    >
                                      <User size={11} />
                                    </div>
                                    <span
                                      className={`text-xs truncate ${
                                        isSelected ? 'font-extrabold text-[#DC0914]' : 'font-bold text-gray-900'
                                      }`}
                                    >
                                      {cust.name || 'No Name'}
                                    </span>
                                  </div>
                                  {cust.heldBill ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-black truncate max-w-[125px]">
                                      Hold · {cust.heldBill.tableName}
                                    </span>
                                  ) : cust.phone ? (
                                    <span
                                      className={`text-[11px] px-2 py-0.5 rounded-md truncate max-w-[100px] transition ${
                                        isSelected ? 'bg-[#DC0914] text-white font-bold' : 'bg-gray-100 text-gray-600'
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

                      {orderType === 'home-delivery' && (
                        <div className="relative flex items-center animate-fadeSlideUp">
                          <MapPin
                            size={12.5}
                            className="absolute left-3 text-[#DC0914] pointer-events-none shrink-0"
                          />
                          <input
                            type="text"
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Delivery Address / Landmark"
                            className="w-full h-[34px] text-xs border border-orange-200 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 rounded-full pl-8 pr-3 outline-none transition bg-orange-50/40 font-semibold shadow-2xs"
                          />
                        </div>
                      )}
                    </div>

                    {isNameMismatch && existingCustomerForPhone && (
                      <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2 font-semibold animate-fadeSlideUp">
                        <AlertCircle size={14} className="shrink-0 text-red-500 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="leading-tight text-[10.5px]">
                            Phone <span className="font-bold">{customerPhone}</span> belongs to{' '}
                            <span className="font-bold underline">{existingCustomerForPhone.name}</span>.
                          </p>
                          <button
                            type="button"
                            onClick={() => setCustomerName(existingCustomerForPhone.name)}
                            className="mt-1 text-[10px] text-red-700 hover:text-white bg-white hover:bg-red-600 border border-red-300 px-2 py-0.5 rounded-md font-bold transition shadow-2xs"
                          >
                            Use &quot;{existingCustomerForPhone.name}&quot;
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Payment Mode */}
                  <div className="pt-2 border-t border-rose-100/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5 min-h-[24px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <CreditCard size={12.5} className="text-[#DC0914] shrink-0" />
                        <span className="text-[10.5px] font-black uppercase tracking-wider text-gray-800 truncate">
                          Payment Mode
                        </span>
                      </div>

                      {isSplitMode ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={handleQuickHalfSplit}
                            title="Split total 50/50 between Cash and UPI"
                            className="h-[22px] text-[10px] font-extrabold bg-[#ECFDF5] hover:bg-emerald-600 hover:text-white text-emerald-700 border border-emerald-200 px-2 rounded-full transition active:scale-95 shadow-2xs cursor-pointer"
                          >
                            50 / 50
                          </button>
                          {(cashAmount !== '' || upiAmount !== '') && (
                            <button
                              type="button"
                              onClick={handleClearSplit}
                              title="Clear split amounts"
                              className="w-[22px] h-[22px] rounded-full bg-white hover:bg-rose-50 text-gray-500 hover:text-[#DC0914] border border-gray-200 flex items-center justify-center transition active:scale-95 cursor-pointer"
                            >
                              <RotateCcw size={10.5} />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="h-[22px] inline-flex items-center text-[9.5px] font-extrabold bg-rose-50 text-[#DC0914] border border-rose-200/80 px-2 rounded-full">
                          {paymentMode}
                        </span>
                      )}
                    </div>

                    {/* 3-Column Payment Method Row (Cash, UPI, Cash + UPI) */}
                    <div className="grid grid-cols-3 gap-1.5 items-center">
                      {displayPaymentModes.slice(0, 3).map((m) => {
                        const isActive = paymentMode === m;
                        const isBothBtn = m === SPLIT_PAYMENT_MODE;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleSelectPaymentMode(m)}
                            className={`h-[34px] px-2 rounded-full text-[11px] font-extrabold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 border cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-r from-[#D90B16] to-[#9E0610] text-white border-[#9E0610] shadow-[0_4px_10px_rgba(209,10,21,0.28)]'
                                : 'bg-white text-gray-800 border-gray-200/90 hover:border-rose-300 hover:bg-rose-50/40 shadow-2xs'
                            }`}
                          >
                            {m === 'Cash' && (
                              <Banknote
                                size={13}
                                className={`shrink-0 ${isActive ? 'text-white' : 'text-emerald-600'}`}
                              />
                            )}
                            {m === 'UPI' && (
                              <Smartphone
                                size={13}
                                className={`shrink-0 ${isActive ? 'text-white' : 'text-gray-700'}`}
                              />
                            )}
                            {m === 'Card' && (
                              <CreditCard
                                size={13}
                                className={`shrink-0 ${isActive ? 'text-white' : 'text-indigo-600'}`}
                              />
                            )}
                            {isBothBtn && (
                              <span
                                className={`flex items-center -space-x-1 shrink-0 ${
                                  isActive ? 'text-amber-300' : 'text-[#DC0914]'
                                }`}
                              >
                                <Banknote size={11.5} />
                                <Smartphone size={11.5} />
                              </span>
                            )}
                            <span>{m}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Expandable Split Cash + UPI Inputs */}
                    {isSplitMode && (
                      <div className="pt-1.5 border-t border-dashed border-rose-200/80 space-y-1.5 animate-fadeSlideUp">
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="relative flex items-center">
                            <span className="absolute left-2.5 w-4.5 h-4.5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center pointer-events-none">
                              <Banknote size={10} />
                            </span>
                            <input
                              ref={cashInputRef}
                              type="text"
                              inputMode="decimal"
                              value={cashAmount}
                              onChange={(e) => handleSplitAmountChange('cash', e.target.value)}
                              placeholder="Cash"
                              aria-label="Cash paid amount"
                              className={`w-full h-[32px] pl-8 pr-2.5 text-xs font-black tabular-nums rounded-full border bg-white outline-none transition ${
                                splitWarning
                                  ? 'border-red-400 focus:border-red-500 ring-1 ring-red-100 text-red-700'
                                  : 'border-gray-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 text-gray-900'
                              }`}
                            />
                          </div>

                          <div className="relative flex items-center">
                            <span className="absolute left-2.5 inline-flex items-center gap-0.5 text-[11px] font-black text-blue-600 pointer-events-none">
                              ₹
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={upiAmount}
                              onChange={(e) => handleSplitAmountChange('upi', e.target.value)}
                              placeholder="UPI"
                              aria-label="UPI transfer amount"
                              className={`w-full h-[32px] pl-6 pr-2.5 text-xs font-black tabular-nums rounded-full border bg-white outline-none transition ${
                                splitWarning
                                  ? 'border-red-400 focus:border-red-500 ring-1 ring-red-100 text-red-700'
                                  : 'border-blue-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-gray-900'
                              }`}
                            />
                          </div>
                        </div>

                        {splitWarning ? (
                          <div className="h-[28px] flex items-center gap-1 text-[10px] font-extrabold text-red-700 bg-red-50 border border-red-200 rounded-full px-2.5 truncate animate-fadeSlideUp">
                            <AlertCircle size={11} className="shrink-0 text-red-600" />
                            <span className="truncate">{splitWarning}</span>
                          </div>
                        ) : cashAmount === '' && upiAmount === '' ? (
                          <div className="h-[28px] flex items-center justify-between text-[10px] font-semibold text-gray-600 bg-rose-50/70 border border-rose-200/70 rounded-full px-2.5">
                            <span>Auto-splits</span>
                            <span className="font-extrabold text-[#DC0914] tabular-nums">
                              Max ₹{formatShortAmount(chargeTotal)}
                            </span>
                          </div>
                        ) : requiresBothPositive && (parsedCash === 0 || parsedUpi === 0) ? (
                          <div className="h-[28px] flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-300 rounded-full px-2.5 truncate">
                            <AlertCircle size={11} className="shrink-0 text-amber-700" />
                            <span className="truncate">Enter &gt; ₹0 in both</span>
                          </div>
                        ) : splitSumMatches ? (
                          <div className="h-[28px] flex items-center justify-between text-[10.5px] font-extrabold text-emerald-700 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full px-2.5">
                            <span className="flex items-center gap-1 truncate">
                              <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                              <span className="truncate">
                                ₹{formatShortAmount(parsedCash)} + ₹{formatShortAmount(parsedUpi)}
                              </span>
                            </span>
                            <span className="text-emerald-700 tabular-nums shrink-0">
                              = ₹{formatShortAmount(chargeTotal)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>

                {/* ── Right Column: Discount Card + Total Summary Card ── */}
                <div className="min-w-0 flex flex-col gap-2.5">
                  <div className="min-w-0 rounded-2xl bg-white/95 border border-rose-100/90 p-2.5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-1.5 min-h-[24px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Tag size={12.5} className="text-[#DC0914] shrink-0" />
                        <span className="text-[10.5px] font-black uppercase tracking-wider text-gray-800 truncate">
                          Discount
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <div className="inline-flex rounded-full bg-gray-100 border border-gray-200/90 p-0.5">
                          {(
                            [
                              { id: 'amount', label: '₹ Flat' },
                              { id: 'percent', label: '% Off' },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleSwitchDiscountMode(m.id)}
                              className={`h-[20px] px-2 rounded-full text-[10px] font-extrabold transition cursor-pointer inline-flex items-center ${
                                discountMode === m.id
                                  ? 'bg-gradient-to-r from-[#E10914] to-[#B90611] text-white shadow-2xs'
                                  : 'text-gray-600 hover:text-gray-900'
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
                            className="w-[22px] h-[22px] rounded-full bg-white hover:bg-rose-50 text-gray-400 hover:text-[#DC0914] border border-gray-200 flex items-center justify-center transition cursor-pointer"
                          >
                            <X size={10.5} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="relative w-full">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-gray-400 pointer-events-none">
                        {discountMode === 'percent' ? <Percent size={11.5} /> : '₹'}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={discountRaw}
                        onChange={(e) => handleDiscountValueChange(e.target.value)}
                        placeholder="0"
                        aria-label="Order discount value"
                        className={`w-full h-[34px] pl-7 pr-3 text-xs font-extrabold rounded-full border bg-gray-50/70 focus:bg-white outline-none transition tabular-nums ${
                          hasDiscount
                            ? 'border-rose-300 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 text-gray-900'
                            : 'border-gray-200/90 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 text-gray-900'
                        }`}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(discountMode === 'percent' ? [5, 10, 15, 20] : [10, 20, 50, 100]).map(
                        (preset) => {
                          const isDisabled = discountMode === 'amount' && preset > combinedSubtotal;
                          const isSelected = discountRaw === String(preset) && hasDiscount;
                          return (
                            <button
                              key={preset}
                              type="button"
                              disabled={isDisabled}
                              onClick={() => handleQuickDiscountSelect(preset)}
                              className={`h-[30px] px-1 rounded-full text-[10.5px] font-extrabold border transition whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-gradient-to-r from-[#E10914] to-[#C80815] text-white border-[#C80815] shadow-[0_3px_8px_rgba(220,9,20,0.28)]'
                                  : 'bg-white hover:bg-rose-50 text-gray-800 border-gray-200/90'
                              }`}
                            >
                              {discountMode === 'percent' ? `${preset}%` : `₹${preset}`}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-h-0">{subtotalSummaryCard}</div>
                </div>
              </div>

              {/* Bottom Row: Card tucked seamlessly inside left card tab with concave corner curve + Proceed to Bill */}
              <div className="relative z-20 grid grid-cols-[120px_1fr] sm:grid-cols-[136px_1fr] gap-2 items-center">
                <div className="bg-white/95 border-x border-b border-rose-100/90 rounded-b-2xl px-2.5 pb-2.5 pt-[9px] -mt-[2px] relative z-20">
                  {/* Smooth concave fillet connecting Card tab to bottom of Payment Mode card */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="pointer-events-none select-none absolute -right-4 top-0 w-4 h-4"
                  >
                    <path d="M0,0 L16,0 A16,16 0 0,0 0,16 Z" fill="#FFFFFF" fillOpacity="0.95" />
                    <path
                      d="M16,0.5 A15.5,15.5 0 0,0 0.5,16"
                      fill="none"
                      stroke="#FFE4E8"
                      strokeWidth="1"
                    />
                  </svg>
                  {(() => {
                    const m = displayPaymentModes[3];
                    const isActive = paymentMode === m;
                    return (
                      <button
                        type="button"
                        onClick={() => handleSelectPaymentMode(m)}
                        className={`w-full h-[34px] px-2.5 rounded-full text-[11px] font-extrabold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 border cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-[#D90B16] to-[#9E0610] text-white border-[#9E0610] shadow-[0_4px_10px_rgba(209,10,21,0.28)]'
                            : 'bg-white text-gray-800 border-gray-200/90 hover:border-rose-300 hover:bg-rose-50/40 shadow-2xs'
                        }`}
                      >
                        <CreditCard
                          size={13}
                          className={`shrink-0 ${isActive ? 'text-white' : 'text-indigo-600'}`}
                        />
                        <span>{m}</span>
                      </button>
                    );
                  })()}
                </div>
                <div className="pt-1.5">{renderProceedButton(true)}</div>
              </div>
              {renderDineInHoldActions()}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCheckoutDetails(true)}
                className="relative z-10 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white hover:bg-rose-50/60 border border-rose-200/80 transition text-left animate-fadeSlideUp cursor-pointer shadow-2xs"
                title="Click to expand customer & payment options"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-gray-900 truncate">
                    {customerName || customerPhone || 'Walk-in'}
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#DC0914] shrink-0">
                    {isSplitMode && splitSumMatches
                      ? `Cash ₹${formatShortAmount(parsedCash)} + UPI ₹${formatShortAmount(parsedUpi)}`
                      : paymentMode}
                  </span>
                  {hasDiscount && (
                    <span className="text-[10px] font-extrabold text-emerald-700 bg-[#ECFDF5] border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">
                      -₹{formatShortAmount(effectiveDiscountSummary.amount)}
                    </span>
                  )}
                  {(isNameMismatch || !isSplitValid) && (
                    <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-full shrink-0">
                      Action needed
                    </span>
                  )}
                </div>
                <span className="text-xs font-black text-[#DC0914] tabular-nums shrink-0">
                  {isAddingExtra ? 'Due ' : 'Total '}₹{formatShortAmount(chargeTotal)}
                </span>
              </button>
            )}

            {!showCheckoutDetails && (
              <div className="relative z-10 space-y-2">
                {renderProceedButton(false)}
                {renderDineInHoldActions()}
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}

