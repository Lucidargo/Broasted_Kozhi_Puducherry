import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  Printer,
  Trash2,
  X,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  GitBranch,
  Menu,
  Package,
  Bike,
  Zap,
  Eye,
  ArrowRight,
  Ticket,
  UtensilsCrossed,
  Timer,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import StackedComboDeck, { type ComboDeckSlide } from '../StackedComboDeck';
import {
  TakeawayBagIllustration,
  DeliveryScooterIllustration,
} from './ParcelDeliveryArtwork';
import friedChickenPlatter from '../../assets/products/fried_chicken/fried_chicken_2pcs.jpg';
import { useSyncedComboTick } from '../../utils/comboSyncTick';
import {
  PAYMENT_MODES,
  SPLIT_PAYMENT_MODE,
  calculateDiscount,
  formatShortAmount,
  roundCurrency,
} from '../../utils/paymentUtils';
import { getNextTokenNo } from '../../utils/invoiceUtils';
import {
  getHeldBillPaidAmount,
  getHeldBillRounds,
  getHeldBillSentItems,
  mergeCartItems,
} from '../../utils/tokenOrderUtils';
import type {
  DiscountDraft,
  HeldTableBill,
  Order,
  TokenFilterMode,
} from '../../types/billing';

interface TokenizationPageProps {
  activeFilter: TokenFilterMode;
  setActiveFilter: (filter: TokenFilterMode) => void;
  onViewOrder: (order: Order) => void;
  onNavigateToBilling: () => void;
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

function isSameToday(isoDate: string, ref: Date): boolean {
  const d = new Date(isoDate);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

function getElapsedTimerMeta(startIso: string | undefined, nowMs: number) {
  const parsed = startIso ? new Date(startIso).getTime() : NaN;
  const totalSec = Number.isFinite(parsed)
    ? Math.max(0, Math.floor((nowMs - parsed) / 1000))
    : 0;
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const formatted = `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  const tone =
    totalSec >= 2700
      ? 'bg-rose-50 text-[#C81020] border-rose-200'
      : totalSec >= 1200
      ? 'bg-amber-50 text-amber-900 border-amber-300'
      : 'bg-emerald-50/90 text-emerald-800 border-emerald-200';
  const dotClass =
    totalSec >= 2700
      ? 'bg-[#C81020]'
      : totalSec >= 1200
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  return { formatted, tone, dotClass };
}

const FILTER_OPTIONS: { id: TokenFilterMode; label: string }[] = [
  { id: 'all', label: 'All Open' },
  { id: 'paid', label: 'Paid / Part Paid' },
  { id: 'not-paid', label: 'Unpaid / Due' },
  { id: 'closed', label: 'Closed Today' },
];

export default function TokenizationPage({
  activeFilter,
  setActiveFilter,
  onViewOrder,
  onNavigateToBilling,
  onToggleSidebar,
}: TokenizationPageProps) {
  const {
    categories,
    comboOffers,
    heldBills,
    orders,
    storeSettings,
    parcelConfig,
    updateParcelConfig,
    deleteHeldBill,
    settleBalanceOnOpenToken,
    collectPayAndCloseDineInToken,
    closeSettledDineInToken,
    startAddingExtraToToken,
    startNewPosDineInToken,
    startNewPosTakeAwayOrder,
    startNewPosHomeDeliveryOrder,
  } = useBilling();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { itemImageByIdMap, itemImageByNameMap } = useMemo(() => {
    const byId = new Map<string, string>();
    const byName = new Map<string, string>();
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((it) => {
        if (it.image) {
          byId.set(it.id, it.image);
          byName.set(it.name.toLowerCase(), it.image);
        }
      });
    });
    return { itemImageByIdMap: byId, itemImageByNameMap: byName };
  }, [categories]);

  const comboSlidesById = useMemo(() => {
    const map = new Map<string, ComboDeckSlide[]>();
    (comboOffers || []).forEach((offer) => {
      map.set(
        offer.id,
        (offer.items || []).map((it) => ({
          label: `${it.qty}× ${it.name}`,
          image:
            (it.itemId && itemImageByIdMap.get(it.itemId)) ||
            itemImageByNameMap.get(it.name.toLowerCase()),
        }))
      );
    });
    return map;
  }, [comboOffers, itemImageByIdMap, itemImageByNameMap]);

  const [hoveredComboKey, setHoveredComboKey] = useState<string | null>(null);
  const [comboAdvanceOffset, setComboAdvanceOffset] = useState<Record<string, number>>({});
  const tokenComboSyncTick = useSyncedComboTick();

  const curr = storeSettings?.currencySymbol || '₹';

  const [simMode, setSimMode] = useState<'take-away' | 'home-delivery'>('take-away');
  const [simQty, setSimQty] = useState(1);
  const [simSubtotal, setSimSubtotal] = useState(199);
  const simParcelFee =
    (simMode === 'take-away' || Boolean(parcelConfig.deliveryIncludeParcel)) && parcelConfig.enabled
      ? simQty <= 1
        ? parcelConfig.singleItemCharge
        : parcelConfig.multiItemCharge
      : 0;
  const freeThreshold = Number(parcelConfig.freeDeliveryAbove || 0);
  const simIsFreeDelivery =
    simMode === 'home-delivery' && freeThreshold > 0 && simSubtotal >= freeThreshold;
  const simDeliveryFee =
    simMode === 'home-delivery' && parcelConfig.deliveryEnabled !== false && !simIsFreeDelivery
      ? Number(parcelConfig.homeDeliveryCharge ?? 30)
      : 0;
  const simTotal = roundCurrency(simSubtotal + simParcelFee + simDeliveryFee);

  const [selectedId, setSelectedId] = useState<string | null>(
    () => heldBills[0]?.id ?? null
  );

  const [tokenSearch, setTokenSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showFlowModal, setShowFlowModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Payment mode & discount state for settling open tokens
  const [payMode, setPayMode] = useState<string>('Cash');
  const [splitSource, setSplitSource] = useState<'cash' | 'upi' | null>(null);
  const [splitInputVal, setSplitInputVal] = useState<string>('');
  const [discountDraft, setDiscountDraft] = useState<DiscountDraft>({
    type: 'amount',
    value: '',
  });

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const nextTokenNo = useMemo(() => getNextTokenNo(orders, heldBills), [orders, heldBills]);

  // Selected open token resolved cleanly during render
  const selectedToken: HeldTableBill | null = useMemo(() => {
    if (selectedId) {
      const found = heldBills.find((h) => h.id === selectedId);
      if (found) return found;
    }
    return heldBills[0] || null;
  }, [heldBills, selectedId]);

  // Enrich Open Tokens
  const enrichedOpenTokens = useMemo(() => {
    return heldBills.map((held) => {
      const rounds = getHeldBillRounds(held);
      const sentItems = getHeldBillSentItems(held);
      const subtotal = roundCurrency(
        sentItems.reduce((s, it) => s + it.unitPrice * it.qty, 0)
      );
      const disc = calculateDiscount(subtotal, held.discount);
      const total = disc.netTotal;
      const paidAmt = roundCurrency(getHeldBillPaidAmount(held));
      const dueAmt = Math.max(0, roundCurrency(total - paidAmt));
      const totalQty = sentItems.reduce((s, it) => s + it.qty, 0);

      const statusLabel =
        paidAmt > 0 && dueAmt <= 0
          ? 'PAID · eating'
          : paidAmt > 0 && dueAmt > 0
          ? 'PART PAID · eating'
          : 'UNPAID · eating';

      return {
        held,
        rounds,
        sentItems,
        subtotal,
        disc,
        total,
        paidAmt,
        dueAmt,
        totalQty,
        statusLabel,
      };
    });
  }, [heldBills]);

  const closedTodayOrders = useMemo(() => {
    const ref = new Date();
    return (orders || []).filter(
      (o) =>
        isSameToday(o.date, ref) &&
        o.orderType !== 'take-away' &&
        o.status === 'CLOSED'
    );
  }, [orders]);

  const filteredOpenTokens = useMemo(() => {
    const q = tokenSearch.trim().toLowerCase();
    return enrichedOpenTokens.filter((row) => {
      if (activeFilter === 'closed') return false;
      if (activeFilter === 'paid' && row.paidAmt <= 0) return false;
      if (activeFilter === 'not-paid' && row.dueAmt <= 0) return false;
      if (!q) return true;
      return (
        String(row.held.tokenNo).includes(q) ||
        (row.held.customerName || '').toLowerCase().includes(q) ||
        (row.held.customerPhone || '').toLowerCase().includes(q) ||
        row.sentItems.some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [enrichedOpenTokens, activeFilter, tokenSearch]);

  const filteredClosedOrders = useMemo(() => {
    const q = tokenSearch.trim().toLowerCase();
    return closedTodayOrders.filter((ord) => {
      if (!q) return true;
      return (
        String(ord.tokenNo || '').includes(q) ||
        String(ord.invoiceNo).toLowerCase().includes(q) ||
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.items || []).some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [closedTodayOrders, tokenSearch]);

  // Selected token computed state
  const selectedRow = useMemo(
    () =>
      selectedToken
        ? enrichedOpenTokens.find((r) => r.held.id === selectedToken.id) || null
        : null,
    [selectedToken, enrichedOpenTokens]
  );

  const activeDiscDraft: DiscountDraft =
    discountDraft.value !== ''
      ? discountDraft
      : selectedRow?.held.discount || { type: 'amount', value: '' };

  const previewBalance = selectedRow ? selectedRow.dueAmt : 0;
  const splitTargetAmount = previewBalance;

  const { cashAmtStr, upiAmtStr } = useMemo(() => {
    if (splitTargetAmount <= 0 || !splitSource || splitInputVal === '') {
      return { cashAmtStr: '', upiAmtStr: '' };
    }
    const maxAllowed = roundCurrency(splitTargetAmount);
    const num = splitInputVal === '0.' ? 0 : parseFloat(splitInputVal);
    if (!Number.isFinite(num)) return { cashAmtStr: '', upiAmtStr: '' };
    const clamped = num > maxAllowed ? maxAllowed : num;
    const rem = formatShortAmount(Math.max(0, roundCurrency(maxAllowed - clamped)));
    return splitSource === 'cash'
      ? {
          cashAmtStr: num > maxAllowed ? formatShortAmount(maxAllowed) : splitInputVal,
          upiAmtStr: rem,
        }
      : {
          cashAmtStr: rem,
          upiAmtStr: num > maxAllowed ? formatShortAmount(maxAllowed) : splitInputVal,
        };
  }, [splitTargetAmount, splitSource, splitInputVal]);

  const parsedCash = cashAmtStr === '' ? 0 : parseFloat(cashAmtStr) || 0;
  const parsedUpi = upiAmtStr === '' ? 0 : parseFloat(upiAmtStr) || 0;
  const isSplitValid =
    payMode !== SPLIT_PAYMENT_MODE ||
    splitTargetAmount <= 0 ||
    (cashAmtStr !== '' &&
      Math.abs(roundCurrency(parsedCash + parsedUpi) - roundCurrency(splitTargetAmount)) < 0.01 &&
      (splitTargetAmount <= 1 || (parsedCash > 0 && parsedUpi > 0)));

  const buildPaymentSplit = () =>
    payMode === SPLIT_PAYMENT_MODE
      ? { cash: roundCurrency(parsedCash), upi: roundCurrency(parsedUpi) }
      : null;

  const resetDraftState = () => {
    setSplitSource(null);
    setSplitInputVal('');
  };

  const handleSelectOpenToken = (held: HeldTableBill) => {
    setSelectedId(held.id);
    resetDraftState();
    setPayMode(held.paymentMode || 'Cash');
    setDiscountDraft(held.discount || { type: 'amount', value: '' });
  };

  const handleStartNewToken = () => {
    onNavigateToBilling();
    startNewPosDineInToken();
  };

  const handlePayExtraBalanceNow = () => {
    if (!selectedRow || selectedRow.dueAmt <= 0 || !isSplitValid) return;
    const res = settleBalanceOnOpenToken(selectedRow.held.id, {
      paymentMode: payMode,
      paymentSplit: buildPaymentSplit(),
      discount: activeDiscDraft.value !== '' ? activeDiscDraft : undefined,
    });
    if (!res) return;
    setSplitSource(null);
    setSplitInputVal('');
    notify(
      `Token ${selectedRow.held.tokenNo}: Paid ${curr}${formatShortAmount(
        selectedRow.dueAmt
      )} extra now (Balance ₹0, stays open)`
    );
    onViewOrder(res.order);
  };

  const handleFinishAndClose = () => {
    if (!selectedRow) return;
    if (previewBalance > 0 && !isSplitValid) return;

    if (previewBalance <= 0) {
      const ord = closeSettledDineInToken(selectedRow.held.id, true);
      resetDraftState();
      setSelectedId(null);
      notify(`Token ${selectedRow.held.tokenNo}: Closed (Balance ₹0)`);
      if (ord) onViewOrder(ord);
      return;
    }

    const closedOrder = collectPayAndCloseDineInToken(selectedRow.held.id, {
      paymentMode: payMode,
      paymentSplit: buildPaymentSplit(),
      discount: activeDiscDraft.value !== '' ? activeDiscDraft : undefined,
    });
    if (!closedOrder) return;
    resetDraftState();
    setSelectedId(null);
    notify(`Token ${selectedRow.held.tokenNo}: Final Customer Bill generated & Closed`);
    onViewOrder(closedOrder);
  };

  const handlePrintMiniRoundPreview = (held: HeldTableBill) => {
    const rounds = getHeldBillRounds(held);
    const latest = rounds[rounds.length - 1];
    const allItems = getHeldBillSentItems(held);
    const sub = roundCurrency(allItems.reduce((s, it) => s + it.unitPrice * it.qty, 0));
    const net = calculateDiscount(sub, held.discount).netTotal;
    const paid = roundCurrency(getHeldBillPaidAmount(held));
    const due = Math.max(0, roundCurrency(net - paid));

    onViewOrder({
      invoiceNo: held.invoiceNo ?? `TOKEN-${held.tokenNo}`,
      date: latest?.createdAt || held.updatedAt,
      paymentMode: paid > 0 ? held.paymentMode || 'Cash' : 'Not Paid',
      customerName: held.customerName || `Token ${held.tokenNo} Guest`,
      customerPhone: held.customerPhone || '',
      items: allItems,
      subtotal: sub,
      total: net,
      orderType: 'dine-in',
      tableId: held.tableId,
      tableName: 'Dine In',
      tokenNo: held.tokenNo,
      status: 'OPEN',
      rounds,
      payments: held.payments || [],
      paidBefore: paid,
      payNow: 0,
      balanceDue: due,
      isPaid: due <= 0,
      printMode: 'mini-only',
      miniBillItems: latest ? latest.items : allItems,
      miniBillHeaderTag:
        rounds.length > 1 ? `EXTRA · ORDER ${rounds.length}` : paid > 0 ? 'PAID' : 'NOT PAID',
    });
  };

  // Right column "Print preview" data matching `Dine In screen@2x.png`
  const latestRound =
    selectedRow && selectedRow.rounds.length > 0
      ? selectedRow.rounds[selectedRow.rounds.length - 1]
      : null;

  const extraRoundPreview = useMemo(() => {
    if (!selectedRow) return null;
    const unpaidRounds = selectedRow.rounds.filter((r) => !r.paidImmediately);
    if (unpaidRounds.length > 0) {
      const items = mergeCartItems(unpaidRounds.map((r) => r.items));
      const amt = roundCurrency(items.reduce((s, it) => s + it.unitPrice * it.qty, 0));
      return {
        label: selectedRow.rounds.length > 1 ? 'EXTRA BILL' : 'FIRST BILL',
        items,
        amount: selectedRow.dueAmt > 0 ? selectedRow.dueAmt : amt,
        paidAlready: false,
      };
    }
    const last = selectedRow.rounds[selectedRow.rounds.length - 1];
    if (!last) return null;
    const amt = roundCurrency(last.items.reduce((s, it) => s + it.unitPrice * it.qty, 0));
    return {
      label: selectedRow.rounds.length > 1 ? 'EXTRA BILL' : 'CUSTOMER BILL',
      items: last.items,
      amount: selectedRow.rounds.length === 1 ? selectedRow.total : amt,
      paidAlready: true,
    };
  }, [selectedRow]);

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-[#FBF5EC] overflow-hidden">
      {/* ── Top Bar: Title + Filters + Search + Flow Rule + New Token ── */}
      <header className="px-4 sm:px-6 pt-4 pb-3 border-b border-[#EAE0D0] bg-[#FDF8F0]/90 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex md:hidden p-2 rounded-xl bg-[#1f1f1f] hover:bg-black text-white transition active:scale-95 shrink-0"
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#1B1717] tracking-tight">
              Dine In · running tokens
            </h1>
            <p className="text-[11.5px] font-semibold text-[#6E645A]">
              One token = one open order · Balance = Total − Paid
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filter Pills */}
          <div className="inline-flex items-center bg-white border border-[#E5DAC8] rounded-full p-0.5 gap-0.5 shadow-2xs">
            {FILTER_OPTIONS.map((f) => {
              const isActive = activeFilter === f.id;
              const cnt =
                f.id === 'all'
                  ? enrichedOpenTokens.length
                  : f.id === 'paid'
                  ? enrichedOpenTokens.filter((r) => r.paidAmt > 0).length
                  : f.id === 'not-paid'
                  ? enrichedOpenTokens.filter((r) => r.dueAmt > 0).length
                  : closedTodayOrders.length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  className={`relative px-3 py-1.5 rounded-full text-[11px] font-extrabold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isActive ? 'text-white' : 'text-[#4B433C] hover:text-[#C81020]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dineInTokenFilterPill"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#C81020]"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                  <span
                    className={`relative z-10 text-[9.5px] font-black px-1.5 rounded-full tabular-nums ${
                      isActive ? 'bg-white/25 text-white' : 'bg-[#F5EFE4] text-[#5D5349]'
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-44 sm:w-52">
            <Search
              size={13.5}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C8175]"
            />
            <input
              type="text"
              value={tokenSearch}
              onChange={(e) => setTokenSearch(e.target.value)}
              placeholder="Search Token or dish..."
              className="w-full h-8.5 pl-8 pr-7 rounded-full bg-white border border-[#E5DAC8] text-xs font-semibold outline-none focus:border-[#C81020]"
            />
            {tokenSearch && (
              <button
                type="button"
                onClick={() => setTokenSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={12.5} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveFilter(activeFilter === 'parcel' ? 'all' : 'parcel')
            }
            className={`h-8.5 px-3 rounded-full border text-[11px] font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer ${
              activeFilter === 'parcel'
                ? 'bg-[#C81020] text-white border-[#C81020]'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950'
            }`}
            title="Manage Takeaway Parcel & Home Delivery charges"
          >
            <Package
              size={13}
              className={activeFilter === 'parcel' ? 'text-white' : 'text-[#C81020]'}
            />
            <span>
              {parcelConfig.enabled
                ? `Parcel ${curr}${parcelConfig.singleItemCharge}/${curr}${parcelConfig.multiItemCharge}`
                : 'Parcel Off'}
              {parcelConfig.deliveryEnabled !== false
                ? ` · Del ${curr}${parcelConfig.homeDeliveryCharge ?? 30}`
                : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowFlowModal(true)}
            className="h-8.5 px-3 rounded-full bg-white hover:bg-[#FFF9E6] border border-[#DFD2BE] text-[#1B1717] text-[11px] font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <GitBranch size={13} className="text-[#C81020]" />
            <span>Flow</span>
          </button>

          <button
            type="button"
            onClick={handleStartNewToken}
            className="btn-sheen h-8.5 px-3.5 rounded-full bg-[#C81020] hover:bg-[#A60C19] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
          >
            <Plus size={14} strokeWidth={3} />
            <span>New Token #{nextTokenNo}</span>
          </button>
        </div>
      </header>

      {/* Feedback Banner */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-4 sm:mx-6 mt-2.5 px-4 py-2 rounded-xl bg-[#1B1918] text-white text-xs font-extrabold flex items-center justify-between shadow-md shrink-0"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={14.5} className="text-emerald-400 shrink-0" />
              {toastMsg}
            </span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Content: Full-Width Container-Fluid Parcel & Delivery Rules OR 3-Column Open Tokens ── */}
      {activeFilter === 'parcel' ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 bg-gradient-to-br from-[#FFFDFC] via-[#FFF4F6] to-[#FFEBEF]">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="w-full grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch"
          >
            {/* Pricing Engine Config Column (Fluid 8 cols): Takeaway Parcel + Home Delivery Rules */}
            <div className="xl:col-span-8 flex flex-col gap-4 sm:gap-5 min-w-0">
              {/* 1. Takeaway Parcel Charge Rules */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="relative bg-white rounded-3xl border border-rose-200/80 shadow-[0_8px_28px_rgba(200,16,32,0.06)] hover:shadow-[0_12px_36px_rgba(200,16,32,0.10)] transition-shadow duration-300 overflow-hidden flex flex-col justify-between"
              >
                {/* Header Row */}
                <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/75">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-200 flex items-center justify-center text-[#DC0914] shadow-2xs shrink-0">
                      <Package size={21} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15.5px] sm:text-base font-black text-[#1B1717] tracking-tight truncate">
                        Takeaway Parcel Charge Rules
                      </h2>
                      <p className="text-xs text-[#6E645A] font-medium truncate">
                        Automatically added to Take Away bills based on item count
                      </p>
                    </div>
                  </div>

                  {/* Interactive Switch Pill */}
                  <button
                    type="button"
                    onClick={() => {
                      updateParcelConfig({ enabled: !parcelConfig.enabled });
                      notify(!parcelConfig.enabled ? 'Auto Parcel fee enabled' : 'Auto Parcel fee paused');
                    }}
                    className={`inline-flex items-center gap-2.5 pl-3 pr-1.5 py-1.5 rounded-full text-xs font-extrabold border transition-all duration-300 cursor-pointer ${
                      parcelConfig.enabled
                        ? 'bg-emerald-50/90 text-emerald-800 border-emerald-300 shadow-2xs'
                        : 'bg-gray-100 text-gray-600 border-gray-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        parcelConfig.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                      }`}
                    />
                    <span>{parcelConfig.enabled ? 'Auto Parcel ON' : 'Auto Parcel OFF'}</span>
                    <span
                      className={`relative inline-flex items-center w-9 h-5 rounded-full p-0.5 transition-colors duration-300 ${
                        parcelConfig.enabled ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                        className={`w-4 h-4 rounded-full bg-white shadow-sm ${
                          parcelConfig.enabled ? 'ml-auto' : 'mr-auto'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Body Grid: Left 3D Kraft Bag + Single Item Card + Multi Item Card */}
                <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                  <div className="hidden md:flex md:col-span-3 relative min-h-[188px] overflow-hidden">
                    <TakeawayBagIllustration />
                  </div>

                  <div className="md:col-span-9 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Single Item Parcel Fee */}
                    <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-[#FFFDF4] via-[#FFF9E6] to-white p-4 space-y-3 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 text-[10.5px] font-black uppercase tracking-wide">
                          Single Item (Qty = 1)
                        </span>
                        <span className="text-xl font-black text-[#DC0914] tabular-nums">
                          {curr}{parcelConfig.singleItemCharge}
                        </span>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#5D5349]">
                          Packing Fee Amount ({curr})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={parcelConfig.singleItemCharge}
                          onChange={(e) =>
                            updateParcelConfig({
                              singleItemCharge: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1.5 w-full px-3.5 py-2 rounded-xl border border-amber-200 bg-white text-sm font-black text-[#1B1717] outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 transition"
                        />
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[0, 5, 10, 15, 20].map((val) => {
                          const active = parcelConfig.singleItemCharge === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateParcelConfig({ singleItemCharge: val })}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer ${
                                active
                                  ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                  : 'bg-white text-gray-700 border-amber-200 hover:border-[#DC0914] hover:text-[#DC0914]'
                              }`}
                            >
                              {curr}{val}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Multi Item Parcel Fee */}
                    <div className="rounded-2xl border border-rose-200/90 bg-gradient-to-br from-[#FFF8FA] via-[#FFF1F4] to-white p-4 space-y-3 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-rose-100 text-[#C81020] text-[10.5px] font-black uppercase tracking-wide">
                          Multi Item (Qty &gt; 1)
                        </span>
                        <span className="text-xl font-black text-[#DC0914] tabular-nums">
                          {curr}{parcelConfig.multiItemCharge}
                        </span>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#5D5349]">
                          Multi-Pack Box Fee ({curr})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={parcelConfig.multiItemCharge}
                          onChange={(e) =>
                            updateParcelConfig({
                              multiItemCharge: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1.5 w-full px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-sm font-black text-[#1B1717] outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 transition"
                        />
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[10, 15, 20, 25, 30].map((val) => {
                          const active = parcelConfig.multiItemCharge === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateParcelConfig({ multiItemCharge: val })}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer ${
                                active
                                  ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                  : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914] hover:text-[#DC0914]'
                              }`}
                            >
                              {curr}{val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* 2. Home Delivery Charge Rules */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.36, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="relative bg-white rounded-3xl border border-rose-200/80 shadow-[0_8px_28px_rgba(200,16,32,0.06)] hover:shadow-[0_12px_36px_rgba(200,16,32,0.10)] transition-shadow duration-300 overflow-hidden flex flex-col justify-between flex-1"
              >
                {/* Header Row */}
                <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/75">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-50 to-orange-50 border border-rose-200 flex items-center justify-center text-[#DC0914] shadow-2xs shrink-0">
                      <Bike size={21} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15.5px] sm:text-base font-black text-[#1B1717] tracking-tight truncate">
                        Home Delivery Charge Rules
                      </h2>
                      <p className="text-xs text-[#6E645A] font-medium truncate">
                        Applied to phone/home delivery bills &amp; printed on customer receipt
                      </p>
                    </div>
                  </div>

                  {/* Interactive Switch Pill */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextEnabled = !(parcelConfig.deliveryEnabled !== false);
                      updateParcelConfig({ deliveryEnabled: nextEnabled });
                      notify(nextEnabled ? 'Home Delivery charge enabled' : 'Home Delivery set to Free');
                    }}
                    className={`inline-flex items-center gap-2.5 pl-3 pr-1.5 py-1.5 rounded-full text-xs font-extrabold border transition-all duration-300 cursor-pointer ${
                      parcelConfig.deliveryEnabled !== false
                        ? 'bg-emerald-50/90 text-emerald-800 border-emerald-300 shadow-2xs'
                        : 'bg-gray-100 text-gray-600 border-gray-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        parcelConfig.deliveryEnabled !== false ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                      }`}
                    />
                    <span>
                      {parcelConfig.deliveryEnabled !== false ? 'Auto Delivery ON' : 'Auto Delivery OFF'}
                    </span>
                    <span
                      className={`relative inline-flex items-center w-9 h-5 rounded-full p-0.5 transition-colors duration-300 ${
                        parcelConfig.deliveryEnabled !== false ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                        className={`w-4 h-4 rounded-full bg-white shadow-sm ${
                          parcelConfig.deliveryEnabled !== false ? 'ml-auto' : 'mr-auto'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Body Grid: Left 3D Scooter Rider + Delivery Charge Highlight Card + Free Delivery Threshold */}
                <div className="grid grid-cols-1 md:grid-cols-12 items-stretch flex-1">
                  <div className="hidden md:flex md:col-span-3 relative min-h-[188px] overflow-hidden">
                    <DeliveryScooterIllustration />
                  </div>

                  <div className="md:col-span-9 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                    {/* Standard Delivery Charge Card */}
                    <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-[#FFFDF4] via-[#FFF9E6] to-white p-4 flex flex-col justify-between gap-2.5 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 text-[10.5px] font-black uppercase tracking-wide">
                          Delivery Charge
                        </span>
                        <span className="text-[11px] font-bold text-[#6E645A]">
                          Standard Fee
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <motion.span
                          key={parcelConfig.homeDeliveryCharge ?? 30}
                          initial={{ scale: 0.9, opacity: 0.6 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                          className="text-3xl sm:text-[34px] font-black text-[#DC0914] tabular-nums tracking-tight leading-none"
                        >
                          {curr}{parcelConfig.homeDeliveryCharge ?? 30}
                        </motion.span>
                        <input
                          type="number"
                          min={0}
                          aria-label="Standard Delivery Fee"
                          value={parcelConfig.homeDeliveryCharge ?? 30}
                          onChange={(e) =>
                            updateParcelConfig({
                              homeDeliveryCharge: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 px-2.5 py-1.5 rounded-xl border border-amber-200 bg-white text-right text-sm font-black text-[#1B1717] outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 transition tabular-nums"
                        />
                      </div>

                      <p className="text-[11px] font-semibold text-[#5D5349]">
                        Standard Delivery Fee ({curr})
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[0, 20, 30, 40, 50].map((val) => {
                          const active = (parcelConfig.homeDeliveryCharge ?? 30) === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateParcelConfig({ homeDeliveryCharge: val })}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer ${
                                active
                                  ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                  : 'bg-white text-gray-700 border-amber-200 hover:border-[#DC0914] hover:text-[#DC0914]'
                              }`}
                            >
                              {val === 0 ? 'Free' : `${curr}${val}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Free Delivery Threshold & Include Parcel Packing Toggle */}
                    <div className="rounded-2xl border border-rose-200/90 bg-gradient-to-br from-[#FFF8FA] via-[#FFF1F4] to-white p-4 flex flex-col justify-between gap-2.5 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-rose-100 text-[#C81020] text-[10.5px] font-black uppercase tracking-wide">
                          Free Delivery Above
                        </span>
                        <span className="text-[11px] font-black text-emerald-700 tabular-nums">
                          {Number(parcelConfig.freeDeliveryAbove || 0) > 0
                            ? `≥ ${curr}${parcelConfig.freeDeliveryAbove}`
                            : 'Always Charge'}
                        </span>
                      </div>

                      <label className="block">
                        <span className="text-[11px] font-bold text-[#5D5349]">
                          Min Bill for Free Delivery ({curr}, 0 = off)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={parcelConfig.freeDeliveryAbove ?? 0}
                          onChange={(e) =>
                            updateParcelConfig({
                              freeDeliveryAbove: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1.5 w-full px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-sm font-black text-[#1B1717] outline-none focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 transition"
                        />
                      </label>

                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {[0, 299, 499, 999].map((val) => {
                            const active = (parcelConfig.freeDeliveryAbove ?? 0) === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => updateParcelConfig({ freeDeliveryAbove: val })}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all duration-200 active:scale-95 cursor-pointer ${
                                  active
                                    ? 'bg-[#DC0914] text-white border-[#DC0914] shadow-xs'
                                    : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914] hover:text-[#DC0914]'
                                }`}
                              >
                                {val === 0 ? 'Off' : `${curr}${val}`}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateParcelConfig({
                              deliveryIncludeParcel: !parcelConfig.deliveryIncludeParcel,
                            })
                          }
                          className={`w-full px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                            parcelConfig.deliveryIncludeParcel
                              ? 'bg-amber-100 text-amber-950 border-amber-400 shadow-2xs'
                              : 'bg-white text-gray-700 border-rose-200 hover:border-[#DC0914] hover:text-[#DC0914]'
                          }`}
                          title="Also add Takeaway Parcel packing fee on Home Delivery orders"
                        >
                          <span>{parcelConfig.deliveryIncludeParcel ? '✓ + Parcel Fee Included' : '+ Add Parcel Fee'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Live Charge Simulator & Quick Launch (Fluid 4 cols, Full Height + Dark Crimson Gradient) */}
            <motion.div
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.36, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="xl:col-span-4 relative overflow-hidden bg-gradient-to-br from-[#1C0B0C] via-[#3A080E] to-[#980511] text-white rounded-3xl p-5 sm:p-6 shadow-[0_20px_50px_rgba(100,8,16,0.34)] flex flex-col justify-between gap-5 min-w-0"
            >
              {/* Soft Ambient Radial Glow + Bottom Waves */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#FF2E3B]/25 blur-3xl"
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 420 140"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-32 opacity-40"
              >
                <path
                  d="M0,105 C110,45 250,125 420,40 L420,140 L0,140 Z"
                  fill="#FF1E2E"
                  fillOpacity="0.28"
                />
                <path
                  d="M0,122 C135,88 275,135 420,80 L420,140 L0,140 Z"
                  fill="#F59E0B"
                  fillOpacity="0.16"
                />
              </svg>

              {/* Decorative Crispy Chicken Accent in bottom-right corner */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute -bottom-5 -right-5 w-44 h-44 sm:w-48 sm:h-48 rounded-full overflow-hidden opacity-90 shadow-[0_0_40px_rgba(0,0,0,0.65)] ring-4 ring-white/10"
                style={{
                  maskImage: 'radial-gradient(circle at 65% 65%, rgba(0,0,0,1) 42%, rgba(0,0,0,0) 74%)',
                  WebkitMaskImage: 'radial-gradient(circle at 65% 65%, rgba(0,0,0,1) 42%, rgba(0,0,0,0) 74%)',
                }}
              >
                <img
                  src={friedChickenPlatter}
                  alt=""
                  className="w-full h-full object-cover scale-110"
                />
              </div>

              <div className="relative z-10 space-y-4">
                {/* Simulator Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shrink-0">
                      <Zap size={14} className="text-amber-300 fill-amber-300" />
                    </span>
                    <span className="text-sm font-black tracking-tight text-white truncate">
                      Live Charge Simulator
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-[10.5px] font-bold text-rose-100 shrink-0 backdrop-blur-xs">
                    <span>Instant Preview</span>
                    <Eye size={11.5} className="text-white/80" />
                  </span>
                </div>

                {/* Smooth Spring Mode Switch Pill */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/40 border border-white/12">
                  <button
                    type="button"
                    onClick={() => setSimMode('take-away')}
                    className={`relative py-2 px-3 rounded-full text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      simMode === 'take-away' ? 'text-white' : 'text-rose-100/75 hover:text-white'
                    }`}
                  >
                    {simMode === 'take-away' && (
                      <motion.span
                        layoutId="parcelSimModePill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#FF1E2D] to-[#C80914] shadow-[0_4px_14px_rgba(220,9,20,0.45)]"
                      />
                    )}
                    <Package size={13.5} className="relative z-10 shrink-0" />
                    <span className="relative z-10 truncate">Takeaway Parcel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimMode('home-delivery')}
                    className={`relative py-2 px-3 rounded-full text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      simMode === 'home-delivery' ? 'text-white' : 'text-rose-100/75 hover:text-white'
                    }`}
                  >
                    {simMode === 'home-delivery' && (
                      <motion.span
                        layoutId="parcelSimModePill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#FF1E2D] to-[#C80914] shadow-[0_4px_14px_rgba(220,9,20,0.45)]"
                      />
                    )}
                    <Bike size={13.5} className="relative z-10 shrink-0" />
                    <span className="relative z-10 truncate">Home Delivery</span>
                  </button>
                </div>

                {/* Qty & Subtotal Glass Cards */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-rose-100/80">Order Qty</p>
                    <div className="flex items-center justify-between mt-2">
                      <button
                        type="button"
                        onClick={() => setSimQty((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 font-black cursor-pointer transition active:scale-90"
                      >
                        -
                      </button>
                      <span className="text-xl font-black tabular-nums">{simQty}</span>
                      <button
                        type="button"
                        onClick={() => setSimQty((q) => q + 1)}
                        className="w-7 h-7 rounded-full bg-gradient-to-r from-[#FF1E2D] to-[#C80914] hover:brightness-110 font-black cursor-pointer shadow-sm transition active:scale-90"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl p-3">
                    <p className="text-[11px] font-bold text-rose-100/80">Items Subtotal</p>
                    <div className="mt-2 flex items-center bg-black/35 border border-white/15 rounded-xl px-2.5 py-1.5 focus-within:border-amber-400 transition">
                      <span className="text-sm font-black text-amber-300 mr-1">{curr}</span>
                      <input
                        type="number"
                        min={0}
                        value={simSubtotal}
                        onChange={(e) => setSimSubtotal(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full bg-transparent text-base font-black text-white outline-none tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Calculation Breakdown Box */}
                <div className="rounded-2xl bg-black/38 backdrop-blur-sm border border-white/12 p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between text-rose-50/90">
                    <span>Food Items ({simQty} qty)</span>
                    <span className="font-extrabold tabular-nums">
                      {curr}{simSubtotal.toFixed(2)}
                    </span>
                  </div>
                  <AnimatePresence initial={false}>
                    {(simMode === 'take-away' || simParcelFee > 0) && (
                      <motion.div
                        key="sim-parcel-row"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="flex justify-between text-amber-300 overflow-hidden"
                      >
                        <span>
                          Parcel Charge ({simQty === 1 ? 'Single Item' : 'Multi Items'})
                        </span>
                        <span className="font-extrabold tabular-nums">
                          +{curr}{simParcelFee.toFixed(2)}
                        </span>
                      </motion.div>
                    )}
                    {simMode === 'home-delivery' && (
                      <motion.div
                        key="sim-delivery-row"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="flex justify-between text-orange-300 overflow-hidden"
                      >
                        <span>
                          Home Delivery Charge
                          {simIsFreeDelivery ? ' (Free above threshold)' : ''}
                        </span>
                        <span className="font-extrabold tabular-nums">
                          {simDeliveryFee > 0
                            ? `+${curr}${simDeliveryFee.toFixed(2)}`
                            : `${curr}0.00`}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="border-t border-white/15 pt-2.5 flex justify-between items-baseline text-base sm:text-lg font-black text-white">
                    <span>Customer Total Bill</span>
                    <motion.span
                      key={simTotal}
                      initial={{ scale: 0.94, opacity: 0.7 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.2 }}
                      className="text-amber-400 tabular-nums text-xl"
                    >
                      {curr}{simTotal.toFixed(2)}
                    </motion.span>
                  </div>
                </div>
              </div>

              {/* Action Launch Buttons */}
              <div className="relative z-10 space-y-2.5 pt-1 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateToBilling();
                    startNewPosHomeDeliveryOrder();
                  }}
                  className="btn-sheen w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#FF2433] via-[#E10914] to-[#B00610] hover:brightness-110 text-white text-sm font-black flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(225,9,20,0.48)] cursor-pointer active:scale-[0.98] transition-all"
                >
                  <Bike size={16} />
                  <span>New Home Delivery Bill</span>
                  <ArrowRight size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onNavigateToBilling();
                    startNewPosTakeAwayOrder();
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-black/40 hover:bg-black/55 border border-white/20 text-white text-xs font-extrabold flex items-center justify-center gap-2 backdrop-blur-xs cursor-pointer active:scale-[0.98] transition-all"
                >
                  <Package size={14} />
                  <span>New Takeaway Parcel Bill</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </motion.div>
          </motion.section>
        </div>
      ) : (
      <div className="flex-1 min-h-0 px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-[245px_1fr_300px] xl:grid-cols-[260px_1fr_325px] gap-5 overflow-hidden">
        {/* Column 1: Open tokens */}
        <section className="flex flex-col min-h-0 overflow-hidden">
          <div className="flex items-center justify-between mb-2.5 shrink-0">
            <h2 className="text-xs font-black text-[#4B433C] tracking-wide">
              {activeFilter === 'closed' ? 'Closed tokens today' : 'Open tokens'}
            </h2>
            <button
              type="button"
              onClick={handleStartNewToken}
              className="text-[11px] font-black text-[#C81020] hover:underline cursor-pointer"
            >
              + Token {nextTokenNo}
            </button>
          </div>

          <div className="token-scroll flex-1 overflow-y-auto space-y-2.5 pr-2">
            {activeFilter === 'closed' ? (
              filteredClosedOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFD2BE] bg-white/70 py-10 px-3 text-center">
                  <p className="text-xs font-bold text-[#6E645A]">No closed tokens today</p>
                </div>
              ) : (
                filteredClosedOrders.map((ord) => (
                  <motion.div
                    key={String(ord.invoiceNo)}
                    layout
                    className="rounded-2xl border border-[#E5DAC8] bg-white p-3.5 shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-[#1B1717]">
                        Token {ord.tokenNo ?? ord.invoiceNo}
                      </span>
                      <span className="text-xs font-black text-emerald-700 tabular-nums">
                        {curr}{formatShortAmount(ord.total)}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-[#6E645A]">
                      {(ord.items || []).length} item(s) · PAID · CLOSED
                    </p>
                    <button
                      type="button"
                      onClick={() => onViewOrder({ ...ord, printMode: 'customer-only' })}
                      className="w-full py-1.5 rounded-xl border border-[#E5DAC8] hover:border-[#C81020] text-[#1B1717] hover:text-[#C81020] text-[11px] font-extrabold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Printer size={12} />
                      <span>Reprint Customer Bill</span>
                    </button>
                  </motion.div>
                ))
              )
            ) : filteredOpenTokens.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFD2BE] bg-white/80 py-10 px-4 text-center space-y-2">
                <p className="text-xs font-bold text-[#5D5349]">No running open tokens</p>
                <p className="text-[11px] text-[#8C8175]">
                  Click + New Token to add items in Billing &amp; POS for Token {nextTokenNo}.
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {filteredOpenTokens.map(({ held, rounds, totalQty, paidAmt, dueAmt, statusLabel }) => {
                  const isSelected = selectedToken?.id === held.id;
                  const hasPaidPartial = paidAmt > 0 && dueAmt > 0;
                  const isPaidFull = paidAmt > 0 && dueAmt <= 0;

                  return (
                    <motion.div
                      key={held.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      onClick={() => handleSelectOpenToken(held)}
                      className={`group rounded-2xl border-[1.5px] p-3.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#FFF9E4] border-[#EAB308] shadow-[0_6px_18px_rgba(234,179,8,0.14)]'
                          : isPaidFull
                          ? 'bg-[#F3FCF6] border-emerald-200 hover:border-emerald-400'
                          : hasPaidPartial
                          ? 'bg-[#FFFDF5] border-amber-300 hover:border-amber-400'
                          : 'bg-white border-[#E7DCCB] hover:border-[#C81020]/50 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[15px] font-black text-[#1B1717]">
                          Token {held.tokenNo}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-xs font-black tabular-nums ${
                              dueAmt > 0 ? 'text-[#C81020]' : 'text-emerald-700'
                            }`}
                          >
                            {dueAmt > 0 ? `Due ${curr}${formatShortAmount(dueAmt)}` : 'Paid ₹0 due'}
                          </span>

                          {confirmDeleteId === held.id ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-1.5 py-0.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  deleteHeldBill(held.id);
                                  setConfirmDeleteId(null);
                                  if (selectedId === held.id) setSelectedId(null);
                                }}
                                className="text-[10px] font-black text-red-700 cursor-pointer"
                              >
                                Del
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[10px] font-bold text-gray-500 cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(held.id);
                              }}
                              title="Delete token"
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-gray-400 hover:text-[#C81020] transition cursor-pointer"
                            >
                              <Trash2 size={12.5} />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs font-semibold text-[#5D5349] mt-0.5">
                        {rounds.length} {rounds.length === 1 ? 'order' : 'orders'} · {totalQty} items
                      </p>

                      {(() => {
                        const timer = getElapsedTimerMeta(held.heldAt, nowMs);
                        return (
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <p className="text-[11px] font-extrabold tracking-wide text-[#1B1717]">
                              {statusLabel}
                            </p>
                            <span
                              title="Live dining time elapsed (Hours · Minutes · Seconds)"
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border tabular-nums shrink-0 ${timer.tone}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${timer.dotClass}`} />
                              <Timer size={10.5} strokeWidth={2.5} className="shrink-0" />
                              <span>{timer.formatted}</span>
                            </span>
                          </div>
                        );
                      })()}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </section>

        {/* Column 2: Active Token Detail OR Clean Empty State (items picked in Billing POS) */}
        <section className="flex flex-col min-h-0 rounded-2xl border border-[#DFD2BE] bg-white shadow-[0_8px_28px_rgba(32,22,12,0.05)] overflow-hidden">
          {selectedRow ? (
            /* ── Exact Dine In screen@2x.png Center Card ── */
            <div className="flex-1 flex flex-col min-h-0 py-5 overflow-hidden">
              {/* Token Header */}
              <div className="mx-5 flex items-start justify-between gap-3 pb-3 border-b border-[#EFE7DA] shrink-0">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl font-black text-[#1B1717] tracking-tight">
                      Token {selectedRow.held.tokenNo}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black border ${
                        selectedRow.dueAmt <= 0
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : selectedRow.paidAmt > 0
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                          : 'bg-rose-50 text-[#C81020] border-rose-200'
                      }`}
                    >
                      {selectedRow.statusLabel}
                    </span>
                    {(() => {
                      const timer = getElapsedTimerMeta(selectedRow.held.heldAt, nowMs);
                      return (
                        <span
                          title="Live elapsed time since token started"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black border tabular-nums shadow-2xs ${timer.tone}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${timer.dotClass}`} />
                          <Timer size={12} strokeWidth={2.5} className="shrink-0" />
                          <span>{timer.formatted}</span>
                        </span>
                      );
                    })()}
                  </div>
                  {(selectedRow.held.customerPhone ||
                    (selectedRow.held.customerName &&
                      !selectedRow.held.customerName.startsWith('Token '))) && (
                    <p className="text-xs font-semibold text-[#6E645A] mt-0.5">
                      {selectedRow.held.customerName}
                      {selectedRow.held.customerPhone ? ` · ${selectedRow.held.customerPhone}` : ''}
                    </p>
                  )}
                </div>

                {/* Payment Mode Quick Switcher right inside Token card when Balance > 0 */}
                {selectedRow.dueAmt > 0 && (
                  <div className="inline-flex items-center bg-[#FAF5EC] border border-[#E6DAC6] rounded-full p-0.5 gap-0.5">
                    {PAYMENT_MODES.slice(0, 4).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPayMode(m)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                          payMode === m
                            ? 'bg-[#1B1918] text-white'
                            : 'text-[#5D5349] hover:text-[#1B1717]'
                        }`}
                      >
                        {m === SPLIT_PAYMENT_MODE ? 'Cash + UPI' : m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Scrollable Rounds & Items List */}
              <div className="token-scroll flex-1 overflow-y-auto ml-5 mr-[5px] pr-2.5 py-3 space-y-4">
                {selectedRow.rounds.map((round) => {
                  const isPaidRound = Boolean(round.paidImmediately) || selectedRow.dueAmt <= 0;
                  return (
                    <div key={round.roundNo} className="space-y-1.5">
                      <p
                        className={`text-xs font-black ${
                          round.roundNo === 1
                            ? isPaidRound
                              ? 'text-[#1B1717]'
                              : 'text-[#C81020]'
                            : isPaidRound
                            ? 'text-emerald-700'
                            : 'text-[#C81020]'
                        }`}
                      >
                        Order {round.roundNo} · {round.roundNo > 1 ? 'extra, ' : 'sent, '}
                        {isPaidRound ? 'paid' : 'not paid'}
                      </p>

                      <div className="divide-y divide-[#F0E8DA] border-t border-b border-[#F0E8DA]">
                        {round.items.map((it) => {
                          const rowKey = `${round.roundNo}-${it.key}`;
                          const isComboItem = it.key.startsWith('combo__');
                          const comboId = isComboItem ? it.key.slice('combo__'.length) : '';
                          let comboSlides: ComboDeckSlide[] = [];
                          if (isComboItem) {
                            comboSlides = comboSlidesById.get(comboId) || [];
                            if (
                              comboSlides.length === 0 &&
                              it.variant &&
                              it.variant !== 'Combo Offer'
                            ) {
                              comboSlides = it.variant.split(' + ').map((part) => {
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

                          const dishImage = !isComboItem
                            ? (it.itemId && itemImageByIdMap.get(it.itemId)) ||
                              itemImageByIdMap.get(it.key.split('__')[0]) ||
                              itemImageByNameMap.get(it.name.toLowerCase())
                            : undefined;

                          const activeSlideIdx =
                            isComboItem && comboSlides.length > 0
                              ? (tokenComboSyncTick + (comboAdvanceOffset[rowKey] || 0)) %
                                comboSlides.length
                              : 0;
                          const activeComboLabel =
                            isComboItem && comboSlides.length > 0
                              ? comboSlides[activeSlideIdx]?.label
                              : null;

                          return (
                            <div
                              key={rowKey}
                              onMouseEnter={() => {
                                if (isComboItem) setHoveredComboKey(rowKey);
                              }}
                              onMouseLeave={() => {
                                if (!isComboItem) return;
                                setHoveredComboKey((curr) => (curr === rowKey ? null : curr));
                              }}
                              className="py-2 flex items-center justify-between gap-3 text-sm"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                {isComboItem && comboSlides.length > 0 ? (
                                  <StackedComboDeck
                                    id={`tok-${selectedRow.held.id}-${rowKey}`}
                                    slides={comboSlides}
                                    size="xs"
                                    advanceOffset={comboAdvanceOffset[rowKey] || 0}
                                    isHovered={hoveredComboKey === rowKey}
                                    onAdvance={() =>
                                      setComboAdvanceOffset((prev) => ({
                                        ...prev,
                                        [rowKey]: (prev[rowKey] || 0) + 1,
                                      }))
                                    }
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#FAF5EC] border border-[#E6DAC6] shrink-0 flex items-center justify-center shadow-2xs">
                                    {dishImage ? (
                                      <img
                                        src={dishImage}
                                        alt={it.name}
                                        loading="eager"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <UtensilsCrossed
                                        size={15}
                                        className="text-[#C81020]/75"
                                      />
                                    )}
                                  </div>
                                )}

                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold text-[#1B1717] truncate">
                                    {it.qty} × {it.name}
                                    {!isComboItem && it.variant ? (
                                      <span className="text-xs text-[#7D7165] ml-1.5">
                                        ({it.variant})
                                      </span>
                                    ) : null}
                                  </p>
                                  {isComboItem && (
                                    <p className="text-[11px] font-bold text-[#C81020] truncate mt-0.5 flex items-center gap-1.5">
                                      <span className="px-1.5 py-0.2 rounded bg-rose-50 border border-rose-200 text-[9.5px] font-black shrink-0">
                                        {comboSlides.length} Items
                                      </span>
                                      <span className="truncate text-[#6E645A]">
                                        {activeComboLabel || it.variant || 'Combo Offer'}
                                      </span>
                                    </p>
                                  )}
                                </div>
                              </div>

                              <span className="font-bold text-[#1B1717] tabular-nums shrink-0">
                                {curr}{formatShortAmount(roundCurrency(it.unitPrice * it.qty))}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Split Cash + UPI inputs if selected */}
              {selectedRow.dueAmt > 0 && payMode === SPLIT_PAYMENT_MODE && (
                <div className="mx-5 mb-3 p-2.5 rounded-xl bg-[#FFFBF2] border border-[#E6DAC6] space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-[#1B1717]">
                      Split {curr}{formatShortAmount(selectedRow.dueAmt)} (Cash + UPI)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const half = roundCurrency(
                          Number.isInteger(selectedRow.dueAmt)
                            ? Math.ceil(selectedRow.dueAmt / 2)
                            : selectedRow.dueAmt / 2
                        );
                        setSplitSource('cash');
                        setSplitInputVal(formatShortAmount(half));
                      }}
                      className="text-[10.5px] font-black text-emerald-700 hover:underline cursor-pointer"
                    >
                      50 / 50
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cashAmtStr}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
                          setSplitSource(val === '' ? null : 'cash');
                          setSplitInputVal(val);
                        }
                      }}
                      placeholder="Cash amount"
                      className="h-8 px-2.5 rounded-lg border border-gray-300 text-xs font-extrabold"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={upiAmtStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
                            setSplitSource(val === '' ? null : 'upi');
                            setSplitInputVal(val);
                          }
                        }}
                        placeholder="UPI amount"
                        className="w-full h-8 px-2.5 rounded-lg border border-blue-300 text-xs font-extrabold"
                      />
                      {splitSource && (
                        <button
                          type="button"
                          onClick={() => {
                            setSplitSource(null);
                            setSplitInputVal('');
                          }}
                          className="p-1 text-gray-500 cursor-pointer"
                        >
                          <RotateCcw size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  {!isSplitValid && (
                    <p className="text-[10.5px] font-bold text-[#C81020] flex items-center gap-1">
                      <AlertCircle size={11} />
                      Cash + UPI must equal {curr}{formatShortAmount(selectedRow.dueAmt)}
                    </p>
                  )}
                </div>
              )}

              {/* Totals Block matching Dine In screen@2x.png */}
              <div className="mx-5 border-t border-[#E6DAC6] pt-3 space-y-1.5 shrink-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#5D5349]">Total</span>
                  <span className="font-extrabold text-[#1B1717] tabular-nums">
                    {curr}{formatShortAmount(selectedRow.total)}
                  </span>
                </div>
                {selectedRow.paidAmt > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#5D5349]">Paid</span>
                    <span className="font-extrabold text-[#1B1717] tabular-nums">
                      {curr}{formatShortAmount(selectedRow.paidAmt)}
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-lg font-black text-[#C81020]">Balance</span>
                  <span className="text-xl font-black text-[#C81020] tabular-nums">
                    {curr}{formatShortAmount(selectedRow.dueAmt)}
                  </span>
                </div>
              </div>

              {/* Action Buttons matching Dine In screen@2x.png */}
              <div className="mx-5 mt-4 space-y-2.5 shrink-0">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateToBilling();
                      startAddingExtraToToken(selectedRow.held.id);
                    }}
                    className="h-11 px-4 rounded-xl border-[1.5px] border-[#C81020] bg-white hover:bg-rose-50 text-[#C81020] text-sm font-extrabold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Plus size={15} strokeWidth={2.8} />
                    <span>Add items</span>
                  </button>

                  {selectedRow.dueAmt > 0 ? (
                    <button
                      type="button"
                      disabled={!isSplitValid}
                      onClick={handlePayExtraBalanceNow}
                      className="h-11 px-4 rounded-xl border-[1.5px] border-[#C81020] bg-white hover:bg-rose-50 text-[#C81020] text-sm font-extrabold flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-45 cursor-pointer"
                    >
                      <span>{selectedRow.paidAmt > 0 ? 'Pay extra now' : `Pay ${curr}${formatShortAmount(selectedRow.dueAmt)} now`}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePrintMiniRoundPreview(selectedRow.held)}
                      className="h-11 px-4 rounded-xl border-[1.5px] border-[#1B1717] bg-white hover:bg-gray-50 text-[#1B1717] text-sm font-extrabold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Printer size={14} />
                      <span>Reprint Mini Bill</span>
                    </button>
                  )}
                </div>

                {selectedRow.dueAmt > 0 ? (
                  <button
                    type="button"
                    disabled={!isSplitValid}
                    onClick={handleFinishAndClose}
                    className="btn-sheen w-full h-11 px-4 rounded-xl bg-[#C81020] hover:bg-[#A60C19] text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] disabled:opacity-45 cursor-pointer"
                  >
                    <span>
                      Finish: collect {curr}{formatShortAmount(selectedRow.dueAmt)} and close
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinishAndClose}
                    className="w-full h-11 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:brightness-105 text-white text-sm font-black flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
                  >
                    <CheckCircle2 size={16} />
                    <span>Finish eating &amp; Close Token {selectedRow.held.tokenNo} (Balance ₹0)</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#FFF6EB] border border-[#E5DAC8] flex items-center justify-center text-[#C81020] shadow-2xs">
                <Ticket size={28} />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="text-lg font-black text-[#1B1717]">
                  No Running Open Token Selected
                </h2>
                <p className="text-xs font-semibold text-[#6E645A] leading-relaxed">
                  Click below to select dishes &amp; combos in Billing &amp; POS for Token #{nextTokenNo}. You can Hold (Not Paid) or Pay immediately there.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartNewToken}
                className="btn-sheen h-11 px-5 rounded-xl bg-[#C81020] hover:bg-[#A60C19] text-white text-sm font-black flex items-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
              >
                <Plus size={16} strokeWidth={3} />
                <span>Start Token #{nextTokenNo} in Billing &amp; POS</span>
              </button>
            </div>
          )}
        </section>

        {/* Column 3: Live Print Preview Cards matching Dine In screen@2x.png */}
        <section className="flex flex-col min-h-0 overflow-hidden">
          <div className="flex items-center justify-between mb-2.5 shrink-0">
            <h2 className="text-xs font-black text-[#4B433C] tracking-wide">Print preview</h2>
            {selectedRow && (
              <span className="text-[10.5px] font-bold text-[#8C8175]">
                Token {selectedRow.held.tokenNo}
              </span>
            )}
          </div>

          <div className="token-scroll flex-1 overflow-y-auto space-y-3 pr-2">
            {!selectedRow ? (
              <div className="rounded-2xl border border-[#E5DAC8] bg-white p-4 space-y-2 shadow-2xs">
                <p className="text-xs font-black text-[#1B1717]">MINI BILL · PREVIEW</p>
                <p className="text-xs text-[#7D7165]">
                  Create a Dine-In token in Billing &amp; POS or select an open token on the left to preview Mini Bill, Extra Bill &amp; Final Customer Bill.
                </p>
              </div>
            ) : (
              <>
                {/* 1. MINI BILL PREVIEW */}
                <div className="rounded-2xl border border-[#DFD2BE] bg-white p-3.5 shadow-2xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-[#1B1717] uppercase">
                        MINI BILL{selectedRow.rounds.length > 1 ? ' · EXTRA' : ''}
                      </p>
                      <p className="text-[11px] font-semibold text-[#6E645A]">
                        Token {selectedRow.held.tokenNo} · Order{' '}
                        {latestRound ? latestRound.roundNo : 1}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePrintMiniRoundPreview(selectedRow.held)}
                      className="px-2 py-1 rounded-lg bg-[#FAF5EC] hover:bg-[#1B1918] text-[#1B1717] hover:text-white text-[10px] font-black flex items-center gap-1 transition cursor-pointer"
                    >
                      <Printer size={10.5} />
                      <span>Print</span>
                    </button>
                  </div>

                  <div className="space-y-1 text-xs font-semibold text-[#1B1717]">
                    {(latestRound?.items || selectedRow.sentItems).map((it) => (
                      <div key={it.key} className="flex items-center justify-between gap-2">
                        <span className="truncate">{it.name} →</span>
                        <span className="font-black tabular-nums shrink-0">{it.qty}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. EXTRA BILL PREVIEW */}
                {extraRoundPreview && (
                  <div className="rounded-2xl border border-[#DFD2BE] bg-white p-3.5 shadow-2xs space-y-2">
                    <div>
                      <p className="text-xs font-black text-[#1B1717] uppercase">
                        {extraRoundPreview.label}
                      </p>
                      <p className="text-[11px] font-semibold text-[#6E645A]">
                        Token {selectedRow.held.tokenNo}
                      </p>
                    </div>

                    <div className="space-y-1 text-xs font-semibold text-[#1B1717]">
                      {extraRoundPreview.items.map((it) => (
                        <div key={it.key} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {it.qty} × {it.name}
                          </span>
                          <span className="font-extrabold tabular-nums shrink-0">
                            {curr}{formatShortAmount(roundCurrency(it.unitPrice * it.qty))}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-1.5 border-t border-dashed border-[#E8DFD1] flex items-center justify-between text-xs font-black">
                      <span className="text-[#5D5349]">
                        {extraRoundPreview.paidAlready ? 'Paid' : 'Pay now (extra)'}
                      </span>
                      <span className="text-[#1B1717] tabular-nums">
                        {curr}{formatShortAmount(extraRoundPreview.amount)}
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. FINAL CUSTOMER BILL PREVIEW */}
                <div className="rounded-2xl border border-[#DFD2BE] bg-white p-3.5 shadow-2xs space-y-1.5">
                  <p className="text-xs font-black text-[#1B1717] uppercase">
                    FINAL CUSTOMER BILL
                  </p>
                  <div className="flex justify-between text-xs font-semibold text-[#1B1717]">
                    <span>All {selectedRow.totalQty} items</span>
                    <span className="font-extrabold tabular-nums">
                      {curr}{formatShortAmount(selectedRow.total)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold text-[#5D5349]">
                    <span>Already paid</span>
                    <span className="font-extrabold tabular-nums">
                      {curr}{formatShortAmount(selectedRow.paidAmt)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold text-[#5D5349]">
                    <span>{selectedRow.dueAmt > 0 ? 'Pay at finish' : 'Paid at finish'}</span>
                    <span className="font-extrabold tabular-nums">
                      {curr}{formatShortAmount(selectedRow.dueAmt)}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-[#EFE7DA] flex justify-between text-xs font-black">
                    <span className="text-[#1B1717]">Balance after finish</span>
                    <span className="text-emerald-700 tabular-nums">₹0</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      )}

      {/* ── Interactive Dine In Flowchart Modal matching Flowchart@2x.png ── */}
      <AnimatePresence>
        {showFlowModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFlowModal(false)}
              className="fixed inset-0 z-[85] bg-black/50 backdrop-blur-xs cursor-pointer"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[860px] sm:max-w-[94vw] max-h-[90vh] overflow-y-auto z-[90] rounded-3xl bg-[#FBF5EC] border border-[#E5DAC8] shadow-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-black text-[#1B1717]">Dine In flow</h2>
                  <p className="text-xs font-semibold text-[#6E645A]">
                    One rule for both · Balance = Bill total − Amount paid
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFlowModal(false)}
                  className="p-2 rounded-full bg-white border border-[#E5DAC8] hover:text-[#C81020] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Flow Column 1: Pay First */}
                <div className="space-y-2 text-center text-xs">
                  <p className="text-sm font-black text-[#C81020] text-left">
                    Token 1 · Pay first
                  </p>
                  <div className="rounded-xl bg-white border border-[#E5DAC8] py-2 px-3">
                    <p className="font-black text-[#1B1717]">New token, take order</p>
                    <p className="text-[11px] text-[#6E645A]">Select items = ₹307</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#C81020] text-white py-2 px-3">
                    <p className="font-black">Payment collected</p>
                    <p className="text-[11px] opacity-90">Paid ₹307</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#FFF6D6] border border-[#EAB308] py-2 px-3">
                    <p className="font-black text-[#1B1717]">Print Customer Bill + Mini Bill</p>
                    <p className="text-[11px] text-[#6E645A]">Token stays OPEN</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-white border border-[#E5DAC8] py-2 px-3">
                    <p className="font-black text-[#1B1717]">Extra item added (+₹99)</p>
                    <p className="text-[11px] text-[#6E645A]">Pay now or pay later?</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-xl bg-[#FFF6D6] border border-[#EAB308] py-2 px-2">
                      <p className="font-black text-[#1B1717]">Yes: Extra Bill + Mini</p>
                      <p className="text-[10.5px] text-[#6E645A]">New item only · Paid ₹406</p>
                    </div>
                    <div className="rounded-xl bg-[#FFF6D6] border border-[#EAB308] py-2 px-2">
                      <p className="font-black text-[#1B1717]">No: Mini only</p>
                      <p className="text-[10.5px] text-[#6E645A]">New item only · Due ₹99</p>
                    </div>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#C81020] text-white py-2 px-3">
                    <p className="font-black">Final Customer Bill</p>
                    <p className="text-[11px] opacity-90">
                      Total ₹406 − Paid = Balance (₹0 or ₹99). Collect, then close
                    </p>
                  </div>
                </div>

                {/* Flow Column 2: Pay After Eating */}
                <div className="space-y-2 text-center text-xs">
                  <p className="text-sm font-black text-[#C81020] text-left">
                    Token 2 · Pay after eating
                  </p>
                  <div className="rounded-xl bg-white border border-[#E5DAC8] py-2 px-3">
                    <p className="font-black text-[#1B1717]">New token, take order</p>
                    <p className="text-[11px] text-[#6E645A]">Select items = ₹208</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-white border border-[#E5DAC8] py-2 px-3">
                    <p className="font-black text-[#1B1717]">No payment</p>
                    <p className="text-[11px] text-[#6E645A]">Due ₹208</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#FFF6D6] border border-[#EAB308] py-2 px-3">
                    <p className="font-black text-[#1B1717]">Print Mini Bill only</p>
                    <p className="text-[11px] text-[#6E645A]">No amounts · Token OPEN</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-white border border-[#E5DAC8] py-2 px-3">
                    <p className="font-black text-[#1B1717]">Extra item added (+₹99)</p>
                    <p className="text-[11px] text-[#6E645A]">Due ₹307</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#FFF6D6] border border-[#EAB308] py-2 px-3">
                    <p className="font-black text-[#1B1717]">Print Extra Mini Bill only</p>
                    <p className="text-[11px] text-[#6E645A]">New item only</p>
                  </div>
                  <div className="text-[#C81020] font-black">↓</div>
                  <div className="rounded-xl bg-[#C81020] text-white py-2 px-3">
                    <p className="font-black">Final Customer Bill</p>
                    <p className="text-[11px] opacity-90">
                      All items ₹307. Collect ₹307, then close
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#1B1918] text-white px-4 py-3 text-center">
                <p className="text-xs font-black">One rule for both</p>
                <p className="text-[11.5px] text-gray-300 mt-0.5">
                  Balance = Bill total − Amount paid. A token closes only after food is finished AND balance is ₹0.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

