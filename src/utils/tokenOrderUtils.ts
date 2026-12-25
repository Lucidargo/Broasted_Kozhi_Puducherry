import type { CartItem, HeldTableBill, Order, OrderRound } from '../types/billing';

/**
 * Combines items across rounds so duplicate dishes/variants sum their quantities cleanly.
 */
export function mergeCartItems(lists: CartItem[][]): CartItem[] {
  const merged: CartItem[] = [];
  const indexByKey = new Map<string, number>();

  for (const list of lists) {
    for (const item of list) {
      if (!item || item.qty <= 0) continue;
      const existingIdx = indexByKey.get(item.key);
      if (existingIdx !== undefined) {
        merged[existingIdx] = {
          ...merged[existingIdx],
          qty: merged[existingIdx].qty + item.qty,
        };
      } else {
        indexByKey.set(item.key, merged.length);
        merged.push({ ...item });
      }
    }
  }

  return merged;
}

export function getHeldBillRounds(held: HeldTableBill): OrderRound[] {
  if (Array.isArray(held.rounds) && held.rounds.length > 0) {
    return held.rounds;
  }
  if (!Array.isArray(held.items) || held.items.length === 0) {
    return [];
  }
  return [
    {
      roundNo: 1,
      items: held.items.map((it) => ({ ...it })),
      createdAt: held.heldAt || new Date().toISOString(),
      miniPrinted: true,
    },
  ];
}

export function getHeldBillSentItems(held: HeldTableBill): CartItem[] {
  const rounds = getHeldBillRounds(held);
  if (rounds.length > 0) {
    return mergeCartItems(rounds.map((r) => r.items));
  }
  return (held.items || []).map((it) => ({ ...it }));
}

export function getHeldBillPaidAmount(held: HeldTableBill): number {
  if (!Array.isArray(held.payments) || held.payments.length === 0) {
    return 0;
  }
  return held.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
}

export function getOrderPaidAmount(order: Order): number {
  if (Array.isArray(order.payments) && order.payments.length > 0) {
    return order.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  }
  return order.isPaid === false ? 0 : Number(order.total || 0);
}

export function isWalkInToken(held: Pick<HeldTableBill, 'guestType' | 'tableId'>): boolean {
  return held.guestType === 'walk-in' || held.tableId === 'walk-in' || held.tableId === 'token-only';
}

