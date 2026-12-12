import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  X,
  Check,
  AlertTriangle,
  XCircle,
  ShoppingBag,
  Phone,
  User,
  ReceiptText,
  Flame,
  Trash2,
  Minimize2,
} from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import { formatDisplayInvoiceNo, parseInvoiceNo, formatInvoiceNo } from '../../utils/invoiceUtils';
import logo2 from '../../assets/Logo/Logo_2.png';

const NUMBER_WORDS = {
  one: 1, a: 1, an: 1, single: 1,
  two: 2, double: 2,
  three: 3, triple: 3,
  four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
};

// Common phonetic replacements for menu items & actions
const PHONETIC_MAP = {
  mashroom: 'mushroom',
  vings: 'wings',
  brosted: 'broasted',
  roast: 'broasted',
  paner: 'paneer',
  mohit: 'mojito',
  mojitoo: 'mojito',
  periperi: 'peri peri',
  moru: 'moru',
  chick: 'chicken',
  chiken: 'chicken',
  burgr: 'burger',
  fris: 'fries',
};

const WAVE_BARS_LEFT = [
  { height: '18px', delay: '0ms', tone: 'bg-bk-gold' },
  { height: '28px', delay: '140ms', tone: 'bg-bk-red' },
  { height: '22px', delay: '280ms', tone: 'bg-amber-400' },
  { height: '32px', delay: '100ms', tone: 'bg-bk-red' },
  { height: '20px', delay: '360ms', tone: 'bg-bk-gold' },
];

const WAVE_BARS_RIGHT = [
  { height: '20px', delay: '200ms', tone: 'bg-bk-gold' },
  { height: '32px', delay: '60ms', tone: 'bg-bk-red' },
  { height: '22px', delay: '320ms', tone: 'bg-amber-400' },
  { height: '28px', delay: '180ms', tone: 'bg-bk-red' },
  { height: '18px', delay: '400ms', tone: 'bg-bk-gold' },
];

const QUICK_COMMANDS = [
  { cmd: 'add 2 mushroom wings', label: '"Add 2 mushroom wings"', icon: Flame },
  { cmd: 'customer name Rajesh', label: '"Customer name Rajesh"', icon: User },
  { cmd: 'phone 9842155670', label: '"Phone 9842155670"', icon: Phone },
  { cmd: 'proceed bill', label: '"Proceed bill"', icon: ShoppingBag },
  { cmd: 'details of invoice 8', label: '"Details of invoice 8"', icon: ReceiptText },
  { cmd: 'clear cart', label: '"Clear cart"', icon: Trash2 },
];

function parseQuantity(str) {
  const words = str.toLowerCase().split(/\s+/);
  for (const word of words) {
    if (NUMBER_WORDS[word]) return NUMBER_WORDS[word];
    const num = parseInt(word, 10);
    if (!isNaN(num) && num > 0 && num < 100) return num;
  }
  return 1;
}

function speakFeedback(text) {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('TTS Error:', e);
    }
  }
}

