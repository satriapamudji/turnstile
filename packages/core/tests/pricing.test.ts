import { describe, expect, it } from 'vitest';
import { calculateSeatFeeBreakdown, formatCents, sumFeeBreakdowns } from '../src/index.js';

describe('transparent integer-cent pricing calculator', () => {
  it('computes exact itemized totals with zero float drift', () => {
    const breakdown = calculateSeatFeeBreakdown({
      tierCode: 'FLOOR',
      label: 'Floor Seated',
      colorHex: '#0ea5e9',
      basePriceCents: 14500,
      facilityFeeCents: 600,
      serviceFeeCents: 1200,
      taxRateBps: 850,
    });

    // Taxable = 14500 + 600 = 15100; 8.5% = 1283.5 -> 1284
    expect(breakdown.taxCents).toBe(1284);
    expect(breakdown.totalCents).toBe(14500 + 600 + 1200 + 1284);
    expect(breakdown.feePercentage).toBe(12.4);
  });

  it('sums multiple seats accurately and formats USD cleanly', () => {
    const a = calculateSeatFeeBreakdown({
      tierCode: 'A',
      label: 'A',
      colorHex: '#000',
      basePriceCents: 10000,
      facilityFeeCents: 500,
      serviceFeeCents: 800,
      taxRateBps: 800,
    });
    const sum = sumFeeBreakdowns([a, a]);
    expect(sum.totalCents).toBe(a.totalCents * 2);
    expect(formatCents(sum.totalCents)).toBe('$242.80');
  });
});
