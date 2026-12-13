export const SPLIT_PAYMENT_MODE = 'Cash + UPI';

export const PAYMENT_MODES = ['Cash', 'UPI', 'Card', SPLIT_PAYMENT_MODE];

/**
 * Round a currency number to 2 decimal places safely without floating-point drift.
 */
export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Format currency value cleanly: whole numbers without decimals (50), fractional with 2 decimals (49.50).
 */
export function formatShortAmount(value) {
  const rounded = roundCurrency(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

/**
 * Return true if the order represents a valid Cash + UPI split payment.
 */
export function isSplitPaymentOrder(order) {
  return (
    order?.paymentMode === SPLIT_PAYMENT_MODE &&
    order?.paymentSplit != null &&
    typeof order.paymentSplit === 'object'
  );
}

/**
 * Return the exact Cash, UPI, and Card amounts collected for an order.
 */
export function getOrderPaymentAmounts(order) {
  const total = roundCurrency(order?.total || 0);
  if (isSplitPaymentOrder(order)) {
    return {
      cash: roundCurrency(order.paymentSplit.cash || 0),
      upi: roundCurrency(order.paymentSplit.upi || 0),
      card: 0,
    };
  }

  const mode = order?.paymentMode || 'Cash';
  if (mode === 'UPI') return { cash: 0, upi: total, card: 0 };
  if (mode === 'Card') return { cash: 0, upi: 0, card: total };
  return { cash: total, upi: 0, card: 0 };
}

/**
 * Format payment label with split details when applicable.
 */
export function formatPaymentLabel(order, curr = '₹') {
  if (isSplitPaymentOrder(order)) {
    const { cash, upi } = getOrderPaymentAmounts(order);
    return `${SPLIT_PAYMENT_MODE} (Cash ${curr}${formatShortAmount(cash)} + UPI ${curr}${formatShortAmount(upi)})`;
  }
  return order?.paymentMode || 'Cash';
}

/**
 * Calculates discount breakdown ({ type, rate, amount, netTotal }) from a subtotal and discount draft.
 */
export function calculateDiscount(subtotal = 0, discountDraft = { type: 'amount', value: '' }) {
  const cleanSubtotal = Math.max(0, roundCurrency(subtotal));
  const type = discountDraft?.type === 'percent' ? 'percent' : 'amount';
  const rawNum = parseFloat(discountDraft?.value);
  if (!Number.isFinite(rawNum) || rawNum <= 0 || cleanSubtotal <= 0) {
    return { type, rate: 0, amount: 0, netTotal: cleanSubtotal };
  }

  if (type === 'percent') {
    const clampedRate = Math.min(100, Math.max(0, roundCurrency(rawNum)));
    const amount = Math.min(cleanSubtotal, roundCurrency((cleanSubtotal * clampedRate) / 100));
    return {
      type,
      rate: clampedRate,
      amount,
      netTotal: Math.max(0, roundCurrency(cleanSubtotal - amount)),
    };
  }

  const amount = Math.min(cleanSubtotal, Math.max(0, roundCurrency(rawNum)));
  return {
    type,
    rate: amount,
    amount,
    netTotal: Math.max(0, roundCurrency(cleanSubtotal - amount)),
  };
}

/**
 * Extracts normalized discount details ({ amount, label }) from a saved order.
 */
export function getOrderDiscountInfo(order) {
  const subtotal = roundCurrency(order?.subtotal || 0);
  const total = roundCurrency(order?.total || 0);
  const explicit = Number(order?.discountAmount);
  const amount =
    Number.isFinite(explicit) && explicit > 0
      ? roundCurrency(explicit)
      : subtotal > total
      ? roundCurrency(subtotal - total)
      : 0;

  if (amount <= 0) {
    return { amount: 0, label: '' };
  }

  if (order?.discountType === 'percent' && Number(order?.discountValue) > 0) {
    return {
      amount,
      label: `Discount (${formatShortAmount(order.discountValue)}%)`,
    };
  }

  return { amount, label: 'Discount' };
}