export default function VoiceAssistant({ onViewOrder }) {
  const {
    categories,
    addToCart,
    clearCart,
    setIsCartOpen,
    setCustomerName,
    setCustomerPhone,
    orders,
  } = useBilling();

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastAction, setLastAction] = useState(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const isSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const actionTimerRef = useRef(null);

  const showActionToast = (actionObj) => {
    setLastAction(actionObj);
    if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    actionTimerRef.current = setTimeout(() => {
      setLastAction(null);
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    };
  }, []);

  const allMenuItems = useCallback(() => {
    if (!categories || !Array.isArray(categories)) return [];
    return categories.flatMap((cat) =>
      (cat.items || []).map((item) => ({ ...item, categoryName: cat.name }))
    );
  }, [categories]);

  // ── Smart Speech Command Processor ──
  const processCommand = useCallback(
    (rawTranscript) => {
      if (!rawTranscript || !rawTranscript.trim()) return;

      let cleanText = rawTranscript.toLowerCase().trim();

      Object.entries(PHONETIC_MAP).forEach(([wrong, right]) => {
        cleanText = cleanText.replace(new RegExp(`\\b${wrong}\\b`, 'g'), right);
      });

      // 1. Customer Phone Number command
      const phoneDigits = cleanText.replace(/\D/g, '');
      if (
        phoneDigits.length >= 10 &&
        (cleanText.includes('phone') ||
          cleanText.includes('mobile') ||
          cleanText.includes('number') ||
          cleanText.includes('contact') ||
          cleanText.includes('call'))
      ) {
        const phoneNum = phoneDigits.slice(-10);
        setCustomerPhone(phoneNum);
        const msg = `Customer phone set to ${phoneNum}`;
        showActionToast({ type: 'success', text: `Phone set to ${phoneNum}` });
        speakFeedback(msg);
        return;
      }

      // 2. Customer Name command
      if (
        cleanText.includes('customer name') ||
        cleanText.includes('name is') ||
        cleanText.startsWith('name ') ||
        cleanText.startsWith('customer ')
      ) {
        const namePart = cleanText
          .replace(/customer name/g, '')
          .replace(/name is/g, '')
          .replace(/name/g, '')
          .replace(/customer/g, '')
          .trim();

        if (namePart && !namePart.match(/^\d+$/)) {
          const capitalized = namePart.replace(/\b\w/g, (c) => c.toUpperCase());
          setCustomerName(capitalized);
          const msg = `Customer name set to ${capitalized}`;
          showActionToast({ type: 'success', text: `Customer: ${capitalized}` });
          speakFeedback(msg);
          return;
        }
      }

      // 3. Invoice lookup command (supports "BK-2026-1", "2026 1", or short sequence "invoice 1")
      if (
        cleanText.includes('invoice') ||
        cleanText.includes('in voice') ||
        cleanText.includes('invis') ||
        cleanText.includes('show bill') ||
        cleanText.includes('bill details')
      ) {
        const yearSeqMatch = cleanText.match(/(20\d{2})\D+(\d+)/);
        const numberTokens = cleanText.match(/\d+/g);
        if (yearSeqMatch || numberTokens) {
          let foundOrder = null;
          let targetLabel = '';

          if (yearSeqMatch) {
            const yr = Number(yearSeqMatch[1]);
            const sq = Number(yearSeqMatch[2]);
            const code = formatInvoiceNo(yr, sq);
            targetLabel = code;
            foundOrder = orders.find(
              (o) => String(o.invoiceNo).toUpperCase() === code.toUpperCase()
            );
          } else if (numberTokens) {
            const sq = Number(numberTokens[numberTokens.length - 1]);
            const curYearCode = formatInvoiceNo(new Date().getFullYear(), sq);
            targetLabel = curYearCode;
            foundOrder =
              orders.find((o) => String(o.invoiceNo).toUpperCase() === curYearCode.toUpperCase()) ||
              orders.find((o) => {
                const p = parseInvoiceNo(o.invoiceNo);
                return p && p.seq === sq;
              });
          }

          if (foundOrder) {
            const disp = formatDisplayInvoiceNo(foundOrder.invoiceNo);
            onViewOrder?.(foundOrder);
            const msg = `Showing details for Invoice ${disp}`;
            showActionToast({ type: 'success', text: `Invoice ${disp} opened` });
            speakFeedback(msg);
            return;
          }
          const msg = `Invoice ${targetLabel} not found`;
          showActionToast({ type: 'error', text: `Invoice ${targetLabel} not found` });
          speakFeedback(msg);
          return;
        }
      }

      // 4. Proceed / Checkout bill command
      const checkoutKeywords = [
        'proceed', 'checkout', 'check out', 'seat bill', 'seed bill', 'set bill',
        'sweet bill', 'receipt', 'suit bill', 'feed bill', 'speed bill', 'see bill',
        'sea bill', 'open cart', 'view order', 'show order', 'generate invoice',
        'finish order', 'complete order', 'pay', 'billing', 'bill',
      ];

      const matchesCheckout = checkoutKeywords.some((kw) => cleanText.includes(kw));
      if (
        matchesCheckout &&
        !cleanText.includes('add') &&
        !cleanText.includes('order') &&
        !cleanText.includes('details')
      ) {
        setIsCartOpen(true);
        const msg = 'Opening order bill';
        showActionToast({ type: 'success', text: 'Opening Current Order & Checkout' });
        speakFeedback(msg);
        return;
      }

      // 5. Clear Cart command
      if (
        cleanText.includes('clear cart') ||
        cleanText.includes('reset order') ||
        cleanText.includes('clear order') ||
        cleanText.includes('empty cart') ||
        cleanText.includes('remove all')
      ) {
        clearCart();
        const msg = 'Order cart cleared';
        showActionToast({ type: 'success', text: 'Current cart cleared' });
        speakFeedback(msg);
        return;
      }

      // 6. Smart Menu Item Matching Engine
      const items = allMenuItems();
      let bestMatch = null;
      let highestScore = 0;

      items.forEach((item) => {
        const itemNameClean = item.name.toLowerCase().replace(/[^a-z0-9\s]/g, '');
        const wordsInItem = itemNameClean.split(/\s+/).filter((w) => w.length > 2);

        let score = 0;
        if (cleanText.includes(itemNameClean)) score += 10;
        wordsInItem.forEach((word) => {
          if (cleanText.includes(word)) score += 3;
        });

        if (score > highestScore) {
          highestScore = score;
          bestMatch = item;
        }
      });

      if (bestMatch && highestScore >= 3) {
        const qty = parseQuantity(cleanText);
        const hasVariants = !!bestMatch.prices && Object.keys(bestMatch.prices).length > 0;
        let variant = null;
        if (hasVariants) {
          const keys = Object.keys(bestMatch.prices);
          const matchedKey = keys.find((k) => cleanText.includes(k.toLowerCase()));
          variant = matchedKey || (bestMatch.prices.Normal !== undefined ? 'Normal' : keys[0]);
        }
        const price = hasVariants ? bestMatch.prices[variant] : bestMatch.price;

        for (let i = 0; i < qty; i++) {
          addToCart(bestMatch, variant, price);
        }

        const msg = `Added ${qty} ${bestMatch.name} to bill`;
        showActionToast({ type: 'success', text: `+${qty} ${bestMatch.name} (₹${price * qty})` });
        speakFeedback(msg);
        return;
      }

      showActionToast({ type: 'warning', text: `Unrecognized: "${rawTranscript}"` });
    },
    [allMenuItems, addToCart, clearCart, setIsCartOpen, setCustomerName, setCustomerPhone, orders, onViewOrder]
  );

  // Initialize SpeechRecognition API
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onresult = (event) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        currentTranscript += event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          processCommand(event.results[i][0].transcript);
        }
      }
      setTranscript(currentTranscript);

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        setTranscript('');
      }, 3500);
    };

    recognition.onerror = (event) => {
      console.warn('Speech Recognition Error:', event.error);
      if (event.error === 'not-allowed') {
        setIsListening(false);
        showActionToast({ type: 'error', text: 'Microphone permission denied by browser/system.' });
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current?.shouldBeListening) {
        try {
          recognition.start();
        } catch (e) {
          console.warn('Recognition restart error:', e);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {}
    };
  }, [processCommand]);

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.shouldBeListening = false;
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
    setShowDrawer(false);
    speakFeedback('Voice assistant off');
  };

  // Toggle Microphone ON / OFF
  const toggleListening = async () => {
    if (!isSupported) {
      alert('Speech Recognition is not supported by your browser. Please use Google Chrome or Microsoft Edge.');
      return;
    }

    if (isListening) {
      stopListening();
    } else {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        if (recognitionRef.current) {
          recognitionRef.current.shouldBeListening = true;
          recognitionRef.current.start();
          setIsListening(true);
          setShowDrawer(true);
          speakFeedback('Voice assistant listening');
        }
      } catch (err) {
        console.error('Microphone Access Error:', err);
        showActionToast({ type: 'error', text: 'Please allow Microphone access in your browser settings.' });
        alert('Microphone permission required! Please allow microphone access in your browser settings.');
      }
    }
  };

  const handlePillClick = (cmdText) => {
    processCommand(cmdText);
  };

  return (
    <>
      {/* ── Header Action Pill Button (Brand Crimson & Gold Palette) ── */}
      <button
        type="button"
        onClick={toggleListening}
        title={isListening ? 'Click to Turn Off AI Voice' : 'Click to Enable AI Voice Billing'}
        className={`group flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all duration-300 active:scale-95 border shrink-0 ${
          isListening
            ? 'btn-sheen bg-gradient-to-r from-[#E4212B] via-[#d71923] to-[#B8151E] text-white border-bk-gold/70 shadow-[0_6px_18px_rgba(228,33,43,0.34)]'
            : 'bg-[#fffaf2] hover:bg-white text-bk-charcoal border-bk-gold/45 hover:border-bk-red/50 shadow-2xs hover:shadow-sm'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {isListening ? (
            <>
              <span className="animate-voice-orb absolute inset-0 rounded-full bg-bk-gold" />
              <Mic size={15} className="text-white relative z-10" />
            </>
          ) : (
            <Mic size={15} className="text-bk-red transition-transform duration-200 group-hover:scale-110" />
          )}
        </div>
        <span className="hidden sm:inline tracking-tight">
          {isListening ? 'AI Voice Active' : 'AI Voice'}
        </span>
        {isListening && (
          <span className="w-2 h-2 rounded-full bg-bk-gold animate-pulse shrink-0" />
        )}
      </button>

      {/* ── Portaled White-Box Floating Assistant (Bottom-Right Viewport, Unclipped) ── */}
      {showDrawer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-[65] w-[350px] sm:w-[395px] bg-white text-bk-charcoal rounded-3xl shadow-[0_22px_55px_rgba(42,27,27,0.18)] border border-bk-gold/50 overflow-hidden animate-slideUp">
            {/* Top Brand Crimson & Gold Ribbon */}
            <div className="h-1.5 w-full bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />

            <div className="p-4 space-y-3">
              {/* Brand Logo Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-bk-gold/25">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-10 h-10 rounded-2xl bg-[#fffaf2] border border-bk-gold/50 flex items-center justify-center p-1 shadow-2xs shrink-0">
                    {isListening && (
                      <span className="animate-voice-orb absolute -inset-1 rounded-2xl border-2 border-bk-red/60 pointer-events-none" />
                    )}
                    <img
                      src={logo2}
                      alt="Broasted Kozhi"
                      className="w-full h-full object-contain rounded-xl relative z-10"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-black text-bk-charcoal tracking-tight truncate">
                        BK AI Voice
                      </h4>
                      <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold bg-bk-gold/20 text-bk-gold-dark px-1.5 py-0.5 rounded-full border border-bk-gold/40">
                        <Sparkles size={9} /> Smart
                      </span>
                    </div>
                    <p className="text-[11px] font-bold flex items-center gap-1.5 mt-0.5 text-bk-red">
                      <span className="relative flex h-2 w-2">
                        {isListening && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-bk-red opacity-75" />
                        )}
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-bk-red" />
                      </span>
                      <span>{isListening ? 'Listening live for orders' : 'Paused'}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={stopListening}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-bk-red text-bk-red hover:text-white border border-red-200 hover:border-bk-red text-[11px] font-extrabold transition-all duration-200 active:scale-95"
                    title="Turn off Voice Assistant"
                  >
                    <MicOff size={12} />
                    <span>Stop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDrawer(false)}
                    className="w-8 h-8 rounded-xl bg-[#fffaf2] hover:bg-amber-100/70 text-bk-charcoal/70 hover:text-bk-charcoal border border-bk-gold/30 flex items-center justify-center transition active:scale-90"
                    title="Minimize widget (keeps listening)"
                  >
                    <Minimize2 size={14} />
                  </button>
                </div>
              </div>

              {/* Studio Voice Wave + Pulsing Logo-Palette Orb */}
              <div className="bg-gradient-to-r from-[#fff8ec] via-[#fffdf9] to-[#fff8ec] rounded-2xl px-4 py-3 border border-bk-gold/40 flex items-center justify-center gap-3 shadow-inner">
                <div className="flex items-center gap-1.5 h-8">
                  {WAVE_BARS_LEFT.map((bar, i) => (
                    <span
                      key={`l-${i}`}
                      className={`w-1.5 rounded-full ${bar.tone} ${
                        isListening ? 'animate-voice-wave' : 'opacity-40'
                      }`}
                      style={{ height: bar.height, animationDelay: bar.delay }}
                    />
                  ))}
                </div>

                <div className="relative flex items-center justify-center shrink-0">
                  {isListening && (
                    <>
                      <span className="animate-voice-orb absolute w-11 h-11 rounded-full bg-bk-gold/55" />
                      <span
                        className="animate-voice-orb absolute w-11 h-11 rounded-full bg-bk-red/40"
                        style={{ animationDelay: '0.6s' }}
                      />
                    </>
                  )}
                  <div className="relative z-10 w-10 h-10 rounded-full bg-gradient-to-br from-bk-red via-[#d71923] to-bk-gold text-white shadow-[0_6px_18px_rgba(228,33,43,0.34)] flex items-center justify-center">
                    <Mic size={18} />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 h-8">
                  {WAVE_BARS_RIGHT.map((bar, i) => (
                    <span
                      key={`r-${i}`}
                      className={`w-1.5 rounded-full ${bar.tone} ${
                        isListening ? 'animate-voice-wave' : 'opacity-40'
                      }`}
                      style={{ height: bar.height, animationDelay: bar.delay }}
                    />
                  ))}
                </div>
              </div>

              {/* Crisp Upright Transcript Box (No Italic / Latin Style) */}
              <div className="bg-[#fffaf2] rounded-2xl px-3.5 py-2.5 min-h-[48px] max-h-24 overflow-y-auto border border-bk-gold/40 flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-white border border-bk-gold/40 flex items-center justify-center text-bk-red shrink-0 mt-0.5">
                  <Volume2 size={13} />
                </div>
                <p className="text-xs text-bk-charcoal font-semibold leading-relaxed not-italic flex-1">
                  {transcript
                    ? `"${transcript}"`
                    : 'Speak a command such as "Add 2 Mushroom Wings" or "Proceed bill"'}
                </p>
              </div>

              {/* Action Feedback Pill */}
              {lastAction && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 border shadow-2xs transition-all duration-300 animate-fadeSlideUp not-italic ${
                    lastAction.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : lastAction.type === 'error'
                      ? 'bg-red-50 text-bk-red border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}
                >
                  {lastAction.type === 'success' && (
                    <Check size={15} className="text-emerald-600 shrink-0" />
                  )}
                  {lastAction.type === 'warning' && (
                    <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                  )}
                  {lastAction.type === 'error' && (
                    <XCircle size={15} className="text-bk-red shrink-0" />
                  )}
                  <span className="truncate flex-1">{lastAction.text}</span>
                </div>
              )}

              {/* Quick Voice Command Chips (White Cards, Brand Palette, Zero Italic) */}
              <div className="pt-2 border-t border-bk-gold/25 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/70">
                    Tap or Speak Command
                  </span>
                  <span className="text-[9.5px] font-extrabold text-bk-red bg-red-50 border border-red-100 px-2 py-0.5 rounded-full">
                    Auto-Phonetic
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {QUICK_COMMANDS.map((item) => {
                    const CmdIcon = item.icon;
                    return (
                      <button
                        key={item.cmd}
                        type="button"
                        onClick={() => handlePillClick(item.cmd)}
                        className="group/cmd flex items-center gap-1.5 bg-[#fffdf9] hover:bg-[#fff6e6] text-left px-2.5 py-2 rounded-xl border border-bk-gold/35 hover:border-bk-red/45 text-[11px] font-bold text-bk-charcoal transition-all duration-200 hover:-translate-y-0.5 active:scale-95 shadow-2xs not-italic"
                      >
                        <CmdIcon
                          size={12.5}
                          className="text-bk-red group-hover/cmd:scale-110 transition-transform shrink-0"
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ── Minimized Active Re-Open Pill (Bottom-Right when Listening in Background) ── */}
      {isListening &&
        !showDrawer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-[65] flex items-center gap-1.5 bg-white border border-bk-gold/60 rounded-full pl-2 pr-1.5 py-1.5 shadow-[0_12px_32px_rgba(42,27,27,0.18)] animate-fadeSlideUp">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              className="flex items-center gap-2 pr-2 text-xs font-extrabold text-bk-charcoal hover:text-bk-red transition cursor-pointer"
              title="Open Voice Assistant panel"
            >
              <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-bk-red to-bk-gold text-white">
                <span className="animate-voice-orb absolute inset-0 rounded-full bg-bk-red/50" />
                <Mic size={12} className="relative z-10" />
              </span>
              <span>BK Voice Listening</span>
            </button>
            <button
              type="button"
              onClick={stopListening}
              className="w-6 h-6 rounded-full bg-red-50 hover:bg-bk-red text-bk-red hover:text-white flex items-center justify-center transition"
              title="Stop Voice Assistant"
            >
              <X size={12} />
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
