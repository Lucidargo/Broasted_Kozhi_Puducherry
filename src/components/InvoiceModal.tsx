import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Printer, CheckCircle2 } from 'lucide-react';
import { useBilling } from '../context/useBilling';
import logo2 from '../assets/Logo/Logo_2.png';
import {
  isSplitPaymentOrder,
  getOrderPaymentAmounts,
  getOrderDiscountInfo,
} from '../utils/paymentUtils';
import { formatDisplayInvoiceNo, parseInvoiceNo, WAVE_DIVIDER_PATH, WAVE_DIVIDER_VIEWBOX } from '../utils/invoiceUtils';
import { buildThermalReceiptHtml, getThermalLogoDataUrl } from '../utils/thermalReceipt';
import type { Order } from '../types/billing';

const CLOSE_AFTER = 20;

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export default function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  const { storeSettings } = useBilling();

  const [isClosing, setIsClosing] = useState(false);
  const [countdown, setCountdown] = useState(CLOSE_AFTER);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printDone, setPrintDone] = useState(false);
  const [billView, setBillView] = useState<'customer' | 'mini'>('customer');

  const countRef = useRef(CLOSE_AFTER);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const triggerClose = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsClosing(true);
    setTimeout(() => onClose(), 700);
  }, [onClose]);

  useEffect(() => {
    if (!order) return;
    countRef.current = CLOSE_AFTER;
    timerRef.current = setInterval(() => {
      countRef.current -= 1;
      setCountdown(countRef.current);
      if (countRef.current <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        triggerClose();
      }
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [order, triggerClose]);

  if (!order) return null;

  const dateObj = new Date(order.date);
  const dateStr = dateObj.toLocaleDateString('en-GB');
  const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const totalQty = (order.items || []).reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const tokenNo = parseInvoiceNo(order.invoiceNo)?.seq ?? order.invoiceNo;

  const addressLines = (storeSettings?.address || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const curr = storeSettings?.currencySymbol || '₹';

  const handlePrint = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsPrinting(true);

    if (window.electronAPI?.printSilent) {
      try {
        const logoDataUrl = await getThermalLogoDataUrl(logo2);
        const html = buildThermalReceiptHtml({ order, storeSettings, logoDataUrl });
        const result = await window.electronAPI.printSilent({
          deviceName: storeSettings?.selectedPrinter || undefined,
          html,
        });

        setIsPrinting(false);
        if (result?.success) {
          setPrintDone(true);
          setTimeout(() => {
            triggerClose();
          }, 1800);
          return;
        }
        console.warn('Direct print failed, using print dialog:', result?.failureReason);
      } catch (err) {
        console.error('Direct print exception:', err);
      }
    }

    const finishPrint = () => {
      window.removeEventListener('afterprint', finishPrint);
      setIsPrinting(false);
      setPrintDone(true);
      setTimeout(() => {
        triggerClose();
      }, 2000);
    };

    window.addEventListener('afterprint', finishPrint);

    setTimeout(() => {
      window.print();
    }, 150);
  };

  const R = 18;
  const circ = 2 * Math.PI * R;
  const progress = (countdown / CLOSE_AFTER) * circ;

  return (
    <>
      <div
        id="invoice-modal-backdrop"
        className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm print:hidden"
        style={{
          transition: 'opacity 0.5s ease',
          opacity: isClosing ? 0 : 1,
        }}
        onClick={triggerClose}
      />

      <aside
        id="invoice-modal-aside"
        className="fixed top-0 right-0 h-full z-[90] flex flex-col bg-white border-l border-bk-gold/30 shadow-2xl print:static print:w-full print:border-none print:shadow-none"
        style={{
          width: '420px',
          maxWidth: '100vw',
          transition: isClosing
            ? 'transform 0.65s cubic-bezier(0.4,0,0.6,1), opacity 0.65s ease'
            : 'transform 0.35s cubic-bezier(0.16,1,0.3,1)',
          transform: isClosing ? 'translateX(100%) scale(0.96)' : 'translateX(0) scale(1)',
          opacity: isClosing ? 0 : 1,
        }}
      >
        <div
          id="invoice-modal-header"
          className="flex items-center justify-between gap-2 px-4 py-3 border-b border-bk-gold/30 bg-white shrink-0 print:hidden"
        >
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-extrabold text-bk-red text-sm sm:text-base truncate">Invoice Preview</h3>
            <div className="inline-flex rounded-full bg-rose-50 border border-rose-200 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setBillView('customer')}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                  billView === 'customer'
                    ? 'bg-[#DC0914] text-white shadow-2xs'
                    : 'text-gray-600 hover:text-[#DC0914]'
                }`}
              >
                Customer Bill
              </button>
              <button
                type="button"
                onClick={() => setBillView('mini')}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                  billView === 'mini'
                    ? 'bg-[#DC0914] text-white shadow-2xs'
                    : 'text-gray-600 hover:text-[#DC0914]'
                }`}
              >
                Mini Bill
              </button>
            </div>
          </div>
          <button
            onClick={triggerClose}
            className="p-1.5 rounded-xl text-gray-400 hover:text-bk-charcoal hover:bg-gray-100 transition shrink-0"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div id="invoice-modal-body" className="flex-1 overflow-y-auto bg-white">
          <div id="invoice-print-area" className={`p-6 text-black ${billView === 'customer' ? 'block' : 'hidden print:block'}`}>
            <div className="flex flex-col items-center text-center mb-3">
              <div className="flex justify-center w-full text-center mb-2">
                <img src={logo2} alt={storeSettings?.storeName || 'Broasted Kozhi'} className="h-12 w-auto object-contain mx-auto" />
              </div>
              {addressLines.map((line, idx) => (
                <p key={idx} className="text-xs leading-snug text-black font-bold text-center">{line}</p>
              ))}
              {storeSettings?.phone && (
                <p className="text-xs leading-snug text-black font-extrabold mt-1 text-center">
                  Phone: {storeSettings.phone}
                </p>
              )}
            </div>

            <div className="border-t border-dashed border-black my-3" />

            <div className="flex justify-end mb-4">
              <span
                className="token-badge-print inline-block bg-black text-white px-3 py-1 text-base font-black tracking-wide uppercase"
                style={{
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                  WebkitTextFillColor: '#ffffff',
                }}
              >
                Token No: {tokenNo}
              </span>
            </div>

            <div className="grid grid-cols-3 items-end gap-2 pb-2 text-black">
              <div className="text-left min-w-0">
                <p className="text-[11px] font-bold text-black leading-tight">Invoice no</p>
                <p className="text-[13px] font-black text-black leading-tight mt-0.5 truncate">
                  {formatDisplayInvoiceNo(order.invoiceNo)}
                </p>
              </div>
              <div className="text-center min-w-0">
                <p className="text-[11px] font-bold text-black leading-tight">Date</p>
                <p className="text-[13px] font-black text-black leading-tight mt-0.5 tabular-nums">
                  {dateStr}
                </p>
              </div>
              <div className="text-right min-w-0">
                <p className="text-[11px] font-bold text-black leading-tight">Time</p>
                <p className="text-[13px] font-black text-black leading-tight mt-0.5 tabular-nums">
                  {timeStr}
                </p>
              </div>
            </div>

            <div className="w-full py-0.5">
              <svg
                viewBox={WAVE_DIVIDER_VIEWBOX}
                preserveAspectRatio="none"
                className="w-full h-[10px] block"
                aria-hidden="true"
              >
                <path
                  d={WAVE_DIVIDER_PATH}
                  fill="none"
                  stroke="#000000"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            <div className="flex justify-between items-end gap-3 pt-2 pb-2.5 border-b-[1.5px] border-black text-black">
              <div className="text-left min-w-0">
                <p className="text-[11px] font-bold text-black leading-tight">Billed to</p>
                <p className="text-[13px] font-black text-black leading-tight mt-0.5 truncate">
                  {order.customerName || 'Walk-in Customer'}
                </p>
              </div>
              <div className="text-right shrink-0">
                {order.customerPhone ? (
                  <>
                    <p className="text-[11px] font-bold text-black leading-tight">Phone</p>
                    <p className="text-[13px] font-black text-black leading-tight mt-0.5 tabular-nums">
                      {order.customerPhone}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-bold text-black leading-tight">Payment</p>
                    <p className="text-[13px] font-black text-black leading-tight mt-0.5">
                      {order.paymentMode}
                    </p>
                  </>
                )}
              </div>
            </div>

            <table className="w-full text-black mt-1 border-collapse">
              <thead>
                <tr className="border-b-[1.5px] border-black">
                  <th className="py-2 text-center text-[11px] font-extrabold text-black" style={{ width: '9%' }}>#</th>
                  <th className="py-2 pl-3 text-left text-[11px] font-extrabold text-black" style={{ width: '57%' }}>Item</th>
                  <th className="py-2 text-center text-[11px] font-extrabold text-black" style={{ width: '12%' }}>Qty</th>
                  <th className="py-2 text-right text-[11px] font-extrabold text-black" style={{ width: '22%' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it, idx) => (
                  <tr key={it.key || idx}>
                    <td className="py-2.5 align-middle text-center text-xs font-bold text-black tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pl-3 pr-2 align-middle">
                      <div className="text-[13px] font-black text-black leading-snug">
                        {it.name}
                      </div>
                      <div className="text-[11px] font-bold text-black leading-tight mt-0.5">
                        {it.variant ? `${it.variant} · ` : ''}{it.unitPrice.toFixed(2)} each
                      </div>
                    </td>
                    <td className="py-2.5 align-middle text-center text-[13px] font-extrabold text-black tabular-nums">
                      {it.qty}
                    </td>
                    <td className="py-2.5 align-middle text-right text-[13px] font-black text-black tabular-nums">
                      {(it.unitPrice * it.qty).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-dashed border-black pt-2.5 mt-1 space-y-1 text-xs text-black">
              <div className="flex justify-between items-center">
                <span className="font-bold text-black">
                  {order.items.length} {order.items.length === 1 ? 'item' : 'items'} · {totalQty} qty
                </span>
                <span className="font-extrabold text-black tabular-nums">
                  Subtotal {curr}{Number(order.subtotal || 0).toFixed(2)}
                </span>
              </div>
              {(() => {
                const disc = getOrderDiscountInfo(order);
                if (disc.amount <= 0) return null;
                return (
                  <div className="flex justify-between items-center font-extrabold text-black">
                    <span className="font-bold">{disc.label}</span>
                    <span className="tabular-nums">-{curr}{disc.amount.toFixed(2)}</span>
                  </div>
                );
              })()}
            </div>

            <div className="mt-1.5 space-y-1 text-xs text-black">
              <div className="flex justify-between items-center font-extrabold">
                <span className="text-black font-bold">Payment Mode</span>
                <span>{order.paymentMode}</span>
              </div>
              {isSplitPaymentOrder(order) && (() => {
                const { cash, upi } = getOrderPaymentAmounts(order);
                return (
                  <div className="pt-1 border-t border-dashed border-black space-y-0.5 text-[11.5px]">
                    <div className="flex justify-between font-extrabold">
                      <span>Cash Paid</span>
                      <span className="tabular-nums">{curr}{cash.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold">
                      <span>UPI Paid</span>
                      <span className="tabular-nums">{curr}{upi.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="invoice-total-row flex justify-between items-baseline text-lg font-black text-black mt-2.5 py-2 border-t-[1.5px] border-b-[1.5px] border-black">
              <span>Total</span>
              <span className="tabular-nums">{curr}{order.total.toFixed(2)}</span>
            </div>

            <p className="text-center text-xs font-black text-black mt-3">Terms &amp; Conditions</p>
            <p className="text-center text-[11px] font-extrabold text-black mt-0.5 max-w-[235px] mx-auto leading-snug">
              {storeSettings?.footerNote || 'Thank you for doing business with us.'}
            </p>
          </div>

          <div
            id="mini-bill-print-area"
            className={`px-2.5 py-3 print:pt-2 print:pl-2 print:pr-1 print:pb-1 print:w-full text-black print:break-before-page ${
              billView === 'mini' ? 'block' : 'hidden print:block'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-block border-[1.5px] border-black px-3 py-1 text-[11px] font-extrabold tracking-[0.14em] uppercase text-black">
                MINI BILL
              </span>
              <span
                className="token-badge-print inline-block bg-black text-white px-4 py-1.5 text-sm font-black tracking-wider uppercase"
                style={{
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                  WebkitTextFillColor: '#ffffff',
                }}
              >
                Token No: {tokenNo}
              </span>
            </div>

            <div className="grid grid-cols-3 items-end gap-1.5 pb-1.5 border-b-[1.5px] border-black text-black">
              <div className="text-left min-w-0">
                <p className="text-[10px] font-bold text-black leading-tight">Invoice no</p>
                <p className="text-xs font-black text-black leading-tight mt-0.5 whitespace-nowrap">
                  {formatDisplayInvoiceNo(order.invoiceNo)}
                </p>
              </div>
              <div className="text-center min-w-0">
                <p className="text-[10px] font-bold text-black leading-tight">Date</p>
                <p className="text-xs font-black text-black leading-tight mt-0.5 tabular-nums">
                  {dateStr}
                </p>
              </div>
              <div className="text-right min-w-0">
                <p className="text-[10px] font-bold text-black leading-tight">Time</p>
                <p className="text-xs font-black text-black leading-tight mt-0.5 tabular-nums">
                  {timeStr}
                </p>
              </div>
            </div>

            <div className="flex justify-between items-end gap-2 pt-1.5 pb-1.5 border-b-[1.5px] border-black text-black">
              <div className="text-left min-w-0">
                <p className="text-[10px] font-bold text-black leading-tight">Customer</p>
                <p className="text-xs font-black text-black leading-tight mt-0.5 truncate">
                  {order.customerName || 'Walk-in Customer'}
                </p>
              </div>
              <div className="text-right shrink-0">
                {order.customerPhone ? (
                  <>
                    <p className="text-[10px] font-bold text-black leading-tight">Phone</p>
                    <p className="text-xs font-black text-black leading-tight mt-0.5 tabular-nums">
                      {order.customerPhone}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[10px] font-bold text-black leading-tight">Payment</p>
                    <p className="text-xs font-black text-black leading-tight mt-0.5">
                      {order.paymentMode}
                    </p>
                  </>
                )}
              </div>
            </div>

            <table className="w-full text-black mt-0.5 border-collapse">
              <thead>
                <tr className="border-b-[1.5px] border-black">
                  <th className="py-1 text-center text-[10px] font-extrabold text-black" style={{ width: '8%' }}>#</th>
                  <th className="py-1 pl-2 text-left text-[10px] font-extrabold text-black" style={{ width: '58%' }}>Item</th>
                  <th className="py-1 text-center text-[10px] font-extrabold text-black" style={{ width: '12%' }}>Qty</th>
                  <th className="py-1 text-right text-[10px] font-extrabold text-black" style={{ width: '22%' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item, idx) => (
                  <tr key={item.key || idx}>
                    <td className="py-1 text-center text-[11px] font-extrabold align-top">{idx + 1}</td>
                    <td className="py-1 pl-2 text-left align-top">
                      <p className="text-[11px] font-black text-black leading-tight">
                        {item.name}
                        {item.variant ? (
                          <span className="font-bold text-[10px]"> ({item.variant})</span>
                        ) : null}
                      </p>
                    </td>
                    <td className="py-1 text-center text-[11px] font-black align-top tabular-nums">{item.qty}</td>
                    <td className="py-1 text-right text-[11px] font-black align-top tabular-nums">
                      {(item.unitPrice * item.qty).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="invoice-total-row flex justify-between items-baseline text-base font-black text-black mt-1.5 py-1.5 border-t-[1.5px] border-b-[1.5px] border-black">
              <span>Total ({totalQty} qty)</span>
              <span className="tabular-nums">{curr}{order.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div
          id="invoice-modal-footer"
          className="flex flex-col items-center gap-3 p-4 border-t border-bk-gold/30 bg-white shrink-0 print:hidden"
        >
          <div className="flex items-center gap-2">
            <svg width="44" height="44" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="22" cy="22" r={R} fill="none" stroke="#e5e7eb" strokeWidth="3" />
              <circle
                cx="22" cy="22" r={R}
                fill="none"
                stroke={countdown <= 5 ? '#E4212B' : '#2A1B1B'}
                strokeWidth="3"
                strokeDasharray={circ}
                strokeDashoffset={circ - progress}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
              />
              <text
                x="22" y="22"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11"
                fontWeight="800"
                fill={countdown <= 5 ? '#E4212B' : '#2A1B1B'}
                transform="rotate(90, 22, 22)"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {countdown}
              </text>
            </svg>
            <span className="text-xs font-medium text-bk-charcoal/60">
              Closing in{' '}
              <strong className={countdown <= 5 ? 'text-bk-red' : 'text-bk-charcoal'}>
                {countdown}s
              </strong>
            </span>
          </div>

          <button
            onClick={handlePrint}
            disabled={isPrinting}
            className={`w-full flex items-center justify-center gap-2 text-sm font-extrabold py-3.5 rounded-2xl shadow-lg transition-all duration-300 active:scale-95 relative overflow-hidden ${
              printDone
                ? 'bg-green-500 text-white'
                : 'bg-bk-charcoal hover:bg-black text-white'
            }`}
            style={{ transform: isPrinting ? 'scale(0.97)' : 'scale(1)' }}
          >
            {isPrinting && (
              <span
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.18) 50%, transparent 100%)',
                  animation: 'shimmerSweep 0.85s ease-in-out infinite',
                }}
              />
            )}

            {printDone ? (
              <>
                <CheckCircle2 size={18} className="animate-bounceIn" />
                Sent to Printer!
              </>
            ) : (
              <>
                <Printer size={18} className={isPrinting ? 'animate-printerBounce' : ''} />
                {isPrinting ? 'Printing…' : 'Print (Bill + Mini)'}
              </>
            )}
          </button>
        </div>
      </aside>

      <style>{`
        @keyframes shimmerSweep {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        @keyframes printerBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          30%       { transform: translateY(-4px) scale(1.1); }
          60%       { transform: translateY(2px) scale(0.95); }
        }
        @keyframes bounceIn {
          0%   { transform: scale(0.4); opacity: 0; }
          70%  { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); }
        }
        .animate-printerBounce { animation: printerBounce 0.5s ease-in-out infinite; }
        .animate-bounceIn      { animation: bounceIn 0.45s cubic-bezier(0.34,1.56,0.64,1) forwards; }
      `}</style>
    </>
  );
}

