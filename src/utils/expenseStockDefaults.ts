import type { StockExpenseCategory, StockItem, StockUnit } from '../types/billing';

export const CATEGORY_EMOJI_OPTIONS = [
  '📦',
  '🍅',
  '🍗',
  '🧴',
  '🌾',
  '🌶️',
  '🧀',
  '🥤',
  '🔥',
  '🧂',
  '🧅',
  '🥔',
  '🐟',
  '🥐',
  '🥬',
  '🍟',
];

export const DEFAULT_EXPENSE_CATEGORIES: StockExpenseCategory[] = [
  { id: 'expcat-vegetables', name: 'Vegetables', icon: '🍅', isDefault: true },
  { id: 'expcat-chicken', name: 'Chicken & Meat', icon: '🍗', isDefault: true },
  { id: 'expcat-oils', name: 'Oils', icon: '🧴', isDefault: true },
  { id: 'expcat-grains', name: 'Grains & Flour', icon: '🌾', isDefault: true },
  { id: 'expcat-spices', name: 'Spices & Sauces', icon: '🌶️', isDefault: true },
  { id: 'expcat-packaging', name: 'Packaging', icon: '📦', isDefault: true },
  { id: 'expcat-dairy', name: 'Dairy & Drinks', icon: '🧀', isDefault: true },
  { id: 'expcat-gas', name: 'Fuel & Gas', icon: '🔥', isDefault: true },
];

export const STOCK_CATEGORIES = DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name);

export const STOCK_UNITS: StockUnit[] = ['Kg', 'Ltr', 'g', 'ml', 'Pcs', 'Pack', 'Box', 'Bottle'];

export function getExpenseCategoryEmoji(
  categoryName: string,
  categories?: StockExpenseCategory[]
): string {
  const clean = (categoryName || '').trim().toLowerCase();
  if (clean === 'employee salary') return '💼';
  if (clean === 'person / amount' || clean === 'hand cash' || clean === 'manual' || clean === 'money in') return '💰';
  const match = categories?.find((c) => c.name.trim().toLowerCase() === clean);
  if (match) return match.icon;
  if (clean.includes('veg') || clean.includes('tomato')) return '🍅';
  if (clean.includes('chicken') || clean.includes('meat')) return '🍗';
  if (clean.includes('oil')) return '🧴';
  if (clean.includes('grain') || clean.includes('flour')) return '🌾';
  if (clean.includes('spice') || clean.includes('sauce') || clean.includes('masala')) return '🌶️';
  if (clean.includes('pack') || clean.includes('box')) return '📦';
  if (clean.includes('dairy') || clean.includes('drink')) return '🧀';
  if (clean.includes('gas') || clean.includes('fuel')) return '🔥';
  return '📦';
}

export function getStockItemEmoji(
  itemName: string,
  categoryName?: string,
  categories?: StockExpenseCategory[]
): string {
  const q = (itemName || '').trim().toLowerCase();
  if (q.includes('oil') || q.includes('ghee') || q.includes('butter')) return '🧴';
  if (q.includes('tomato')) return '🍅';
  if (q.includes('onion')) return '🧅';
  if (q.includes('potato') || q.includes('fries')) return '🥔';
  if (q.includes('chicken') || q.includes('meat') || q.includes('wing') || q.includes('breast') || q.includes('kozhi')) return '🍗';
  if (q.includes('fish') || q.includes('prawn') || q.includes('seafood')) return '🐟';
  if (q.includes('spice') || q.includes('masala') || q.includes('chilli') || q.includes('pepper') || q.includes('sauce')) return '🌶️';
  if (q.includes('salt') || q.includes('sugar')) return '🧂';
  if (q.includes('flour') || q.includes('maida') || q.includes('rice') || q.includes('wheat') || q.includes('grain')) return '🌾';
  if (q.includes('cheese') || q.includes('paneer') || q.includes('milk') || q.includes('curd')) return '🧀';
  if (q.includes('juice') || q.includes('soda') || q.includes('drink') || q.includes('water') || q.includes('bottle')) return '🥤';
  if (q.includes('box') || q.includes('pack') || q.includes('bag') || q.includes('parcel') || q.includes('cup')) return '📦';
  if (q.includes('gas') || q.includes('cylinder') || q.includes('fuel')) return '🔥';
  return getExpenseCategoryEmoji(categoryName || '', categories);
}

export const INITIAL_STOCK_ITEMS: StockItem[] = [];

export function resolveStockItemImage(
  _name: string,
  _category?: string,
  explicitImg?: string
): string | undefined {
  if (
    explicitImg &&
    (explicitImg.startsWith('data:') ||
      explicitImg.startsWith('http://') ||
      explicitImg.startsWith('https://'))
  ) {
    return explicitImg;
  }
  return undefined;
}

export function hydrateStockItemImages(items: StockItem[]): StockItem[] {
  return items.map((it) => {
    const isCustom =
      it.image &&
      (it.image.startsWith('data:') ||
        it.image.startsWith('http://') ||
        it.image.startsWith('https://'));
    return isCustom ? it : { ...it, image: undefined };
  });
}
