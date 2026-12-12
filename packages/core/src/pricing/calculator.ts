import type { FeeBreakdown, PriceTier } from '../types/event.js';

/**
 * Computes transparent itemized all-in ticket pricing strictly in integer cents.
 */
export function calculateSeatFeeBreakdown(tier: PriceTier): FeeBreakdown {
  const basePriceCents = Math.round(tier.basePriceCents);
  const facilityFeeCents = Math.round(tier.facilityFeeCents);
  const serviceFeeCents = Math.round(tier.serviceFeeCents);
  const taxableCents = basePriceCents + facilityFeeCents;
  const taxCents = Math.round((taxableCents * tier.taxRateBps) / 10_000);
  const totalCents = basePriceCents + facilityFeeCents + serviceFeeCents + taxCents;

  const nonBaseFees = facilityFeeCents + serviceFeeCents;
  const feePercentage =
    basePriceCents > 0 ? Math.round((nonBaseFees / basePriceCents) * 1000) / 10 : 0;

  return {
    basePriceCents,
    facilityFeeCents,
    serviceFeeCents,
    taxCents,
    totalCents,
    feePercentage,
  };
}

export function sumFeeBreakdowns(items: FeeBreakdown[]): FeeBreakdown {
  const totals = items.reduce(
    (acc, item) => ({
      basePriceCents: acc.basePriceCents + item.basePriceCents,
      facilityFeeCents: acc.facilityFeeCents + item.facilityFeeCents,
      serviceFeeCents: acc.serviceFeeCents + item.serviceFeeCents,
      taxCents: acc.taxCents + item.taxCents,
      totalCents: acc.totalCents + item.totalCents,
    }),
    {
      basePriceCents: 0,
      facilityFeeCents: 0,
      serviceFeeCents: 0,
      taxCents: 0,
      totalCents: 0,
    }
  );

  const nonBaseFees = totals.facilityFeeCents + totals.serviceFeeCents;
  const feePercentage =
    totals.basePriceCents > 0
      ? Math.round((nonBaseFees / totals.basePriceCents) * 1000) / 10
      : 0;

  return { ...totals, feePercentage };
}

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(remainder).padStart(2, '0')}`;
}
