import { useState, useRef, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBilling } from '../../context/useBilling';
import type { ItemAvailability, MenuItem } from '../../types/billing';
import {
  UtensilsCrossed,
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  PackageCheck,
  X,
  Upload,
  Image as ImageIcon,
  Tag,
  FolderCog,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Menu,
  LayoutGrid,
  List,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getVariantIconComponent,
  resolveVariantIconId,
  DEFAULT_PRICING_MODES,
} from '../../utils/variantConfig';
import {
  ItemPricingSection,
  PricingModesManagerModal,
  type VariantFormRow,
} from './PricingModeStudio';
import ComboOffersModal from './ComboOffersModal';

interface StockRingGaugeProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
}

function StockRingGauge({
  percent,
  size = 42,
  strokeWidth = 4.5,
  color = '#10B981',
}: StockRingGaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  const ringStyle = {
    '--ring-circ': circumference,
    '--ring-offset': offset,
  } as CSSProperties;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f3ede4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="animate-circle-ring"
          style={ringStyle}
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums"
        style={{ color }}
      >
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

type StockFilter = 'all' | 'available' | 'out';
type InventoryViewMode = 'table' | 'grid';

interface ItemWithCategory extends MenuItem {
  categoryName: string;
  categoryId: string;
}

interface MenuItemFormState {
  name: string;
  categoryId: string;
  isVariantPrice: boolean;
  price: string;
  variants: VariantFormRow[];
  image: string;
  status: ItemAvailability;
}

interface MenuInventoryPageProps {
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

export default function MenuInventoryPage({ onToggleSidebar }: MenuInventoryPageProps) {
  const {
    categories,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleItemStatus,
    addCategory,
    updateCategory,
    deleteCategory,
    pricingModes,
    savePricingMode,
    deletePricingMode,
    resetPricingModes,
  } = useBilling();

  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [viewMode, setViewMode] = useState<InventoryViewMode>('table');

  // Modal states
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemWithCategory | null>(null);
  const [isCatManagerOpen, setIsCatManagerOpen] = useState(false);
  const [isPricingModesOpen, setIsPricingModesOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Item form
  const [formData, setFormData] = useState<MenuItemFormState>({
    name: '',
    categoryId: '',
    isVariantPrice: false,
    price: '99',
    variants: [
      { name: 'Normal', icon: 'circle', price: '99', iconPinned: true },
      { name: 'Nashville', icon: 'flame', price: '119', iconPinned: true },
      { name: 'Korean', icon: 'sparkles', price: '119', iconPinned: true },
    ],
    image: '',
    status: 'Available',
  });
  const [deleteConfirmItemId, setDeleteConfirmItemId] = useState<string | null>(null);

  const menuCategories = categories && categories.length > 0 ? categories : [];

  const allItems: ItemWithCategory[] = menuCategories.flatMap((c) =>
    c.items.map((item) => ({ ...item, categoryName: c.name, categoryId: c.id }))
  );

  const inStockCount = allItems.filter((i) => (i.status || 'Available') === 'Available').length;
  const outOfStockCount = allItems.length - inStockCount;
  const inStockPct = allItems.length > 0 ? Math.round((inStockCount / allItems.length) * 100) : 100;
  const variantItemCount = allItems.filter((i) => Boolean(i.prices)).length;

  const filteredItems = allItems.filter((item) => {
    const isAvailable = (item.status || 'Available') === 'Available';
    const matchesCat = selectedCat === 'all' || item.categoryId === selectedCat;
    const matchesQuery = item.name.toLowerCase().includes(query.toLowerCase());
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'available' && isAvailable) ||
      (stockFilter === 'out' && !isAvailable);
    return matchesCat && matchesQuery && matchesStock;
  });

  /* ─── Handlers ─── */
  const buildDefaultVariantsForCategory = (
    catId: string
  ): { hasCatVariants: boolean; rows: VariantFormRow[] } => {
    const activeModes = pricingModes && pricingModes.length > 0 ? pricingModes : DEFAULT_PRICING_MODES;
    const cat = menuCategories.find((c) => c.id === catId);
    const sampleVariantItem = cat?.items?.find(
      (it) => it.prices && Object.keys(it.prices).length > 0
    );
    if (sampleVariantItem && sampleVariantItem.prices) {
      return {
        hasCatVariants: true,
        rows: Object.entries(sampleVariantItem.prices).map(([vName, vPrice]) => ({
          name: vName,
          icon: resolveVariantIconId(vName, sampleVariantItem.variantIcons, activeModes),
          price: String(vPrice),
          iconPinned: true,
        })),
      };
    }
    const fallbackMode = activeModes[0] || DEFAULT_PRICING_MODES[0];
    return {
      hasCatVariants: false,
      rows: (fallbackMode.variants || []).map((v) => ({
        name: v.name,
        icon: v.icon || 'circle',
        price: String(v.defaultPrice ?? 99),
        iconPinned: true,
      })),
    };
  };

  const handleOpenCreateItem = () => {
    setEditingItem(null);
    const initialCatId = selectedCat !== 'all' ? selectedCat : menuCategories[0]?.id || '';
    const { hasCatVariants, rows } = buildDefaultVariantsForCategory(initialCatId);
    setFormData({
      name: '',
      categoryId: initialCatId,
      isVariantPrice: hasCatVariants,
      price: '99',
      variants: rows,
      image: '',
      status: 'Available',
    });
    setIsItemModalOpen(true);
  };

  const handleOpenEditItem = (item: ItemWithCategory) => {
    setEditingItem(item);
    const activeModes = pricingModes && pricingModes.length > 0 ? pricingModes : DEFAULT_PRICING_MODES;
    const hasVariants = !!item.prices && Object.keys(item.prices).length > 0;
    const rows: VariantFormRow[] =
      hasVariants && item.prices
        ? Object.entries(item.prices).map(([vName, vPrice]) => ({
            name: vName,
            icon: resolveVariantIconId(vName, item.variantIcons, activeModes),
            price: String(vPrice),
            iconPinned: true,
          }))
        : buildDefaultVariantsForCategory(item.categoryId).rows;

    setFormData({
      name: item.name || '',
      categoryId: item.categoryId || menuCategories[0]?.id || '',
      isVariantPrice: hasVariants,
      price: item.price !== undefined ? String(item.price) : rows[0]?.price || '99',
      variants: rows,
      image: item.image || '',
      status: item.status || 'Available',
    });
    setIsItemModalOpen(true);
  };

  const handleSaveCategory = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const createdId = addCategory(newCatName);
    if (createdId) setSelectedCat(createdId);
    setNewCatName('');
  };

  const handleRenameCategory = (catId: string) => {
    if (!editingCatName.trim()) return;
    updateCategory(catId, editingCatName);
    setEditingCatId(null);
    setEditingCatName('');
  };

  const handleDeleteCategory = (catId: string) => {
    deleteCategory(catId);
    if (selectedCat === catId) setSelectedCat('all');
    setConfirmDeleteCatId(null);
  };

  const handleSubmitItem = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    let priceObj: Record<string, number> | undefined;
    let variantIconsObj: Record<string, string> | undefined;

    if (formData.isVariantPrice) {
      const validRows = (formData.variants || []).filter((r) => String(r.name || '').trim().length > 0);
      if (validRows.length === 0) return;
      priceObj = {};
      variantIconsObj = {};
      validRows.forEach((r) => {
        const cleanName = r.name.trim();
        priceObj![cleanName] = Number(r.price) || 0;
        variantIconsObj![cleanName] = r.icon || 'circle';
      });
    }

    const payload: Omit<MenuItem, 'id'> = {
      name: formData.name.trim(),
      image: formData.image.trim(),
      status: formData.status,
      ...(formData.isVariantPrice
        ? { prices: priceObj, variantIcons: variantIconsObj, price: undefined }
        : { price: Number(formData.price) || 0, prices: undefined, variantIcons: undefined }),
    };

    if (editingItem) {
      updateMenuItem(editingItem.id, payload, formData.categoryId);
    } else {
      addMenuItem(formData.categoryId, { id: `custom-${Date.now()}`, ...payload });
    }
    setIsItemModalOpen(false);
  };

  const [isComboModalOpen, setIsComboModalOpen] = useState(false);

  const handleDeleteItem = (itemId: string) => {
    deleteMenuItem(itemId);
    setDeleteConfirmItemId(null);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        setFormData((prev) => ({ ...prev, image: dataUrl }));
      }
    };
    reader.readAsDataURL(file);
  };

  const stockFilters: Array<{ id: StockFilter; label: string }> = [
    { id: 'all', label: `All (${allItems.length})` },
    { id: 'available', label: `Available (${inStockCount})` },
    { id: 'out', label: `Out of Stock (${outOfStockCount})` },
  ];

  const statuses: ItemAvailability[] = ['Available', 'Out of Stock'];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6] p-3 sm:p-6 flex flex-col gap-4 animate-pos-enter">
      {/* ── Top Header Card ── */}
      <div className="relative bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-bk-gold/30 shrink-0 overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 pt-0.5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onToggleSidebar}
              className="flex md:hidden p-2.5 rounded-xl bg-[#181818] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/25"
              title="Toggle Navigation Menu"
            >
              <Menu size={20} />
            </button>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-[0_6px_16px_rgba(228,33,43,0.28)] shrink-0">
              <UtensilsCrossed size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                  Menu &amp; Inventory
                </h1>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Sparkles size={10} /> {inStockPct}% Ready
                </span>
              </div>
              <p className="text-xs text-bk-charcoal/60 mt-0.5">
                Manage categories, menu items, variant pricing, product photos, and live stock status.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={() => setIsPricingModesOpen(true)}
              title="Manage Pricing Modes & Variant Icons"
              className="flex items-center justify-center gap-2 bg-[#fffaf2] hover:bg-amber-50 text-bk-charcoal border border-bk-gold/50 font-extrabold text-xs sm:text-sm px-3.5 py-2.5 rounded-xl shadow-2xs hover:-translate-y-0.5 transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <SlidersHorizontal size={16} className="text-bk-red shrink-0" />
              <span className="hidden sm:inline">Pricing Modes</span>
            </button>
            <button
              type="button"
              onClick={() => setIsComboModalOpen(true)}
              title="Create, Update & Delete Daily Combo Offers"
              className="flex items-center justify-center gap-2 bg-rose-50 hover:bg-[#DC0914] text-[#DC0914] hover:text-white border border-rose-200 font-extrabold text-xs sm:text-sm px-3.5 py-2.5 rounded-xl shadow-2xs hover:-translate-y-0.5 transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <Sparkles size={16} className="shrink-0" />
              <span className="hidden sm:inline">Combo Offers</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCatManagerOpen(true)}
              title="Manage Categories"
              className="flex items-center justify-center gap-2 bg-[#181818] hover:bg-black text-white font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-sm hover:-translate-y-0.5 transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <FolderCog size={17} className="text-bk-gold shrink-0" />
              <span className="hidden sm:inline">Manage Categories</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreateItem}
              title="Add New Item"
              className="btn-sheen flex items-center justify-center gap-2 bg-gradient-to-r from-bk-red to-bk-red-dark text-white font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-[0_6px_16px_rgba(228,33,43,0.28)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.36)] hover:-translate-y-0.5 transition-all duration-200 active:scale-95 shrink-0"
            >
              <Plus size={17} className="shrink-0" />
              <span>Add New Item</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 shrink-0">
        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-bk-red shadow-sm flex items-center justify-between min-w-0 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
              Total Menu Items
            </p>
            <h3 className="text-2xl font-black text-bk-charcoal mt-0.5 tabular-nums">
              {allItems.length}
            </h3>
            <p className="text-[11px] font-semibold text-bk-charcoal/55 mt-0.5">
              {variantItemCount} multi-variant · {allItems.length - variantItemCount} standard
            </p>
          </div>
          <div className="w-11 h-11 bg-red-50 text-bk-red rounded-2xl flex items-center justify-center shrink-0 border border-red-100">
            <PackageCheck size={22} />
          </div>
        </div>

        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-indigo-500 shadow-sm flex items-center justify-between min-w-0 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
              Categories
            </p>
            <h3 className="text-2xl font-black text-bk-charcoal mt-0.5 tabular-nums">
              {menuCategories.length}
            </h3>
            <p className="text-[11px] font-semibold text-bk-charcoal/55 mt-0.5">
              Active menu sections
            </p>
          </div>
          <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0 border border-indigo-100">
            <Layers size={22} />
          </div>
        </div>

        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-emerald-500 shadow-sm flex items-center justify-between min-w-0 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
              Stock Availability
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <h3 className="text-2xl font-black text-emerald-600 tabular-nums">
                {inStockCount}
              </h3>
              <span className="text-xs font-bold text-gray-400">
                Available · {outOfStockCount} out
              </span>
            </div>
            <p className="text-[11px] font-semibold text-emerald-700/80 mt-0.5">
              Click status pill below to toggle
            </p>
          </div>
          <StockRingGauge percent={inStockPct} color="#10B981" />
        </div>
      </div>

      {/* ── Search + Category Pills + Stock Filter + View Mode ── */}
      <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/30 shadow-sm shrink-0 space-y-2.5">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          {/* Search */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-bk-charcoal/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search food item name…"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/10 transition font-semibold text-bk-charcoal placeholder:text-gray-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-bk-red transition"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => categoryScrollRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
              className="p-1.5 rounded-full bg-[#fffaf2] border border-bk-gold/30 text-bk-charcoal/55 hover:text-bk-red hover:bg-red-50 transition shrink-0"
            >
              <ChevronLeft size={15} />
            </button>

            <div
              ref={categoryScrollRef}
              className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1"
            >
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold shrink-0 transition-all duration-200 ${
                  selectedCat === 'all'
                    ? 'bg-bk-charcoal text-white shadow-sm'
                    : 'bg-[#fffaf2] text-bk-charcoal/70 border border-bk-gold/40 hover:bg-bk-gold/15'
                }`}
              >
                All ({allItems.length})
              </button>
              {menuCategories.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setSelectedCat(c.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold shrink-0 transition-all duration-200 ${
                    selectedCat === c.id
                      ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                      : 'bg-[#fffaf2] text-bk-charcoal/70 border border-bk-gold/40 hover:bg-bk-gold/15'
                  }`}
                >
                  {c.name} ({c.items.length})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => categoryScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
              className="p-1.5 rounded-full bg-[#fffaf2] border border-bk-gold/30 text-bk-charcoal/55 hover:text-bk-red hover:bg-red-50 transition shrink-0"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* Sub-Toolbar: Stock Filter + Count + Table/Grid Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-bk-gold/20">
          <div className="flex items-center gap-1.5">
            {stockFilters.map((sf) => (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStockFilter(sf.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                  stockFilter === sf.id
                    ? sf.id === 'available'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : sf.id === 'out'
                      ? 'bg-bk-red text-white border-bk-red'
                      : 'bg-bk-charcoal text-white border-bk-charcoal'
                    : 'bg-white text-bk-charcoal/65 border-bk-gold/35 hover:border-bk-gold'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-bk-charcoal/55 font-bold">
              {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''} shown
            </span>
            <div className="flex items-center bg-[#fffaf2] p-0.5 rounded-xl border border-bk-gold/35">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table View"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                  viewMode === 'table'
                    ? 'bg-bk-red text-white shadow-2xs'
                    : 'text-bk-charcoal/65 hover:text-bk-charcoal'
                }`}
              >
                <List size={13} />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Cards View"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                  viewMode === 'grid'
                    ? 'bg-bk-red text-white shadow-2xs'
                    : 'text-bk-charcoal/65 hover:text-bk-charcoal'
                }`}
              >
                <LayoutGrid size={13} />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Table or Cards View ── */}
      {viewMode === 'table' ? (
        <div className="rounded-2xl border border-bk-gold/30 bg-white shadow-sm overflow-hidden flex flex-col flex-1 min-h-[340px]">
          <div className="overflow-x-auto flex-1 flex flex-col min-h-0">
            <div className="min-w-[680px] flex-1 flex flex-col min-h-0">
              {/* Table HEAD */}
              <div className="grid grid-cols-[2.4fr_1.1fr_1.1fr_1fr_0.9fr] bg-gradient-to-r from-[#fff8ec] via-[#fdf5e6] to-[#fff8ec] border-b border-bk-gold/30 px-5 py-3 shrink-0">
                {['Product Details', 'Category', 'Price / Variants', 'Stock Status', 'Actions'].map((h, i) => (
                  <span
                    key={h}
                    className={`text-[10.5px] font-extrabold uppercase tracking-widest text-bk-charcoal/60 ${
                      i === 4 ? 'text-right' : ''
                    }`}
                  >
                    {h}
                  </span>
                ))}
              </div>

              {/* Table BODY */}
              <div className="overflow-y-auto divide-y divide-gray-100 inventory-scroll flex-1 min-h-0">
                {filteredItems.length > 0 ? (
                  filteredItems.map((item, idx) => {
                    const isAvailable = (item.status || 'Available') === 'Available';
                    const variantPrices = item.prices ? Object.values(item.prices).map(Number) : [];
                    const displayPrice = item.prices
                      ? Math.min(...variantPrices) === Math.max(...variantPrices)
                        ? `₹${Math.min(...variantPrices)}`
                        : `₹${Math.min(...variantPrices)} – ₹${Math.max(...variantPrices)}`
                      : `₹${item.price}`;

                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-[2.4fr_1.1fr_1.1fr_1fr_0.9fr] items-center px-5 py-3 hover:bg-[#fffaf2] transition-colors duration-150 group animate-fadeSlideUp"
                        style={{ animationDelay: `${Math.min(idx, 12) * 25}ms` }}
                      >
                        {/* Product Details */}
                        <div className="flex items-center gap-3 min-w-0 pr-2">
                          {item.image ? (
                            <div
                              className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-bk-gold/35 shadow-2xs animate-image-focus"
                              style={{ animationDelay: `${Math.min(idx, 12) * 25}ms` }}
                            >
                              <img
                                src={item.image}
                                alt={item.name}
                                loading="eager"
                                decoding="async"
                                className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                                  !isAvailable ? 'grayscale opacity-50' : ''
                                }`}
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-bk-gold/20 flex items-center justify-center font-black text-bk-gold-dark text-xs shrink-0 border border-bk-gold/30">
                              BK
                            </div>
                          )}
                          <div className="min-w-0">
                            <p
                              className={`font-extrabold text-sm leading-snug break-words ${
                                isAvailable ? 'text-bk-charcoal' : 'text-gray-400 line-through'
                              }`}
                            >
                              {item.name}
                            </p>
                            {item.prices ? (
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                {Object.entries(item.prices).map(([v, p]) => {
                                  const VIcon = getVariantIconComponent(v, item.variantIcons, pricingModes);
                                  return (
                                    <span
                                      key={v}
                                      className="inline-flex items-center gap-1 text-[9.5px] font-bold bg-[#fffaf0] text-bk-charcoal/75 border border-bk-gold/35 px-1.5 py-0.5 rounded-md"
                                    >
                                      <VIcon size={10} className="text-bk-red shrink-0" />
                                      <span>{v}</span>
                                      <span className="text-bk-red font-extrabold">₹{p}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-[10.5px] text-gray-400 font-semibold">
                                Standard Single Price
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Category */}
                        <div>
                          <span className="inline-block bg-amber-50 text-bk-gold-dark border border-bk-gold/35 text-[11px] font-extrabold px-2.5 py-1 rounded-full">
                            {item.categoryName}
                          </span>
                        </div>

                        {/* Price */}
                        <div>
                          <span className="font-black text-bk-red text-sm tabular-nums">
                            {displayPrice}
                          </span>
                        </div>

                        {/* Stock Status */}
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleItemStatus(item.id)}
                            title="Click to toggle availability"
                            className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1.5 rounded-full border transition-all duration-200 cursor-pointer active:scale-95 ${
                              isAvailable
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-400'
                                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 hover:border-red-400'
                            }`}
                          >
                            {isAvailable ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                            {isAvailable ? 'Available' : 'Out of Stock'}
                          </button>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditItem(item)}
                            className="p-2 text-gray-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition border border-transparent hover:border-indigo-100"
                            title="Edit Item"
                          >
                            <Edit2 size={15} />
                          </button>

                          {deleteConfirmItemId === item.id ? (
                            <div className="flex items-center gap-1 animate-fadeSlideUp">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="text-[10px] font-extrabold bg-bk-red text-white px-2 py-1 rounded-lg hover:bg-bk-red-dark"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmItemId(null)}
                                className="text-[10px] font-semibold bg-gray-100 text-gray-600 px-2 py-1 rounded-lg"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItemId(item.id)}
                              className="p-2 text-gray-400 hover:text-bk-red hover:bg-red-50 rounded-xl transition border border-transparent hover:border-red-100"
                              title="Delete Item"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-bk-gold/10 flex items-center justify-center mb-4">
                      <UtensilsCrossed size={28} className="text-bk-gold/60" />
                    </div>
                    <p className="font-bold text-bk-charcoal/60 text-sm mb-1">No items found</p>
                    <p className="text-xs text-gray-400 mb-4">
                      {query ? `No results for "${query}"` : 'This filter has no items yet'}
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreateItem}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-bk-red hover:underline"
                    >
                      <Plus size={14} /> Add the first item
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Grid Cards View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-4">
          {filteredItems.map((item, idx) => {
            const isAvailable = (item.status || 'Available') === 'Available';
            const variantPrices = item.prices ? Object.values(item.prices).map(Number) : [];
            const displayPrice = item.prices
              ? Math.min(...variantPrices) === Math.max(...variantPrices)
                ? `₹${Math.min(...variantPrices)}`
                : `₹${Math.min(...variantPrices)} – ₹${Math.max(...variantPrices)}`
              : `₹${item.price}`;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-bk-gold/30 p-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-2.5 animate-fadeSlideUp"
                style={{ animationDelay: `${Math.min(idx, 12) * 25}ms` }}
              >
                <div className="flex items-start gap-3">
                  {item.image ? (
                    <div
                      className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-bk-gold/30 animate-image-focus"
                      style={{ animationDelay: `${Math.min(idx, 12) * 25}ms` }}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className={`w-full h-full object-cover ${
                          !isAvailable ? 'grayscale opacity-50' : ''
                        }`}
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-bk-gold/20 flex items-center justify-center font-black text-bk-gold-dark text-sm shrink-0">
                      BK
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="inline-block bg-amber-50 text-bk-gold-dark border border-bk-gold/30 text-[10px] font-extrabold px-2 py-0.5 rounded-full mb-1">
                      {item.categoryName}
                    </span>
                    <h3 className="font-extrabold text-sm text-bk-charcoal leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <p className="font-black text-bk-red text-sm mt-1 tabular-nums">{displayPrice}</p>
                    {item.prices && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {Object.entries(item.prices).map(([v, p]) => {
                          const VIcon = getVariantIconComponent(v, item.variantIcons, pricingModes);
                          return (
                            <span
                              key={v}
                              className="inline-flex items-center gap-1 text-[9.5px] font-bold bg-[#fffaf0] text-bk-charcoal/75 border border-bk-gold/30 px-1.5 py-0.5 rounded-md"
                            >
                              <VIcon size={9.5} className="text-bk-red shrink-0" />
                              <span>{v}</span>
                              <span className="text-bk-red font-extrabold">₹{p}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => toggleItemStatus(item.id)}
                    className={`inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border transition cursor-pointer ${
                      isAvailable
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    {isAvailable ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                    {isAvailable ? 'Available' : 'Out of Stock'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditItem(item)}
                      className="p-1.5 text-gray-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition"
                      title="Edit Item"
                    >
                      <Edit2 size={14} />
                    </button>
                    {deleteConfirmItemId === item.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="text-[10px] font-extrabold bg-bk-red text-white px-2 py-1 rounded-lg"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmItemId(item.id)}
                        className="p-1.5 text-gray-400 hover:text-bk-red hover:bg-red-50 rounded-lg transition"
                        title="Delete Item"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════════════════════════════════════════
          MODAL 1 — Manage Categories (Portaled Full-Viewport Blur)
      ══════════════════════════════════════════ */}
      {isCatManagerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsCatManagerOpen(false)}
          >
            <div
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-bk-gold/40 animate-fadeSlideUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-1 w-full bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />
              <div className="px-6 py-4 border-b border-bk-gold/30 flex items-center justify-between bg-[#fffaf2]">
                <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2">
                  <FolderCog size={20} className="text-bk-red" />
                  Manage Menu Categories
                </h3>
                <button
                  type="button"
                  onClick={() => setIsCatManagerOpen(false)}
                  className="p-1.5 rounded-full text-gray-400 hover:text-bk-charcoal hover:bg-gray-100 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <form onSubmit={handleSaveCategory} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name (e.g. Ice Cream)…"
                    className="flex-1 px-3.5 py-2 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red transition font-medium"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-bk-red hover:bg-bk-red-dark text-white rounded-xl text-xs font-extrabold shadow transition shrink-0 flex items-center gap-1"
                  >
                    <Plus size={14} /> Add
                  </button>
                </form>

                <div className="border-t border-gray-100 pt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
                  <p className="text-[10px] uppercase font-extrabold text-gray-400 tracking-wider mb-2">
                    Existing ({menuCategories.length})
                  </p>
                  {menuCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#fffaf2] border border-bk-gold/30 hover:border-bk-gold transition"
                    >
                      {editingCatId === cat.id ? (
                        <div className="flex-1 flex gap-2 items-center mr-2">
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="flex-1 px-3 py-1.5 text-xs bg-white rounded-lg border border-bk-red outline-none font-bold text-bk-charcoal"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameCategory(cat.id)}
                            className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="p-1.5 bg-gray-200 text-gray-700 rounded-lg"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-bk-charcoal">{cat.name}</span>
                          <span className="text-[11px] text-gray-500 bg-white px-2 py-0.5 rounded-full border border-bk-gold/30 font-semibold">
                            {cat.items.length} items
                          </span>
                        </div>
                      )}

                      {editingCatId !== cat.id && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            className="p-1.5 text-gray-400 hover:text-bk-red hover:bg-white rounded-lg transition"
                          >
                            <Edit2 size={13} />
                          </button>
                          {confirmDeleteCatId === cat.id ? (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="text-[10px] font-extrabold bg-red-600 text-white px-2 py-1 rounded-md"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(null)}
                                className="text-[10px] bg-gray-200 text-gray-600 px-1.5 py-1 rounded-md"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCatId(cat.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-white rounded-lg transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ══════════════════════════════════════════
          MODAL 2 — Add / Edit Item (Portaled Full-Viewport Blur)
      ══════════════════════════════════════════ */}
      {isItemModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsItemModalOpen(false)}
          >
            <div
              className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-bk-gold/40 animate-fadeSlideUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-6 py-4 border-b border-bk-gold/30 flex items-center justify-between"
                style={{ background: 'linear-gradient(135deg, #2A1B1B 0%, #3d2020 100%)' }}
              >
                <h3 className="font-extrabold text-white text-base flex items-center gap-2">
                  <Tag size={18} className="text-bk-gold" />
                  {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsItemModalOpen(false)}
                  className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmitItem} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/70 uppercase tracking-wider block mb-1.5">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Special Fried Chicken Wings"
                    className="w-full px-4 py-3 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red transition font-semibold text-bk-charcoal"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/70 uppercase tracking-wider block mb-1.5">
                    Menu Category *
                  </label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => {
                      const nextCatId = e.target.value;
                      if (!editingItem) {
                        const { hasCatVariants, rows } = buildDefaultVariantsForCategory(nextCatId);
                        setFormData((p) => ({
                          ...p,
                          categoryId: nextCatId,
                          isVariantPrice: hasCatVariants,
                          variants: rows,
                        }));
                      } else {
                        setFormData((p) => ({ ...p, categoryId: nextCatId }));
                      }
                    }}
                    className="w-full px-4 py-3 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red transition font-semibold text-bk-charcoal"
                  >
                    {menuCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <ItemPricingSection
                  isVariantPrice={formData.isVariantPrice}
                  onToggleVariantMode={(val) => setFormData((p) => ({ ...p, isVariantPrice: val }))}
                  singlePrice={formData.price}
                  onChangeSinglePrice={(val) => setFormData((p) => ({ ...p, price: val }))}
                  variants={formData.variants}
                  onChangeVariants={(rows) => setFormData((p) => ({ ...p, variants: rows }))}
                  pricingModes={pricingModes}
                  onSavePricingMode={savePricingMode}
                  onOpenModesManager={() => setIsPricingModesOpen(true)}
                />

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/70 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Product Image</span>
                    <span className="text-[10px] text-gray-400 font-normal normal-case">
                      URL or file upload
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <ImageIcon size={15} className="absolute left-3.5 top-3.5 text-gray-400" />
                      <input
                        type="text"
                        value={formData.image}
                        onChange={(e) => setFormData((p) => ({ ...p, image: e.target.value }))}
                        placeholder="Paste image URL…"
                        className="w-full pl-9 pr-3 py-3 text-xs bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red transition font-medium"
                      />
                    </div>
                    <label className="flex items-center gap-1.5 px-3.5 py-2 bg-[#181818] hover:bg-black text-white rounded-xl text-xs font-bold cursor-pointer shrink-0 transition">
                      <Upload size={14} /> Upload
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                  </div>
                  {formData.image && (
                    <div className="mt-2.5 flex items-center gap-3 p-2.5 bg-[#fffaf2] rounded-xl border border-bk-gold/30">
                      <img
                        src={formData.image}
                        alt="Preview"
                        className="w-12 h-12 rounded-xl object-cover border border-white shadow-xs"
                      />
                      <span className="text-xs font-bold text-emerald-600">Image ready</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/70 uppercase tracking-wider block mb-2">
                    Availability
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {statuses.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, status: s }))}
                        className={`py-2.5 text-xs font-extrabold rounded-xl border transition ${
                          formData.status === s
                            ? s === 'Available'
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                              : 'bg-red-600 text-white border-red-600 shadow'
                            : 'bg-[#fffaf2] text-gray-600 border-bk-gold/40'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsItemModalOpen(false)}
                    className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-sheen flex-1 py-3 bg-gradient-to-r from-bk-red to-bk-red-dark text-white rounded-xl text-xs font-extrabold shadow-md transition"
                  >
                    {editingItem ? 'Save Changes' : 'Create Item'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ══════════════════════════════════════════
          MODAL 3 — Pricing Modes & Variant Icons Studio
      ══════════════════════════════════════════ */}
      <PricingModesManagerModal
        isOpen={isPricingModesOpen}
        onClose={() => setIsPricingModesOpen(false)}
        pricingModes={pricingModes}
        onSaveMode={savePricingMode}
        onDeleteMode={deletePricingMode}
        onResetModes={resetPricingModes}
      />

      <ComboOffersModal
        isOpen={isComboModalOpen}
        onClose={() => setIsComboModalOpen(false)}
      />
    </div>
  );
}

