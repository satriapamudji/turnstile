import { describe, expect, it } from 'vitest';
import {
  BUILTIN_VENUE_BLUEPRINTS,
  LYRIC_HALL_BLUEPRINT,
  MERIDIAN_ARENA_BLUEPRINT,
  REDWOOD_BOWL_BLUEPRINT,
  formatRowLabel,
  generateVenueSeats,
} from '../src/index.js';

describe('parametric venue seat generator', () => {
  it('formats alpha and numeric row labels cleanly', () => {
    expect(formatRowLabel(0, 'alpha')).toBe('A');
    expect(formatRowLabel(25, 'alpha')).toBe('Z');
    expect(formatRowLabel(26, 'alpha')).toBe('AA');
    expect(formatRowLabel(0, 'numeric')).toBe('1');
    expect(formatRowLabel(14, 'numeric')).toBe('15');
  });

  it('generates thousands of unique deterministic seats across all 3 fictional venues', () => {
    for (const bp of BUILTIN_VENUE_BLUEPRINTS) {
      const { seats, stats } = generateVenueSeats(bp);
      expect(seats.length).toBe(stats.totalSeats);
      expect(stats.totalSeats).toBeGreaterThan(800);
      expect(stats.accessibleSeats).toBeGreaterThan(0);

      const ids = new Set(seats.map((s) => s.seatId));
      expect(ids.size).toBe(seats.length);
    }

    expect(generateVenueSeats(MERIDIAN_ARENA_BLUEPRINT).stats.totalSeats).toBeGreaterThan(3500);
    expect(generateVenueSeats(REDWOOD_BOWL_BLUEPRINT).stats.totalSeats).toBeGreaterThan(1500);
    expect(generateVenueSeats(LYRIC_HALL_BLUEPRINT).stats.totalSeats).toBeGreaterThan(850);
  });

  it('elevates rear rows according to rake angle', () => {
    const { seats } = generateVenueSeats(MERIDIAN_ARENA_BLUEPRINT);
    const front = seats.find((s) => s.sectionId === '103' && s.rowIndex === 0);
    const back = seats.find((s) => s.sectionId === '103' && s.rowIndex === 14);
    expect(front).toBeDefined();
    expect(back).toBeDefined();
    expect(back!.z).toBeGreaterThan(front!.z + 4);
  });
});
