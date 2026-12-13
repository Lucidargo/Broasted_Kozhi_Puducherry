import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut, RotateCcw, Monitor } from 'lucide-react';
import { useBilling, MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } from '../context/useBilling';

const ZOOM_PRESETS = [
  { value: 80, label: 'Compact' },
  { value: 90, label: 'Cozy' },
  { value: 100, label: 'Default' },
  { value: 110, label: 'Large' },
  { value: 125, label: 'XL View' },
];

export default function ZoomControl() {
  const { zoomLevel, zoomIn, zoomOut, resetZoom, setZoomLevel } = useBilling();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const isCustomZoom = zoomLevel !== 100;

  return (
    <div ref={wrapperRef} className="relative flex items-center shrink-0">
      {/* Compact Header Capsule: [ - | 100% | + ] */}
      <div
        className={`flex items-center p-0.5 rounded-xl border shadow-2xs transition-all duration-200 ${
          isCustomZoom || isOpen
            ? 'bg-white border-bk-red/40 shadow-sm'
            : 'bg-[#fffaf2] border-bk-gold/45 hover:border-bk-gold'
        }`}
      >
        <button
          type="button"
          onClick={() => zoomOut(false)}
          disabled={zoomLevel <= MIN_ZOOM}
          title={`Zoom Out (${MIN_ZOOM}% min) · Ctrl -`}
          className="p-1.5 rounded-lg text-bk-charcoal/75 hover:text-bk-red hover:bg-red-50 disabled:opacity-35 disabled:pointer-events-none transition active:scale-90 cursor-pointer"
        >
          <ZoomOut size={14} strokeWidth={2.4} />
        </button>

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          title="Display Scale & Zoom Presets (Ctrl 0 to reset)"
          className={`px-2 py-1 rounded-lg text-[11px] font-black tabular-nums transition active:scale-95 cursor-pointer flex items-center gap-1 ${
            isCustomZoom
              ? 'text-bk-red bg-red-50/80 hover:bg-red-100/80'
              : 'text-bk-charcoal hover:bg-bk-gold/15'
          }`}
        >
          <span>{zoomLevel}%</span>
        </button>

        <button
          type="button"
          onClick={() => zoomIn(false)}
          disabled={zoomLevel >= MAX_ZOOM}
          title={`Zoom In (${MAX_ZOOM}% max) · Ctrl +`}
          className="p-1.5 rounded-lg text-bk-charcoal/75 hover:text-bk-red hover:bg-red-50 disabled:opacity-35 disabled:pointer-events-none transition active:scale-90 cursor-pointer"
        >
          <ZoomIn size={14} strokeWidth={2.4} />
        </button>
      </div>

      {/* Anchored White Zoom Popover Card (always locked below capsule at any zoom) */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2.5 w-72 bg-white border border-bk-gold/50 rounded-2xl shadow-[0_20px_48px_rgba(42,27,27,0.18)] z-[80] overflow-hidden animate-fadeSlideUp">
          {/* Brand Crimson-to-Gold Top Bar */}
          <div className="h-1 w-full bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />

          <div className="p-3.5 space-y-3">
            {/* Header Row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-red-50 border border-red-100 text-bk-red flex items-center justify-center">
                  <Monitor size={14} />
                </div>
                <div>
                  <h4 className="text-xs font-black text-bk-charcoal leading-none">
                    Display Zoom
                  </h4>
                  <p className="text-[10px] font-semibold text-bk-charcoal/50 mt-0.5">
                    Adjust screen scale
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-bk-red bg-red-50 border border-red-200 px-2 py-0.5 rounded-full tabular-nums">
                  {zoomLevel}%
                </span>
                {isCustomZoom && (
                  <button
                    type="button"
                    onClick={() => resetZoom(false)}
                    title="Reset to 100%"
                    className="p-1 rounded-lg bg-[#fffaf2] hover:bg-bk-gold/25 text-bk-charcoal/70 hover:text-bk-charcoal border border-bk-gold/40 transition active:scale-90 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Range Slider */}
            <div className="bg-[#fffaf2] border border-bk-gold/35 rounded-xl p-2.5 space-y-1.5">
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={ZOOM_STEP}
                value={zoomLevel}
                onChange={(e) => setZoomLevel(Number(e.target.value), false)}
                aria-label="Zoom Percentage"
                className="w-full h-1.5 accent-bk-red cursor-pointer rounded-lg"
              />
              <div className="flex items-center justify-between text-[9.5px] font-bold text-bk-charcoal/50 tabular-nums">
                <span>{MIN_ZOOM}%</span>
                <span>100%</span>
                <span>{MAX_ZOOM}%</span>
              </div>
            </div>

            {/* Quick 1-Tap Presets */}
            <div className="grid grid-cols-5 gap-1">
              {ZOOM_PRESETS.map((preset) => {
                const active = zoomLevel === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setZoomLevel(preset.value, false)}
                    className={`py-1.5 px-1 rounded-xl border text-center transition-all duration-150 active:scale-95 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-b from-bk-red to-bk-red-dark text-white border-bk-red shadow-sm'
                        : 'bg-white hover:bg-[#fffaf2] text-bk-charcoal border-bk-gold/35 hover:border-bk-red/40'
                    }`}
                  >
                    <div className="text-[10.5px] font-black tabular-nums leading-tight">
                      {preset.value}%
                    </div>
                    <div
                      className={`text-[8.5px] font-bold leading-tight mt-0.5 ${
                        active ? 'text-white/85' : 'text-bk-charcoal/50'
                      }`}
                    >
                      {preset.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Shortcut Legend */}
            <div className="pt-2 border-t border-bk-gold/25 flex items-center justify-between text-[10px] font-bold text-bk-charcoal/55">
              <span>Shortcuts</span>
              <span className="text-bk-charcoal/75">Ctrl + / Ctrl - / Ctrl 0</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Auto-fading global HUD shown across all views when zooming via Ctrl + / Ctrl - / Ctrl 0 */
export function ZoomToastHud() {
  const { zoomHudVisible, zoomLevel, zoomIn, zoomOut, resetZoom } = useBilling();

  if (!zoomHudVisible || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-1.5 bg-white/95 backdrop-blur-md border border-bk-gold/60 rounded-full px-2.5 py-1.5 shadow-[0_14px_36px_rgba(42,27,27,0.22)] animate-fadeSlideUp print:hidden">
      <button
        type="button"
        onClick={() => zoomOut(true)}
        disabled={zoomLevel <= MIN_ZOOM}
        className="w-7 h-7 rounded-full hover:bg-red-50 text-bk-charcoal hover:text-bk-red flex items-center justify-center disabled:opacity-35 transition cursor-pointer"
        title="Zoom Out"
      >
        <ZoomOut size={14} />
      </button>

      <div className="px-2 text-xs font-black text-bk-charcoal tabular-nums min-w-[48px] text-center">
        {zoomLevel}%
      </div>

      <button
        type="button"
        onClick={() => zoomIn(true)}
        disabled={zoomLevel >= MAX_ZOOM}
        className="w-7 h-7 rounded-full hover:bg-red-50 text-bk-charcoal hover:text-bk-red flex items-center justify-center disabled:opacity-35 transition cursor-pointer"
        title="Zoom In"
      >
        <ZoomIn size={14} />
      </button>

      {zoomLevel !== 100 && (
        <button
          type="button"
          onClick={() => resetZoom(true)}
          className="text-[10.5px] font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 px-2 py-0.5 rounded-full transition cursor-pointer ml-0.5"
        >
          Reset
        </button>
      )}
    </div>,
    document.body
  );
}
