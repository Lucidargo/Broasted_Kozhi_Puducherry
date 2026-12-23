import type { Order } from '../types/billing';

export const INVOICE_PREFIX = 'BK';

export interface ParsedInvoiceNo {
  isPrefixed: boolean;
  year: number | null;
  seq: number;
  raw: string;
}

/**
 * Formats a year + sequence number into e.g. "BK-2026-1" or "BK-2027-1".
 */
export function formatInvoiceNo(_year: number, seq: number): string {
  return `${INVOICE_PREFIX}-${seq}`;
}

/**
 * Parses an invoice identifier ("BK-2026-1" or legacy numeric 1001 / 76).
 * Returns { isPrefixed, year, seq, raw } or null.
 */
export function parseInvoiceNo(invoiceNo: string | number | null | undefined): ParsedInvoiceNo | null {
  if (invoiceNo === null || invoiceNo === undefined) return null;
  const raw = String(invoiceNo).trim();
  if (!raw) return null;

  const prefixedWithYearMatch = raw.match(/^BK-(\d{4})-(\d+)$/i);
  if (prefixedWithYearMatch) {
    return {
      isPrefixed: true,
      year: Number(prefixedWithYearMatch[1]),
      seq: Number(prefixedWithYearMatch[2]),
      raw: `${INVOICE_PREFIX}-${Number(prefixedWithYearMatch[2])}`,
    };
  }

  const prefixedMatch = raw.match(/^BK-(\d+)$/i);
  if (prefixedMatch) {
    return {
      isPrefixed: true,
      year: null,
      seq: Number(prefixedMatch[1]),
      raw: `${INVOICE_PREFIX}-${Number(prefixedMatch[1])}`,
    };
  }

  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) {
    return {
      isPrefixed: false,
      year: null,
      seq: numeric,
      raw,
    };
  }

  return null;
}

/**
 * Generates the next invoice number for the given reference date's calendar year:
 * - Starts at BK-2026-1 in 2026, incrementing BK-2026-2, BK-2026-3, ...
 * - Automatically resets to BK-2027-1 as soon as calendar year 2027 starts.
 */
export function getNextInvoiceNo(existingOrders: Order[] = [], refDate: Date = new Date()): string {
  const targetYear = refDate.getFullYear();
  let maxSeq = 0;

  (existingOrders || []).forEach((order) => {
    const parsed = parseInvoiceNo(order?.invoiceNo);
    if (parsed && parsed.isPrefixed && parsed.seq > maxSeq) {
      maxSeq = parsed.seq;
    }
  });

  return formatInvoiceNo(targetYear, maxSeq + 1);
}

/**
 * Computes the next 1-based Dine-In / Kitchen token number matching the BK-1..N sequence.
 * Ignores legacy 4-digit seed orders (1001..1012) and stale 4-digit tokens when BK-* sequence < 1000.
 */
export function getNextTokenNo(
  existingOrders: Order[] = [],
  heldBills: Array<{ tokenNo?: number }> = []
): number {
  let maxSeq = 0;

  (existingOrders || []).forEach((order) => {
    const parsed = parseInvoiceNo(order?.invoiceNo);
    if (parsed && parsed.isPrefixed) {
      if (parsed.seq > maxSeq) maxSeq = parsed.seq;
      const tok = Number(order?.tokenNo || 0);
      if (Number.isFinite(tok) && tok > 0 && tok < 1000 && tok > maxSeq) {
        maxSeq = tok;
      }
    }
  });

  (heldBills || []).forEach((held) => {
    const tok = Number(held?.tokenNo || 0);
    if (!Number.isFinite(tok) || tok <= 0) return;
    if (maxSeq < 1000 && tok >= 1000) return;
    if (tok > maxSeq) maxSeq = tok;
  });

  return maxSeq + 1;
}

/**
 * Formats an invoice number for UI badges, receipts, and PDFs:
 * - "BK-2026-1" or "BK-1" -> "#BK-1"
 * - Legacy numeric 76 -> "#76"
 */
export function formatDisplayInvoiceNo(invoiceNo: string | number | null | undefined): string {
  const raw = String(invoiceNo ?? '').trim();
  if (!raw) return '';
  const clean = raw.startsWith('#') ? raw.slice(1) : raw;
  const withYear = clean.match(/^BK-\d{4}-(\d+)$/i);
  if (withYear) {
    return `#${INVOICE_PREFIX}-${Number(withYear[1])}`;
  }
  if (/^BK-\d+$/i.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return `#${clean}`;
}

/**
 * Generates a continuous smooth sinusoidal ("snake" / wavy) SVG horizontal divider path.
 */
function buildWaveDividerPath(cycles = 24, period = 16, midY = 6, ctrlOffset = 5.4): string {
  const half = period / 2;
  const quarter = period / 4;
  let d = `M 0 ${midY} Q ${quarter} ${(midY - ctrlOffset).toFixed(2)} ${half} ${midY}`;
  for (let i = 1; i < cycles * 2; i += 1) {
    d += ` T ${(i + 1) * half} ${midY}`;
  }
  return d;
}

export const WAVE_DIVIDER_VIEWBOX = '0 0 384 12';
export const WAVE_DIVIDER_PATH = buildWaveDividerPath();

