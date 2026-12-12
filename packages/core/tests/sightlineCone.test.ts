import { describe, expect, it } from 'vitest';
import {
  LYRIC_HALL_BLUEPRINT,
  MERIDIAN_ARENA_BLUEPRINT,
  computeSightlineCone,
  generateVenueSeats,
} from '../src/index.js';

describe('sightline cone calculator', () => {
  it('rates a front-center floor seat as clear with small off-center angle', () => {
    const { seats } = generateVenueSeats(MERIDIAN_ARENA_BLUEPRINT);
    const frontCenter = seats.find((s) => s.sectionId === 'FL-C1' && s.rowIndex === 0 && s.seatNumber === 9);
    expect(frontCenter).toBeDefined();

    const preview = computeSightlineCone(MERIDIAN_ARENA_BLUEPRINT, frontCenter!);
    expect(preview.rating).toBe('clear');
    expect(preview.obstructionHits).toHaveLength(0);
    expect(preview.offCenterAngleDeg).toBeLessThan(10);
    expect(preview.stageHorizontalFovDeg).toBeGreaterThan(20);
  });

  it('detects FOH mix tent obstruction for seats directly behind FOH on Meridian floor', () => {
    const { seats } = generateVenueSeats(MERIDIAN_ARENA_BLUEPRINT);
    const behindFoh = seats.find((s) => s.sectionId === 'FL-C2' && s.rowIndex === 0 && s.seatNumber === 10);
    expect(behindFoh).toBeDefined();

    const preview = computeSightlineCone(MERIDIAN_ARENA_BLUEPRINT, behindFoh!);
    expect(preview.rating).toBe('potential-obstruction');
    expect(preview.obstructionHits.some((h) => h.obstructionId === 'obs-foh-rig')).toBe(true);
  });

  it('detects low Dress Circle overhang clearance on back Orchestra rows of Lyric Hall', () => {
    const { seats } = generateVenueSeats(LYRIC_HALL_BLUEPRINT);
    const backOrch = seats.find((s) => s.sectionId === 'ORCH-C' && s.rowIndex === 15 && s.seatNumber === 7);
    expect(backOrch).toBeDefined();

    const preview = computeSightlineCone(LYRIC_HALL_BLUEPRINT, backOrch!);
    expect(preview.overhangClearanceM).not.toBeNull();
    expect(preview.overhangClearanceM!).toBeLessThan(2.1);
    expect(preview.rating).toBe('potential-obstruction');
  });
});
