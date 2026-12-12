import { describe, expect, it } from 'vitest';
import { calculateSeatFeeBreakdown, formatCents } from '@turnstile/core';

describe('web pricing presentation helpers', () => {
  it('formats all-in transparent pricing for seat cards', () => {
    const res = calculateSeatFeeBreakdown({
      tierCode: 'ORCH',
      label: 'Orchestra',
      colorHex: '#0ea5e9',
      basePriceCents: 9800,
      facilityFeeCents: 500,
      serviceFeeCents: 750,
      taxRateBps: 625,
    });
    expect(formatCents(res.totalCents)).toBe('$116.94');
  });
});
