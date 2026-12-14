import {
  CircleDot,
  Flame,
  Sparkles,
  ChefHat,
  Zap,
  Crown,
  Star,
  Leaf,
  Drumstick,
  Pizza,
  Sandwich,
  CupSoda,
  Cherry,
  Award,
  Layers,
  Heart,
  type LucideIcon,
} from 'lucide-react';
import type { PricingMode, VariantIconOption } from '../types/billing';

export const VARIANT_ICON_OPTIONS: VariantIconOption[] = [
  { id: 'circle', label: 'Classic', Icon: CircleDot },
  { id: 'flame', label: 'Spicy / Hot', Icon: Flame },
  { id: 'sparkles', label: 'Korean / Glaze', Icon: Sparkles },
  { id: 'chef', label: 'Tandoori / Masala', Icon: ChefHat },
  { id: 'zap', label: 'Peri Peri / Zing', Icon: Zap },
  { id: 'crown', label: 'Royal / Large', Icon: Crown },
  { id: 'star', label: 'Special', Icon: Star },
  { id: 'leaf', label: 'Veg / Herb', Icon: Leaf },
  { id: 'drumstick', label: 'Chicken', Icon: Drumstick },
  { id: 'pizza', label: 'Cheese', Icon: Pizza },
  { id: 'sandwich', label: 'Grilled', Icon: Sandwich },
  { id: 'cupsoda', label: 'Drink / Shake', Icon: CupSoda },
  { id: 'cherry', label: 'Berry / Topping', Icon: Cherry },
  { id: 'award', label: 'Signature', Icon: Award },
  { id: 'layers', label: 'Medium / Portion', Icon: Layers },
  { id: 'heart', label: 'Popular / Sweet', Icon: Heart },
];

export const VARIANT_ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  VARIANT_ICON_OPTIONS.map((opt) => [opt.id, opt.Icon])
);

export const DEFAULT_PRICING_MODES: PricingMode[] = [
  {
    id: 'bk-3-flavors',
    name: 'BK 3-Flavors',
    description: 'Normal, Nashville & Korean flavors',
    variants: [
      { name: 'Normal', icon: 'circle', defaultPrice: 99 },
      { name: 'Nashville', icon: 'flame', defaultPrice: 119 },
      { name: 'Korean', icon: 'sparkles', defaultPrice: 119 },
    ],
  },
  {
    id: 'fries-2-flavors',
    name: 'Fries 2-Flavors',
    description: 'Normal & Tandoori masala',
    variants: [
      { name: 'Normal', icon: 'circle', defaultPrice: 89 },
      { name: 'Tandoori', icon: 'chef', defaultPrice: 99 },
    ],
  },
  {
    id: 'fries-4-flavors',
    name: 'All 4-Flavors',
    description: 'Normal, Tandoori, Nashville & Korean',
    variants: [
      { name: 'Normal', icon: 'circle', defaultPrice: 89 },
      { name: 'Tandoori', icon: 'chef', defaultPrice: 99 },
      { name: 'Nashville', icon: 'flame', defaultPrice: 109 },
      { name: 'Korean', icon: 'sparkles', defaultPrice: 109 },
    ],
  },
  {
    id: 'portion-sizes',
    name: 'Sizes (S / M / L)',
    description: 'Small, Medium & Large portions',
    variants: [
      { name: 'Small', icon: 'circle', defaultPrice: 99 },
      { name: 'Medium', icon: 'layers', defaultPrice: 149 },
      { name: 'Large', icon: 'crown', defaultPrice: 199 },
    ],
  },
  {
    id: 'half-full',
    name: 'Half & Full',
    description: 'Half portion & Full portion',
    variants: [
      { name: 'Half', icon: 'drumstick', defaultPrice: 299 },
      { name: 'Full', icon: 'crown', defaultPrice: 519 },
    ],
  },
  {
    id: 'boba-toppings',
    name: 'Boba Toppings',
    description: 'Raspberry, Lychee & Strawberry',
    variants: [
      { name: 'Raspberry', icon: 'cherry', defaultPrice: 150 },
      { name: 'Lychee', icon: 'sparkles', defaultPrice: 150 },
      { name: 'Strawberry', icon: 'heart', defaultPrice: 150 },
    ],
  },
];

export function guessDefaultIconId(variantName = ''): string {
  const lower = String(variantName).trim().toLowerCase();
  if (!lower) return 'circle';
  if (lower.includes('nashville') || lower.includes('spicy') || lower.includes('hot') || lower.includes('chili')) {
    return 'flame';
  }
  if (lower.includes('korean') || lower.includes('glaze') || lower.includes('lychee')) {
    return 'sparkles';
  }
  if (lower.includes('tandoori') || lower.includes('masala') || lower.includes('tikka')) {
    return 'chef';
  }
  if (lower.includes('peri') || lower.includes('zing') || lower.includes('crispy')) {
    return 'zap';
  }
  if (lower.includes('large') || lower.includes('full') || lower.includes('jumbo') || lower.includes('royal') || lower.includes('king')) {
    return 'crown';
  }
  if (lower.includes('medium') || lower.includes('double')) {
    return 'layers';
  }
  if (lower.includes('half') || lower.includes('chicken') || lower.includes('wings')) {
    return 'drumstick';
  }
  if (lower.includes('veg') || lower.includes('mint') || lower.includes('herb') || lower.includes('melon')) {
    return 'leaf';
  }
  if (lower.includes('cheese') || lower.includes('pizza') || lower.includes('corn')) {
    return 'pizza';
  }
  if (lower.includes('raspberry') || lower.includes('berry') || lower.includes('cherry')) {
    return 'cherry';
  }
  if (lower.includes('strawberry') || lower.includes('sweet')) {
    return 'heart';
  }
  if (lower.includes('special') || lower.includes('signature')) {
    return 'star';
  }
  return 'circle';
}

export function resolveVariantIconId(
  variantName: string,
  itemVariantIcons?: Record<string, string>,
  pricingModes: PricingMode[] = DEFAULT_PRICING_MODES
): string {
  if (itemVariantIcons && itemVariantIcons[variantName] && VARIANT_ICON_MAP[itemVariantIcons[variantName]]) {
    return itemVariantIcons[variantName];
  }
  const lower = String(variantName || '').trim().toLowerCase();
  if (Array.isArray(pricingModes)) {
    for (const mode of pricingModes) {
      for (const v of mode.variants || []) {
        if (String(v.name || '').trim().toLowerCase() === lower && VARIANT_ICON_MAP[v.icon]) {
          return v.icon;
        }
      }
    }
  }
  return guessDefaultIconId(variantName);
}

export function getVariantIconComponent(
  variantName: string,
  itemVariantIcons?: Record<string, string>,
  pricingModes: PricingMode[] = DEFAULT_PRICING_MODES
): LucideIcon {
  const iconId = resolveVariantIconId(variantName, itemVariantIcons, pricingModes);
  return VARIANT_ICON_MAP[iconId] || CircleDot;
}

export function detectMatchingPresetId(
  variantNames: string[] = [],
  pricingModes: PricingMode[] = DEFAULT_PRICING_MODES
): string | null {
  const cleanNames = variantNames.map((n) => String(n).trim().toLowerCase()).filter(Boolean);
  if (cleanNames.length === 0) return null;
  for (const mode of pricingModes) {
    const modeNames = (mode.variants || []).map((v) => String(v.name).trim().toLowerCase());
    if (
      modeNames.length === cleanNames.length &&
      modeNames.every((mn, idx) => mn === cleanNames[idx])
    ) {
      return mode.id;
    }
  }
  return 'custom';
}

