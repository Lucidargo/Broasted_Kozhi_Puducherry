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
export function formatInvoiceNo(year: number, seq: number): string {
  return `${INVOICE_PREFIX}-${year}-${seq}`;
}

/**
 * Parses an invoice identifier ("BK-2026-1" or legacy numeric 1001 / 76).
 * Returns { isPrefixed, year, seq, raw } or null.
 */
export function parseInvoiceNo(invoiceNo: string | number | null | undefined): ParsedInvoiceNo | null {
  if (invoiceNo === null || invoiceNo === undefined) return null;
  const raw = String(invoiceNo).trim();
  if (!raw) return null;

  const prefixedMatch = raw.match(/^BK-(\d{4})-(\d+)$/i);
  if (prefixedMatch) {
    return {
      isPrefixed: true,
      year: Number(prefixedMatch[1]),
      seq: Number(prefixedMatch[2]),
      raw: `${INVOICE_PREFIX}-${prefixedMatch[1]}-${Number(prefixedMatch[2])}`,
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
  let maxSeqForYear = 0;

  (existingOrders || []).forEach((order) => {
    const parsed = parseInvoiceNo(order?.invoiceNo);
    if (parsed && parsed.isPrefixed && parsed.year === targetYear && parsed.seq > maxSeqForYear) {
      maxSeqForYear = parsed.seq;
    }
  });

  return formatInvoiceNo(targetYear, maxSeqForYear + 1);
}

/**
 * Formats an invoice number for UI badges, receipts, and PDFs:
 * - "BK-2026-1" -> "#BK-2026-1"
 * - Legacy numeric 76 -> "#76"
 */
export function formatDisplayInvoiceNo(invoiceNo: string | number | null | undefined): string {
  const raw = String(invoiceNo ?? '').trim();
  if (!raw) return '';
  const clean = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^BK-\d{4}-\d+$/i.test(clean)) {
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

