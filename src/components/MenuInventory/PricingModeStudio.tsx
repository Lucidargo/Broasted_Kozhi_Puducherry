import { useState, useRef, useEffect, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  Check,
  X,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  BookmarkPlus,
  RotateCcw,
  Edit2,
  Eye,
} from 'lucide-react';
import {
  VARIANT_ICON_OPTIONS,
  VARIANT_ICON_MAP,
  guessDefaultIconId,
  detectMatchingPresetId,
} from '../../utils/variantConfig';
import type { PricingMode, VariantOption } from '../../types/billing';

export interface VariantFormRow {
  name: string;
  icon: string;
  price: string;
  iconPinned?: boolean;
}

interface DraftVariantRow {
  name: string;
  icon: string;
  defaultPrice: string;
}

const QUICK_SINGLE_PRICES = [79, 89, 99, 109, 149, 179, 199] as const;
const SMART_NEXT_VARIANTS = [
  { name: 'Normal', icon: 'circle', offset: 0 },
  { name: 'Nashville', icon: 'flame', offset: 20 },
  { name: 'Korean', icon: 'sparkles', offset: 20 },
  { name: 'Tandoori', icon: 'chef', offset: 20 },
  { name: 'Peri Peri', icon: 'zap', offset: 20 },
  { name: 'Cheese', icon: 'pizza', offset: 25 },
] as const;

interface IconPickerPopoverProps {
  value: string;
  onChange: (iconId: string) => void;
  onClose?: () => void;
}

