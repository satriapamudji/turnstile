import type {
  SightlineConePreview,
  SightlineObstructionHit,
  SightlineRating,
} from '../types/event.js';
import type { ObstructionVolume, StageElement, Vec2, VenueBlueprint } from '../types/venue.js';

const PERFORMER_EYE_OFFSET_M = 1.6;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * 2D Liang-Barsky segment vs. axis-aligned bounding box intersection test.
 * Returns normalized t in [0, 1] for entry point if segment intersects box, else null.
 */
function segmentIntersectsRect2D(
  p0: Vec2,
  p1: Vec2,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): number | null {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;

  let t0 = 0;
  let t1 = 1;

  const checks: Array<[number, number]> = [
    [-dx, p0.x - minX],
    [dx, maxX - p0.x],
    [-dy, p0.y - minY],
    [dy, maxY - p0.y],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return t0 <= t1 ? t0 : null;
}

function getMainStage(blueprint: VenueBlueprint): StageElement {
  const main = blueprint.stageElements.find((s) => s.kind === 'main_stage');
  if (main) return main;
  return (
    blueprint.stageElements[0] ?? {
      id: 'default-stage',
      label: 'Main Stage',
      kind: 'main_stage',
      x: 0,
      y: -4,
      widthM: 18,
      depthM: 10,
      elevationM: 1.5,
    }
  );
}

/**
 * Geometric sightline cone calculator for the SVG wireframe preview.
 * Samples 3 rays from the seat toward stage left, center, and right and checks
 * 2D footprint intersections + vertical elevation bounds against obstruction volumes.
 */
export function computeSightlineCone(
  blueprint: VenueBlueprint,
  seat: {
    seatId: string;
    x: number;
    y: number;
    z: number;
    ceilingHeightM: number | null;
  }
): SightlineConePreview {
  const mainStage = getMainStage(blueprint);
  const stageCenter = {
    x: mainStage.x,
    y: mainStage.y,
    z: mainStage.elevationM + PERFORMER_EYE_OFFSET_M,
  };
  const stageLeftEdge = {
    x: mainStage.x - mainStage.widthM / 2,
    y: mainStage.y + mainStage.depthM / 2,
  };
  const stageRightEdge = {
    x: mainStage.x + mainStage.widthM / 2,
    y: mainStage.y + mainStage.depthM / 2,
  };

  const dx = stageCenter.x - seat.x;
  const dy = stageCenter.y - seat.y;
  const dz = stageCenter.z - seat.z;

  const horizontalDistanceM = Math.hypot(dx, dy);
  const directDistanceM = Math.hypot(dx, dy, dz);

  // Stage normal points along +Y from stage center. Vector from stage to seat is (-dx, -dy).
  const stageToSeatX = seat.x - stageCenter.x;
  const stageToSeatY = seat.y - stageCenter.y;
  const angleFromCenterRad = Math.atan2(Math.abs(stageToSeatX), Math.max(0.01, stageToSeatY));
  const offCenterAngleDeg = (angleFromCenterRad * 180) / Math.PI;

  // Positive = looking down from elevated bowl; Negative = looking up from floor
  const verticalLookAngleDeg = (-Math.atan2(dz, Math.max(0.01, horizontalDistanceM)) * 180) / Math.PI;

  // Horizontal FOV angle subtended by stage left/right edges
  const vL = { x: stageLeftEdge.x - seat.x, y: stageLeftEdge.y - seat.y };
  const vR = { x: stageRightEdge.x - seat.x, y: stageRightEdge.y - seat.y };
  const dot = vL.x * vR.x + vL.y * vR.y;
  const mag = Math.max(0.01, Math.hypot(vL.x, vL.y) * Math.hypot(vR.x, vR.y));
  const clampedCos = Math.max(-1, Math.min(1, dot / mag));
  const stageHorizontalFovDeg = (Math.acos(clampedCos) * 180) / Math.PI;

  // Check 3 rays (left edge, center, right edge) against obstructions
  const sampleTargets: Vec2[] = [
    stageLeftEdge,
    { x: stageCenter.x, y: stageCenter.y },
    stageRightEdge,
  ];

  const hitMap = new Map<string, SightlineObstructionHit>();

  for (const obs of blueprint.obstructions) {
    if (obs.kind === 'balcony_overhang') {
      continue;
    }
    const minX = obs.x - obs.widthM / 2;
    const maxX = obs.x + obs.widthM / 2;
    const minY = obs.y - obs.depthM / 2;
    const maxY = obs.y + obs.depthM / 2;

    for (const target of sampleTargets) {
      const t = segmentIntersectsRect2D(
        { x: seat.x, y: seat.y },
        target,
        minX,
        maxX,
        minY,
        maxY
      );
      if (t !== null && t > 0.02 && t < 0.98) {
        const zAtHit = seat.z + t * (stageCenter.z - seat.z);
        if (zAtHit >= obs.minZM && zAtHit <= obs.maxZM) {
          const distToObs = round1(Math.hypot(target.x - seat.x, target.y - seat.y) * t);
          if (!hitMap.has(obs.id)) {
            hitMap.set(obs.id, {
              obstructionId: obs.id,
              label: obs.label,
              kind: obs.kind,
              distanceFromSeatM: distToObs,
              note: obs.note,
            });
          }
        }
      }
    }
  }

  // Check balcony overhang clearance if seat has a ceiling height defined
  let overhangClearanceM: number | null = null;
  if (seat.ceilingHeightM !== null) {
    overhangClearanceM = round1(seat.ceilingHeightM - seat.z);
    if (overhangClearanceM < 2.1) {
      const overhangObs: ObstructionVolume | undefined = blueprint.obstructions.find(
        (o) => o.kind === 'balcony_overhang'
      );
      hitMap.set('overhang-clip', {
        obstructionId: overhangObs?.id ?? 'overhang-clip',
        label: overhangObs?.label ?? 'Upper Balcony Overhang',
        kind: 'balcony_overhang',
        distanceFromSeatM: 2.5,
        note: `Low ceiling clearance (${overhangClearanceM}m) may clip upper stage lighting or screens.`,
      });
    }
  }

  const obstructionHits = Array.from(hitMap.values()).sort(
    (a, b) => a.distanceFromSeatM - b.distanceFromSeatM
  );

  let rating: SightlineRating = 'clear';
  let summary = `Clear front-facing sightline (${round1(horizontalDistanceM)}m to stage).`;

  if (obstructionHits.length > 0) {
    rating = 'potential-obstruction';
    summary = `Potential obstruction in sightline cone: ${obstructionHits
      .map((h) => h.label)
      .join(', ')}.`;
  } else if (offCenterAngleDeg > 52) {
    rating = 'side-angle';
    summary = `Steep side-stage angle (${round1(offCenterAngleDeg)}° off center) — rear stage depth may be partially hidden.`;
  } else if (offCenterAngleDeg > 32) {
    summary = `Angled bowl view (${round1(offCenterAngleDeg)}° off center, ${round1(horizontalDistanceM)}m to stage).`;
  }

  return {
    seatId: seat.seatId,
    seatPosition: { x: seat.x, y: seat.y, z: seat.z },
    stageCenter,
    stageLeftEdge,
    stageRightEdge,
    horizontalDistanceM: round1(horizontalDistanceM),
    directDistanceM: round1(directDistanceM),
    offCenterAngleDeg: round1(offCenterAngleDeg),
    verticalLookAngleDeg: round1(verticalLookAngleDeg),
    stageHorizontalFovDeg: round1(stageHorizontalFovDeg),
    overhangClearanceM,
    obstructionHits,
    rating,
    summary,
  };
}
