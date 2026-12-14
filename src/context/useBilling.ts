import { createContext, useContext } from 'react';
import type { BillingContextValue } from '../types/billing';

export const BillingContext = createContext<BillingContextValue | null>(null);

export const MIN_ZOOM = 75;
export const MAX_ZOOM = 135;
export const ZOOM_STEP = 5;

export function useBilling(): BillingContextValue {
  const ctx = useContext(BillingContext);
  if (!ctx) throw new Error('useBilling must be used within BillingProvider');
  return ctx;
}