export function IconPickerPopover({ value, onChange, onClose }: IconPickerPopoverProps) {
  return (
    <div
      className="mt-2 p-2.5 bg-white rounded-2xl border border-bk-gold/60 shadow-xl animate-fadeSlideUp z-30"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-bk-charcoal/65">
          Choose Variant Icon
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[10px] font-bold text-gray-400 hover:text-bk-red px-1.5 py-0.5 rounded-md"
        >
          Done
        </button>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {VARIANT_ICON_OPTIONS.map((opt) => {
          const OptIcon = opt.Icon;
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              title={opt.label}
              onClick={() => {
                onChange(opt.id);
                onClose?.();
              }}
              className={`flex flex-col items-center justify-center p-1.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-red-50 border-bk-red text-bk-red ring-1 ring-bk-red/20 shadow-2xs scale-[1.03]'
                  : 'bg-[#fffaf2] border-bk-gold/30 text-bk-charcoal/70 hover:border-bk-red/45 hover:text-bk-red hover:bg-white'
              }`}
            >
              <OptIcon size={15} strokeWidth={2.2} />
              <span className="text-[8.5px] font-bold truncate w-full text-center mt-0.5 leading-tight">
                {opt.label.split('/')[0].trim()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SavePresetPayload {
  id?: string;
  name: string;
  description?: string;
  variants: VariantOption[];
}

interface ItemPricingSectionProps {
  isVariantPrice: boolean;
  onToggleVariantMode: (enabled: boolean) => void;
  singlePrice: string;
  onChangeSinglePrice: (price: string) => void;
  variants: VariantFormRow[];
  onChangeVariants: (variants: VariantFormRow[]) => void;
  pricingModes: PricingMode[];
  onSavePricingMode?: (mode: SavePresetPayload) => PricingMode | null | void;
  onOpenModesManager?: () => void;
}

/**
 * Rich Pricing Mode & Variant Icon section embedded inside Add/Edit Menu Item modal.
 */
export function ItemPricingSection({
  isVariantPrice,
  onToggleVariantMode,
  singlePrice,
  onChangeSinglePrice,
  variants,
  onChangeVariants,
  pricingModes,
  onSavePricingMode,
  onOpenModesManager,
}: ItemPricingSectionProps) {
  const [openIconRowIdx, setOpenIconRowIdx] = useState<number | null>(null);
  const [previewSelectedIdx, setPreviewSelectedIdx] = useState(0);
  const [showSavePresetBox, setShowSavePresetBox] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [presetSavedToast, setPresetSavedToast] = useState('');
  const templateScrollRef = useRef<HTMLDivElement | null>(null);

  const activePresetId = isVariantPrice
    ? detectMatchingPresetId(
        variants.map((v) => v.name),
        pricingModes
      )
    : null;

  const scrollTemplates = (dir: number) => {
    templateScrollRef.current?.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isVariantPrice || !activePresetId || activePresetId === 'custom') return;
    const container = templateScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLElement>(`[data-preset-id="${activePresetId}"]`);
    if (!activeBtn) return;
    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    const targetLeft =
      bRect.left - cRect.left + container.scrollLeft + bRect.width / 2 - cRect.width / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [activePresetId, isVariantPrice]);

  const handleSelectPreset = (mode: PricingMode) => {
    const existingPriceByLower = new Map<string, string>();
    variants.forEach((v) => {
      const k = String(v.name || '').trim().toLowerCase();
      if (k && v.price !== '' && Number.isFinite(Number(v.price))) {
        existingPriceByLower.set(k, String(v.price));
      }
    });

    const baseFallback =
      existingPriceByLower.get('normal') ||
      (singlePrice && Number(singlePrice) > 0 ? String(singlePrice) : '');

    const nextRows: VariantFormRow[] = (mode.variants || []).map((mv, idx) => {
      const lower = String(mv.name || '').trim().toLowerCase();
      let rowPrice = existingPriceByLower.get(lower);
      if (rowPrice === undefined) {
        if (idx === 0 && baseFallback) {
          rowPrice = baseFallback;
        } else if (baseFallback && mv.defaultPrice && mode.variants[0]?.defaultPrice) {
          const diff = Number(mv.defaultPrice) - Number(mode.variants[0].defaultPrice);
          rowPrice = String(Math.max(0, Number(baseFallback) + diff));
        } else {
          rowPrice = String(mv.defaultPrice ?? 99);
        }
      }
      return {
        name: mv.name,
        icon: mv.icon || guessDefaultIconId(mv.name),
        price: rowPrice,
        iconPinned: true,
      };
    });

    onChangeVariants(nextRows);
    setOpenIconRowIdx(null);
    setPreviewSelectedIdx(0);
  };

  const handleUpdateRow = (idx: number, patch: Partial<VariantFormRow>) => {
    const next = variants.map((row, i) => {
      if (i !== idx) return row;
      const updated: VariantFormRow = { ...row, ...patch };
      if (patch.name !== undefined && !row.iconPinned) {
        updated.icon = guessDefaultIconId(patch.name);
      }
      if (patch.icon !== undefined) {
        updated.iconPinned = true;
      }
      return updated;
    });
    onChangeVariants(next);
  };

  const handleAddVariantRow = () => {
    const usedLower = new Set(variants.map((v) => String(v.name || '').trim().toLowerCase()));
    const suggestion = SMART_NEXT_VARIANTS.find((s) => !usedLower.has(s.name.toLowerCase()));
    const basePrice = Number(variants[0]?.price) || Number(singlePrice) || 99;
    const nextRow: VariantFormRow = suggestion
      ? {
          name: suggestion.name,
          icon: suggestion.icon,
          price: String(basePrice + suggestion.offset),
          iconPinned: false,
        }
      : {
          name: `Option ${variants.length + 1}`,
          icon: 'star',
          price: String(basePrice + 20),
          iconPinned: false,
        };
    onChangeVariants([...variants, nextRow]);
  };

  const handleRemoveVariantRow = (idx: number) => {
    if (variants.length <= 1) return;
    const next = variants.filter((_, i) => i !== idx);
    onChangeVariants(next);
    if (openIconRowIdx === idx) setOpenIconRowIdx(null);
    if (previewSelectedIdx >= next.length) setPreviewSelectedIdx(0);
  };

  const handleSaveCurrentAsPreset = () => {
    if (!newPresetName.trim()) return;
    const created = onSavePricingMode?.({
      name: newPresetName.trim(),
      variants: variants.map((v) => ({
        name: v.name,
        icon: v.icon || 'circle',
        defaultPrice: Number(v.price) || 99,
      })),
    });
    if (created) {
      setNewPresetName('');
      setShowSavePresetBox(false);
      setPresetSavedToast(`Saved "${created.name}" mode!`);
      setTimeout(() => setPresetSavedToast(''), 2600);
    }
  };

  const safePreviewIdx = previewSelectedIdx < variants.length ? previewSelectedIdx : 0;
  const previewVariant = variants[safePreviewIdx];

  return (
    <div className="space-y-2.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider flex items-center gap-1.5">
          <span>Pricing Mode</span>
          {isVariantPrice && (
            <span className="text-[10px] font-black bg-red-50 text-bk-red border border-red-200 px-2 py-0.5 rounded-full normal-case tracking-normal">
              {variants.length} {variants.length === 1 ? 'Variant' : 'Variants'}
            </span>
          )}
        </label>

        {onOpenModesManager && (
          <button
            type="button"
            onClick={onOpenModesManager}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-bk-charcoal/70 hover:text-bk-red bg-[#fffaf2] hover:bg-red-50 border border-bk-gold/45 hover:border-bk-red/40 px-2.5 py-1 rounded-lg transition cursor-pointer"
          >
            <SlidersHorizontal size={12} className="text-bk-red" />
            <span>Manage Modes</span>
          </button>
        )}
      </div>

      {/* 2-Tab Segmented Pricing Mode Toggle */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f8efe0] rounded-2xl border border-bk-gold/40">
        <button
          type="button"
          onClick={() => onToggleVariantMode(false)}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer ${
            !isVariantPrice
              ? 'bg-white text-bk-charcoal shadow-sm border border-bk-gold/50'
              : 'text-bk-charcoal/60 hover:text-bk-charcoal'
          }`}
        >
          <Tag size={14} className={!isVariantPrice ? 'text-bk-red' : 'text-gray-400'} />
          <span>Single Price</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleVariantMode(true)}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer ${
            isVariantPrice
              ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-[0_4px_12px_rgba(228,33,43,0.25)]'
              : 'text-bk-charcoal/60 hover:text-bk-charcoal'
          }`}
        >
          <Layers size={14} className={isVariantPrice ? 'text-bk-gold' : 'text-gray-400'} />
          <span>Variant Pricing</span>
        </button>
      </div>

      {/* Mode Body */}
      {!isVariantPrice ? (
        /* ── SINGLE PRICE EDITOR ── */
        <div className="bg-[#fffaf2] p-3.5 rounded-2xl border border-bk-gold/35 space-y-2.5 animate-fadeSlideUp">
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-base font-black text-bk-red select-none">₹</span>
            <input
              type="number"
              min="0"
              required
              value={singlePrice}
              onChange={(e) => onChangeSinglePrice(e.target.value)}
              placeholder="Enter flat item price"
              className="w-full pl-8 pr-4 py-2.5 text-base bg-white rounded-xl border border-bk-gold/45 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-black text-bk-red tabular-nums"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-gray-400 mr-0.5">Quick ₹:</span>
            {QUICK_SINGLE_PRICES.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => onChangeSinglePrice(String(qp))}
                className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                  Number(singlePrice) === qp
                    ? 'bg-bk-red text-white border-bk-red'
                    : 'bg-white text-bk-charcoal/70 border-bk-gold/35 hover:border-bk-red/50 hover:text-bk-red'
                }`}
              >
                ₹{qp}
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* ── VARIANT PRICING & ICON STUDIO ── */
        <div className="bg-[#fffaf2] p-3.5 rounded-2xl border border-bk-gold/40 space-y-3 animate-fadeSlideUp">
          {/* 1. Saved Pricing Mode Preset Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-bk-charcoal/55">
                Select Variant Template
              </span>
              {activePresetId === 'custom' && (
                <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded-full">
                  Custom Setup
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollTemplates(-1)}
                title="Scroll templates left"
                className="p-1.5 rounded-full bg-white text-bk-charcoal/65 hover:text-bk-red hover:bg-red-50 hover:scale-105 border border-bk-gold/40 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs cursor-pointer"
              >
                <ChevronLeft size={14} strokeWidth={2.5} />
              </button>

              <div
                ref={templateScrollRef}
                onWheel={(e) => {
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && templateScrollRef.current) {
                    templateScrollRef.current.scrollLeft += e.deltaY;
                  }
                }}
                className="flex items-center gap-1.5 overflow-x-auto py-0.5 px-0.5 no-scrollbar flex-1 min-w-0"
              >
                {(pricingModes || []).map((mode) => {
                  const isSelected = activePresetId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-preset-id={mode.id}
                      onClick={() => handleSelectPreset(mode)}
                      title={mode.description || mode.variants.map((v) => v.name).join(' · ')}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-[#181818] text-bk-gold border-[#181818] shadow-xs'
                          : 'bg-white text-bk-charcoal/75 border-bk-gold/40 hover:border-bk-red/50 hover:text-bk-red'
                      }`}
                    >
                      <span>{mode.name}</span>
                      <span
                        className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-black ${
                          isSelected ? 'bg-bk-red text-white' : 'bg-amber-50 text-bk-gold-dark'
                        }`}
                      >
                        {mode.variants.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollTemplates(1)}
                title="Scroll templates right"
                className="p-1.5 rounded-full bg-white text-bk-charcoal/65 hover:text-bk-red hover:bg-red-50 hover:scale-105 border border-bk-gold/40 transition-all duration-200 active:scale-90 shrink-0 shadow-2xs cursor-pointer"
              >
                <ChevronRight size={14} strokeWidth={2.5} />
              </button>
            </div>
          </div>

          {/* 2. Editable Variant Rows (Icon + Variant Name + Price + Delete) */}
          <div className="space-y-2">
            <div className="grid grid-cols-[52px_1fr_98px_32px] gap-2 px-1 text-[9.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/50">
              <span>Icon</span>
              <span>Variant Name</span>
              <span>Price (₹)</span>
              <span className="text-right">Del</span>
            </div>

            {variants.map((row, idx) => {
              const RowIcon = VARIANT_ICON_MAP[row.icon] || VARIANT_ICON_MAP.circle;
              const isPickerOpen = openIconRowIdx === idx;
              return (
                <div key={idx} className="bg-white p-2 rounded-xl border border-bk-gold/35 shadow-2xs">
                  <div className="grid grid-cols-[52px_1fr_98px_32px] gap-2 items-center">
                    {/* Icon Selector Trigger */}
                    <button
                      type="button"
                      onClick={() => setOpenIconRowIdx(isPickerOpen ? null : idx)}
                      title="Change variant icon"
                      className={`h-9 px-2 rounded-xl border flex items-center justify-center gap-1 transition cursor-pointer ${
                        isPickerOpen
                          ? 'bg-red-50 border-bk-red text-bk-red ring-2 ring-bk-red/15'
                          : 'bg-[#fffaf2] border-bk-gold/45 text-bk-red hover:border-bk-red/60'
                      }`}
                    >
                      <RowIcon size={15} strokeWidth={2.3} />
                      <ChevronDown
                        size={11}
                        className={`text-bk-charcoal/50 transition-transform ${
                          isPickerOpen ? 'rotate-180 text-bk-red' : ''
                        }`}
                      />
                    </button>

                    {/* Variant Label Input */}
                    <input
                      type="text"
                      required
                      value={row.name}
                      onChange={(e) => handleUpdateRow(idx, { name: e.target.value })}
                      placeholder="e.g. Tandoori"
                      className="h-9 px-3 text-xs bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/35 outline-none focus:border-bk-red font-extrabold text-bk-charcoal min-w-0"
                    />

                    {/* Variant Price Input */}
                    <div className="relative flex items-center">
                      <span className="absolute left-2.5 text-xs font-black text-bk-red select-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        required
                        value={row.price}
                        onChange={(e) => handleUpdateRow(idx, { price: e.target.value })}
                        placeholder="0"
                        className="h-9 w-full pl-6 pr-2 text-xs bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/35 outline-none focus:border-bk-red font-black text-bk-red tabular-nums"
                      />
                    </div>

                    {/* Delete Variant Row */}
                    <button
                      type="button"
                      disabled={variants.length <= 1}
                      onClick={() => handleRemoveVariantRow(idx)}
                      title={
                        variants.length <= 1
                          ? 'Switch to Single Price if only 1 price is needed'
                          : 'Remove this variant'
                      }
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-bk-red hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* Inline Visual Icon Picker Grid */}
                  {isPickerOpen && (
                    <IconPickerPopover
                      value={row.icon}
                      onChange={(iconId) => handleUpdateRow(idx, { icon: iconId })}
                      onClose={() => setOpenIconRowIdx(null)}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* 3. Add Variant + Save as Reusable Preset */}
          <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
            <button
              type="button"
              onClick={handleAddVariantRow}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-bk-red bg-white hover:bg-red-50 border border-bk-red/35 px-3 py-1.5 rounded-xl transition active:scale-95 cursor-pointer shadow-2xs"
            >
              <Plus size={14} strokeWidth={2.6} />
              <span>Add Variant</span>
            </button>

            {presetSavedToast ? (
              <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                {presetSavedToast}
              </span>
            ) : !showSavePresetBox ? (
              <button
                type="button"
                onClick={() => setShowSavePresetBox(true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-bk-charcoal/70 hover:text-bk-charcoal bg-white border border-bk-gold/40 px-2.5 py-1.5 rounded-xl transition cursor-pointer"
              >
                <BookmarkPlus size={13} className="text-bk-gold-dark" />
                <span>Save as Preset</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 flex-1 justify-end min-w-[210px]">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Fries 3-Way)"
                  className="px-2.5 py-1 text-xs bg-white rounded-lg border border-bk-red/50 outline-none font-bold text-bk-charcoal flex-1 max-w-[180px]"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentAsPreset}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold rounded-lg cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSavePresetBox(false);
                    setNewPresetName('');
                  }}
                  className="p-1 text-gray-400 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>

          {/* 4. Interactive Live POS Card Mini-Preview */}
          {variants.length > 0 && (
            <div className="pt-2 border-t border-dashed border-bk-gold/45">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/45 flex items-center gap-1">
                  <Eye size={11} className="text-bk-gold-dark" />
                  Live POS Card Variant Preview
                </span>
                <span className="text-xs font-black text-bk-red tabular-nums">
                  ₹{Number(previewVariant?.price) || 0}
                </span>
              </div>

              <div
                className={`grid ${
                  variants.length === 1
                    ? 'grid-cols-1 w-1/2'
                    : variants.length === 2
                    ? 'grid-cols-2 w-2/3'
                    : variants.length === 3
                    ? 'grid-cols-3 w-full'
                    : 'grid-cols-4 w-full'
                } gap-1.5 p-1 bg-white rounded-xl border border-bk-gold/35`}
              >
                {variants.map((v, idx) => {
                  const VIcon = VARIANT_ICON_MAP[v.icon] || VARIANT_ICON_MAP.circle;
                  const selected = safePreviewIdx === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPreviewSelectedIdx(idx)}
                      className={`relative overflow-hidden py-1.5 px-1.5 rounded-lg flex flex-col items-center justify-center transition cursor-pointer ${
                        selected
                          ? 'border border-bk-red bg-red-50/35 ring-1 ring-bk-red/15'
                          : 'border border-bk-gold/30 hover:border-bk-red/40'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-0 right-0 w-3.5 h-3 bg-bk-red text-white rounded-bl-md flex items-center justify-center">
                          <Check size={8} strokeWidth={3.5} />
                        </span>
                      )}
                      <VIcon
                        size={13}
                        strokeWidth={2.2}
                        className={selected ? 'text-bk-red' : 'text-bk-gold-dark'}
                      />
                      <span
                        className={`text-[10px] mt-0.5 truncate w-full text-center ${
                          selected ? 'font-extrabold text-bk-red' : 'font-semibold text-bk-charcoal/70'
                        }`}
                      >
                        {v.name || `Option ${idx + 1}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface PricingModesManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  pricingModes: PricingMode[];
  onSaveMode: (mode: SavePresetPayload) => PricingMode | null | void;
  onDeleteMode: (id: string) => void;
  onResetModes?: () => void;
}

/**
 * Full Modal to Create, Edit, Delete, and Reset Reusable Pricing Mode Templates & Variant Icons.
 */
export function PricingModesManagerModal({
  isOpen,
  onClose,
  pricingModes,
  onSaveMode,
  onDeleteMode,
  onResetModes,
}: PricingModesManagerModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftVariants, setDraftVariants] = useState<DraftVariantRow[]>([
    { name: 'Normal', icon: 'circle', defaultPrice: '99' },
    { name: 'Nashville', icon: 'flame', defaultPrice: '119' },
  ]);
  const [openIconIdx, setOpenIconIdx] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen || typeof document === 'undefined') return null;

  const startCreateNew = () => {
    setEditingId('__new__');
    setDraftName('');
    setDraftVariants([
      { name: 'Normal', icon: 'circle', defaultPrice: '99' },
      { name: 'Tandoori', icon: 'chef', defaultPrice: '119' },
    ]);
    setOpenIconIdx(null);
  };

  const startEditExisting = (mode: PricingMode) => {
    setEditingId(mode.id);
    setDraftName(mode.name);
    setDraftVariants(
      (mode.variants || []).map((v) => ({
        name: v.name,
        icon: v.icon || guessDefaultIconId(v.name),
        defaultPrice: String(v.defaultPrice ?? 99),
      }))
    );
    setOpenIconIdx(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setOpenIconIdx(null);
  };

  const handleDraftRowChange = (idx: number, patch: Partial<DraftVariantRow>) => {
    setDraftVariants((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next: DraftVariantRow = { ...row, ...patch };
        if (patch.name !== undefined && patch.icon === undefined) {
          next.icon = guessDefaultIconId(patch.name);
        }
        return next;
      })
    );
  };

  const handleAddDraftRow = () => {
    setDraftVariants((prev) => [
      ...prev,
      { name: `Variant ${prev.length + 1}`, icon: 'sparkles', defaultPrice: '129' },
    ]);
  };

  const handleRemoveDraftRow = (idx: number) => {
    if (draftVariants.length <= 1) return;
    setDraftVariants((prev) => prev.filter((_, i) => i !== idx));
    if (openIconIdx === idx) setOpenIconIdx(null);
  };

  const handleSaveDraft = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    onSaveMode({
      id: editingId === '__new__' ? undefined : editingId ?? undefined,
      name: draftName.trim(),
      variants: draftVariants.map((v) => ({
        name: v.name,
        icon: v.icon,
        defaultPrice: Number(v.defaultPrice) || 0,
      })),
    });
    setEditingId(null);
    setOpenIconIdx(null);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden border border-bk-gold/40 animate-fadeSlideUp flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-bk-red via-bk-gold to-bk-red shrink-0" />
        <div
          className="px-6 py-4 border-b border-bk-gold/30 flex items-center justify-between shrink-0"
          style={{ background: 'linear-gradient(135deg, #2A1B1B 0%, #3d2020 100%)' }}
        >
          <div>
            <h3 className="font-extrabold text-white text-base flex items-center gap-2">
              <SlidersHorizontal size={18} className="text-bk-gold" />
              Pricing Modes &amp; Variant Icons Studio
            </h3>
            <p className="text-[11px] text-white/70 mt-0.5">
              Create reusable variant templates (2-flavors, 3-flavors, sizes, toppings) with custom POS icons.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Top Bar: New Mode + Reset */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-bk-charcoal/70 uppercase tracking-wider">
              Saved Pricing Templates ({pricingModes.length})
            </span>

            <div className="flex items-center gap-2">
              {confirmReset ? (
                <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl">
                  <span className="text-[11px] font-bold text-amber-900">Restore default modes?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetModes?.();
                      setConfirmReset(false);
                      setEditingId(null);
                    }}
                    className="text-[10.5px] font-extrabold bg-bk-red text-white px-2 py-0.5 rounded-md cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-[10.5px] font-bold text-gray-600 px-1.5 py-0.5 cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-bk-charcoal/65 hover:text-bk-red bg-[#fffaf2] border border-bk-gold/40 px-3 py-1.5 rounded-xl transition cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Reset Defaults</span>
                </button>
              )}

              {editingId !== '__new__' && (
                <button
                  type="button"
                  onClick={startCreateNew}
                  className="btn-sheen inline-flex items-center gap-1.5 text-xs font-extrabold bg-gradient-to-r from-bk-red to-bk-red-dark text-white px-3.5 py-1.5 rounded-xl shadow-sm transition cursor-pointer"
                >
                  <Plus size={14} />
                  <span>New Pricing Mode</span>
                </button>
              )}
            </div>
          </div>

          {/* Editor Card when Creating / Editing a Preset */}
          {editingId && (
            <form
              onSubmit={handleSaveDraft}
              className="p-4 rounded-2xl bg-[#fffaf2] border-2 border-bk-red/40 shadow-md space-y-3.5 animate-fadeSlideUp"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-bk-red flex items-center gap-1.5">
                  <Sparkles size={14} />
                  {editingId === '__new__' ? 'Create New Pricing Mode' : 'Edit Pricing Mode'}
                </span>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="text-xs font-bold text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label className="text-[10.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/65 block mb-1">
                  Template Name *
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="e.g. Fries 3-Flavors or Drink Sizes"
                  className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-bk-gold/50 outline-none focus:border-bk-red font-bold text-bk-charcoal"
                />
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-[52px_1fr_105px_32px] gap-2 px-1 text-[9.5px] font-extrabold uppercase tracking-wider text-bk-charcoal/50">
                  <span>Icon</span>
                  <span>Variant Label</span>
                  <span>Default ₹</span>
                  <span className="text-right">Del</span>
                </div>

                {draftVariants.map((row, idx) => {
                  const RowIcon = VARIANT_ICON_MAP[row.icon] || VARIANT_ICON_MAP.circle;
                  const isOpenPicker = openIconIdx === idx;
                  return (
                    <div key={idx} className="bg-white p-2 rounded-xl border border-bk-gold/35">
                      <div className="grid grid-cols-[52px_1fr_105px_32px] gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => setOpenIconIdx(isOpenPicker ? null : idx)}
                          className={`h-9 px-2 rounded-xl border flex items-center justify-center gap-1 transition cursor-pointer ${
                            isOpenPicker
                              ? 'bg-red-50 border-bk-red text-bk-red'
                              : 'bg-[#fffaf2] border-bk-gold/45 text-bk-red'
                          }`}
                        >
                          <RowIcon size={15} />
                          <ChevronDown size={11} className="text-bk-charcoal/50" />
                        </button>

                        <input
                          type="text"
                          required
                          value={row.name}
                          onChange={(e) => handleDraftRowChange(idx, { name: e.target.value })}
                          placeholder="Variant name"
                          className="h-9 px-3 text-xs bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/35 outline-none focus:border-bk-red font-extrabold text-bk-charcoal"
                        />

                        <div className="relative flex items-center">
                          <span className="absolute left-2.5 text-xs font-black text-bk-red">₹</span>
                          <input
                            type="number"
                            min="0"
                            required
                            value={row.defaultPrice}
                            onChange={(e) => handleDraftRowChange(idx, { defaultPrice: e.target.value })}
                            className="h-9 w-full pl-6 pr-2 text-xs bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/35 outline-none focus:border-bk-red font-black text-bk-red"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={draftVariants.length <= 1}
                          onClick={() => handleRemoveDraftRow(idx)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-bk-red hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {isOpenPicker && (
                        <IconPickerPopover
                          value={row.icon}
                          onChange={(iconId) => handleDraftRowChange(idx, { icon: iconId })}
                          onClose={() => setOpenIconIdx(null)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleAddDraftRow}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-bk-red bg-white border border-bk-red/35 px-3 py-1.5 rounded-xl hover:bg-red-50 transition cursor-pointer"
                >
                  <Plus size={13} /> Add Variant Option
                </button>

                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-sm transition cursor-pointer"
                >
                  Save Pricing Mode
                </button>
              </div>
            </form>
          )}

          {/* List of Existing Pricing Mode Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pricingModes.map((mode) => (
              <div
                key={mode.id}
                className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                  editingId === mode.id
                    ? 'bg-red-50/40 border-bk-red'
                    : 'bg-[#fffaf2] border-bk-gold/35 hover:border-bk-gold'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-bk-charcoal">{mode.name}</h4>
                      <p className="text-[10.5px] text-bk-charcoal/55 font-medium">
                        {mode.variants.length} {mode.variants.length === 1 ? 'variant' : 'variants'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditExisting(mode)}
                        title="Edit template & icons"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-700 hover:bg-white transition cursor-pointer"
                      >
                        <Edit2 size={13.5} />
                      </button>
                      {pricingModes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteMode(mode.id)}
                          title="Delete template"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-bk-red hover:bg-white transition cursor-pointer"
                        >
                          <Trash2 size={13.5} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {mode.variants.map((v, i) => {
                      const VIcon = VARIANT_ICON_MAP[v.icon || 'circle'] || VARIANT_ICON_MAP.circle;
                      return (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-[10.5px] font-bold bg-white text-bk-charcoal border border-bk-gold/40 px-2 py-1 rounded-lg shadow-2xs"
                        >
                          <VIcon size={11.5} className="text-bk-red shrink-0" />
                          <span>{v.name}</span>
                          <span className="text-bk-red font-black">₹{v.defaultPrice}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
