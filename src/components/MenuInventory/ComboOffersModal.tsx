import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Pencil,
  Sparkles,
  Search,
  Check,
  Tag,
  Power,
} from 'lucide-react';
import { useBilling } from '../../context/useBilling';
import { formatShortAmount, roundCurrency } from '../../utils/paymentUtils';
import type { ComboOffer, ComboOfferItem, MenuItem } from '../../types/billing';

interface ComboOffersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ComboOffersModal({ isOpen, onClose }: ComboOffersModalProps) {
  const {
    categories,
    comboOffers,
    addComboOffer,
    updateComboOffer,
    deleteComboOffer,
    toggleComboOfferActive,
  } = useBilling();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [comboPrice, setComboPrice] = useState('');
  const [selectedItems, setSelectedItems] = useState<ComboOfferItem[]>([]);
  const [active, setActive] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [formError, setFormError] = useState('');

  const allMenuItems = useMemo(() => {
    const list: Array<{ categoryName: string; item: MenuItem }> = [];
    (categories || []).forEach((cat) => {
      (cat.items || []).forEach((item) => {
        list.push({ categoryName: cat.name, item });
      });
    });
    return list;
  }, [categories]);

  const filteredMenuItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allMenuItems;
    return allMenuItems.filter(
      ({ item, categoryName }) =>
        item.name.toLowerCase().includes(q) || categoryName.toLowerCase().includes(q)
    );
  }, [allMenuItems, searchQuery]);

  const originalPrice = useMemo(
    () =>
      roundCurrency(
        selectedItems.reduce((sum, it) => sum + roundCurrency(it.unitPrice * it.qty), 0)
      ),
    [selectedItems]
  );

  const numericComboPrice = Number(comboPrice);
  const savings =
    Number.isFinite(numericComboPrice) && numericComboPrice > 0 && originalPrice > numericComboPrice
      ? roundCurrency(originalPrice - numericComboPrice)
      : 0;

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setComboPrice('');
    setSelectedItems([]);
    setActive(true);
    setFormError('');
  };

  const handleEditCombo = (offer: ComboOffer) => {
    setEditingId(offer.id);
    setName(offer.name);
    setDescription(offer.description || '');
    setComboPrice(String(offer.comboPrice));
    setSelectedItems(offer.items.map((i) => ({ ...i })));
    setActive(offer.active);
    setFormError('');
  };

  const handleAddProductToCombo = (item: MenuItem) => {
    const variantNames = item.prices ? Object.keys(item.prices) : [];
    const defaultVariant = variantNames.length > 0 ? variantNames[0] : null;
    const defaultPrice = defaultVariant
      ? Number(item.prices?.[defaultVariant] || 0)
      : Number(item.price || 0);

    setSelectedItems((prev) => {
      const idx = prev.findIndex(
        (x) => x.itemId === item.id && (x.variant || null) === defaultVariant
      );
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [
        ...prev,
        {
          itemId: item.id,
          name: item.name,
          variant: defaultVariant,
          qty: 1,
          unitPrice: defaultPrice,
        },
      ];
    });
    setFormError('');
  };

  const handleChangeSelectedVariant = (index: number, nextVariant: string) => {
    setSelectedItems((prev) =>
      prev.map((entry, idx) => {
        if (idx !== index) return entry;
        const found = allMenuItems.find((m) => m.item.id === entry.itemId)?.item;
        const nextPrice = found?.prices?.[nextVariant] ?? entry.unitPrice;
        return { ...entry, variant: nextVariant, unitPrice: Number(nextPrice) };
      })
    );
  };

  const handleChangeSelectedQty = (index: number, delta: number) => {
    setSelectedItems((prev) =>
      prev
        .map((entry, idx) => (idx === index ? { ...entry, qty: entry.qty + delta } : entry))
        .filter((entry) => entry.qty > 0)
    );
  };

  const handleSaveCombo = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Enter a combo offer name.');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError('Select at least one product for this combo.');
      return;
    }
    if (!Number.isFinite(numericComboPrice) || numericComboPrice <= 0) {
      setFormError('Enter a valid combo offer price.');
      return;
    }

    const payload = {
      name: trimmedName,
      description: description.trim() || undefined,
      items: selectedItems,
      comboPrice: roundCurrency(numericComboPrice),
      originalPrice,
      active,
    };

    if (editingId) {
      updateComboOffer(editingId, payload);
    } else {
      addComboOffer(payload);
    }
    resetForm();
  };

  return createPortal(
    <div className="fixed inset-0 z-[95] bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fadeIn">
      <div className="bg-[#FFF8F9] border border-rose-200 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#DC0914] via-[#E11D2E] to-[#B00610] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Daily Combo Offers Manager
              </h2>
              <p className="text-xs text-white/80 font-medium">
                Create, update, pause, or delete custom combo offers anytime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Create / Edit Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-rose-100 p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900 flex items-center gap-1.5">
                <Tag size={15} className="text-[#DC0914]" />
                <span>{editingId ? 'Update Combo Offer' : 'Create New Combo Offer'}</span>
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-bold text-[#DC0914] hover:underline cursor-pointer"
                >
                  + New Combo
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Combo Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Crispy Duo Combo"
                  className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 text-xs font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Combo Offer Price (₹) *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={comboPrice}
                    onChange={(e) => setComboPrice(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g., 199"
                    className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 text-xs font-black tabular-nums outline-none"
                  />
                  {savings > 0 && (
                    <span className="shrink-0 text-[10.5px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1.5 rounded-xl whitespace-nowrap">
                      Save ₹{formatShortAmount(savings)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">
                Short Tagline (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Today's Special · Valid all day"
                className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#DC0914] focus:ring-2 focus:ring-rose-100 text-xs font-semibold outline-none"
              />
            </div>

            {/* Selected Products */}
            <div className="bg-rose-50/50 border border-rose-100 rounded-xl p-2.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-gray-800">
                  Selected Products ({selectedItems.length})
                </span>
                <span className="font-bold text-gray-600 tabular-nums">
                  Regular Total: <strong className="text-gray-900">₹{formatShortAmount(originalPrice)}</strong>
                </span>
              </div>

              {selectedItems.length === 0 ? (
                <p className="text-[11px] text-gray-500 italic py-2 text-center">
                  Tap any product below to add it to this combo.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {selectedItems.map((entry, idx) => {
                    const menuObj = allMenuItems.find((m) => m.item.id === entry.itemId)?.item;
                    const varOptions = menuObj?.prices ? Object.keys(menuObj.prices) : [];
                    return (
                      <div
                        key={`${entry.itemId}-${entry.variant || 'base'}-${idx}`}
                        className="flex items-center justify-between gap-2 bg-white border border-rose-100 rounded-xl px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-gray-900 truncate">
                            {entry.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {varOptions.length > 0 && (
                              <select
                                value={entry.variant || varOptions[0]}
                                onChange={(e) => handleChangeSelectedVariant(idx, e.target.value)}
                                className="text-[10.5px] font-bold bg-rose-50 border border-rose-200 rounded-lg px-1.5 py-0.5 text-gray-800 outline-none"
                              >
                                {varOptions.map((v) => (
                                  <option key={v} value={v}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            )}
                            <span className="text-[10.5px] font-semibold text-gray-500 tabular-nums">
                              ₹{formatShortAmount(entry.unitPrice)} each
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleChangeSelectedQty(idx, -1)}
                            className="w-6 h-6 rounded-full bg-gray-100 hover:bg-rose-100 text-gray-700 flex items-center justify-center cursor-pointer"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-5 text-center text-xs font-black tabular-nums">
                            {entry.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeSelectedQty(idx, 1)}
                            className="w-6 h-6 rounded-full bg-[#DC0914] text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Product Picker */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search menu items to add..."
                  className="w-full h-8.5 pl-8 pr-3 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-[#DC0914]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {filteredMenuItems.map(({ item }) => {
                  const basePrice = item.prices
                    ? Object.values(item.prices)[0]
                    : Number(item.price || 0);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddProductToCombo(item)}
                      className="text-left p-2 rounded-xl border border-gray-200 hover:border-[#DC0914] hover:bg-rose-50/50 transition flex items-center justify-between gap-1.5 cursor-pointer"
                    >
                      <span className="text-[11px] font-bold text-gray-800 truncate">
                        {item.name}
                      </span>
                      <span className="text-[10.5px] font-black text-[#DC0914] shrink-0 tabular-nums">
                        +₹{formatShortAmount(basePrice)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#DC0914] w-4 h-4"
                />
                <span>Active on POS Billing Screen</span>
              </label>

              <button
                type="button"
                onClick={handleSaveCombo}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-[#E10914] to-[#B00610] text-white text-xs font-black shadow-md hover:shadow-lg transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={14} />
                <span>{editingId ? 'Update Combo' : 'Save Combo Offer'}</span>
              </button>
            </div>
          </div>

          {/* Right: Saved Combo Offers List */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-rose-100 p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900">
                Saved Combo Offers ({comboOffers.length})
              </h3>
            </div>

            {comboOffers.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#DC0914] flex items-center justify-center mb-2">
                  <Sparkles size={22} />
                </div>
                <p className="text-xs font-extrabold text-gray-700">No combo offers yet</p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Create your first combo on the left to show it on the POS billing screen.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-[540px] pr-1">
                {comboOffers.map((offer) => {
                  const offerSavings = Math.max(
                    0,
                    roundCurrency(offer.originalPrice - offer.comboPrice)
                  );
                  return (
                    <div
                      key={offer.id}
                      className={`rounded-2xl border p-3 transition ${
                        offer.active
                          ? 'bg-gradient-to-br from-white to-rose-50/40 border-rose-200'
                          : 'bg-gray-50 border-gray-200 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-black text-gray-900 truncate">
                              {offer.name}
                            </h4>
                            <span
                              className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full ${
                                offer.active
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-gray-200 text-gray-600'
                              }`}
                            >
                              {offer.active ? 'Active' : 'Paused'}
                            </span>
                          </div>
                          {offer.description && (
                            <p className="text-[10.5px] text-gray-500 mt-0.5 truncate">
                              {offer.description}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-black text-[#DC0914] tabular-nums">
                            ₹{formatShortAmount(offer.comboPrice)}
                          </span>
                          {offerSavings > 0 && (
                            <p className="text-[10px] text-gray-400 line-through tabular-nums">
                              ₹{formatShortAmount(offer.originalPrice)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-2">
                        {offer.items.map((it, idx) => (
                          <span
                            key={`${it.itemId}-${idx}`}
                            className="text-[10px] font-bold bg-white border border-rose-100 text-gray-700 px-2 py-0.5 rounded-full"
                          >
                            {it.qty}× {it.name}
                            {it.variant ? ` (${it.variant})` : ''}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-1.5 mt-2.5 pt-2 border-t border-rose-100/70">
                        <button
                          type="button"
                          onClick={() => toggleComboOfferActive(offer.id)}
                          className="text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 flex items-center gap-1 cursor-pointer"
                          title={offer.active ? 'Pause combo' : 'Activate combo'}
                        >
                          <Power size={11} />
                          <span>{offer.active ? 'Pause' : 'Activate'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditCombo(offer)}
                          className="text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-[#DC0914] flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={11} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingId === offer.id) resetForm();
                            deleteComboOffer(offer.id);
                          }}
                          className="text-[10.5px] font-bold px-2.5 py-1 rounded-full border border-red-200 bg-red-50 hover:bg-red-600 hover:text-white text-red-600 flex items-center gap-1 transition cursor-pointer"
                        >
                          <Trash2 size={11} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

