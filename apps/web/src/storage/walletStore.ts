import type { OrderRecord } from '@turnstile/core';

const WALLET_KEY = 'turnstile.pwa.wallet.v1';

export function loadCachedOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedOrders(orders: OrderRecord[]): void {
  try {
    localStorage.setItem(WALLET_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function mergeAndCacheOrders(incoming: OrderRecord[]): OrderRecord[] {
  const map = new Map<string, OrderRecord>();
  for (const existing of loadCachedOrders()) {
    map.set(existing.orderId, existing);
  }
  for (const order of incoming) {
    map.set(order.orderId, order);
  }
  const merged = Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  saveCachedOrders(merged);
  return merged;
}
