import type {
  BoundingBox2D,
  CurvedSectionSpec,
  GeneratedSeat,
  SectionSpec,
  StraightSectionSpec,
  VenueBlueprint,
  VenueLayoutStats,
} from '../types/venue.js';

const SEATED_EYE_HEIGHT_M = 1.15;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function formatRowLabel(index: number, style: 'alpha' | 'numeric'): string {
  if (style === 'numeric') {
    return String(index + 1);
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (index < letters.length) {
    return letters[index];
  }
  const first = letters[Math.floor(index / letters.length) - 1] ?? 'A';
  const second = letters[index % letters.length];
  return `${first}${second}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function generateStraightSection(venueId: string, section: StraightSectionSpec): GeneratedSeat[] {
  const seats: GeneratedSeat[] = [];
  const accessibleSet = new Set(section.accessibleRows ?? []);
  const rad = degToRad(section.facingAngleDeg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rakeTan = Math.tan(degToRad(section.rakeAngleDeg));

  for (let rowIdx = 0; rowIdx < section.rowCount; rowIdx++) {
    const rowLabel = formatRowLabel(rowIdx, section.rowLabelStyle);
    const localY = rowIdx * section.rowPitchM;
    const z = section.baseElevationM + localY * rakeTan + SEATED_EYE_HEIGHT_M;
    const count = section.seatsPerRow;

    for (let s = 0; s < count; s++) {
      const localX = (s - (count - 1) / 2) * section.seatPitchM;
      const worldX = section.originX + localX * cos - localY * sin;
      const worldY = section.originY + localX * sin + localY * cos;
      const seatNumber = s + 1;

      seats.push({
        seatId: `${section.id}-${rowLabel}-${seatNumber}`,
        venueId,
        sectionId: section.id,
        sectionName: section.name,
        level: section.level,
        tierCode: section.tierCode,
        rowLabel,
        rowIndex: rowIdx,
        seatNumber,
        x: round2(worldX),
        y: round2(worldY),
        z: round2(z),
        isAccessible: accessibleSet.has(rowIdx),
        ceilingHeightM: section.ceilingHeightM ?? null,
      });
    }
  }

  return seats;
}

function generateCurvedSection(venueId: string, section: CurvedSectionSpec): GeneratedSeat[] {
  const seats: GeneratedSeat[] = [];
  const accessibleSet = new Set(section.accessibleRows ?? []);
  const rakeTan = Math.tan(degToRad(section.rakeAngleDeg));
  const growth = section.seatsPerRowGrowth ?? 0;

  for (let rowIdx = 0; rowIdx < section.rowCount; rowIdx++) {
    const rowLabel = formatRowLabel(rowIdx, section.rowLabelStyle);
    const radius = section.innerRadiusM + rowIdx * section.rowPitchM;
    const z = section.baseElevationM + rowIdx * section.rowPitchM * rakeTan + SEATED_EYE_HEIGHT_M;
    const count = Math.max(2, Math.round(section.seatsPerRow + rowIdx * growth));

    for (let s = 0; s < count; s++) {
      const t = count === 1 ? 0.5 : s / (count - 1);
      const angleDeg = section.startAngleDeg + t * (section.endAngleDeg - section.startAngleDeg);
      const angleRad = degToRad(angleDeg);

      const worldX = section.centerX + radius * Math.cos(angleRad);
      const worldY = section.centerY + radius * Math.sin(angleRad);
      const seatNumber = s + 1;

      seats.push({
        seatId: `${section.id}-${rowLabel}-${seatNumber}`,
        venueId,
        sectionId: section.id,
        sectionName: section.name,
        level: section.level,
        tierCode: section.tierCode,
        rowLabel,
        rowIndex: rowIdx,
        seatNumber,
        x: round2(worldX),
        y: round2(worldY),
        z: round2(z),
        isAccessible: accessibleSet.has(rowIdx),
        ceilingHeightM: section.ceilingHeightM ?? null,
      });
    }
  }

  return seats;
}

export function generateSectionSeats(venueId: string, section: SectionSpec): GeneratedSeat[] {
  if (section.shape === 'straight') {
    return generateStraightSection(venueId, section);
  }
  return generateCurvedSection(venueId, section);
}

export function generateVenueSeats(blueprint: VenueBlueprint): {
  seats: GeneratedSeat[];
  stats: VenueLayoutStats;
} {
  const seats: GeneratedSeat[] = [];
  for (const section of blueprint.sections) {
    seats.push(...generateSectionSeats(blueprint.id, section));
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxElevationM = 0;
  let accessibleSeats = 0;

  for (const seat of seats) {
    if (seat.x < minX) minX = seat.x;
    if (seat.x > maxX) maxX = seat.x;
    if (seat.y < minY) minY = seat.y;
    if (seat.y > maxY) maxY = seat.y;
    if (seat.z > maxElevationM) maxElevationM = seat.z;
    if (seat.isAccessible) accessibleSeats += 1;
  }

  for (const stage of blueprint.stageElements) {
    minX = Math.min(minX, stage.x - stage.widthM / 2);
    maxX = Math.max(maxX, stage.x + stage.widthM / 2);
    minY = Math.min(minY, stage.y - stage.depthM / 2);
    maxY = Math.max(maxY, stage.y + stage.depthM / 2);
  }

  const bounds: BoundingBox2D = {
    minX: Number.isFinite(minX) ? round2(minX) : -30,
    maxX: Number.isFinite(maxX) ? round2(maxX) : 30,
    minY: Number.isFinite(minY) ? round2(minY) : -15,
    maxY: Number.isFinite(maxY) ? round2(maxY) : 60,
  };

  return {
    seats,
    stats: {
      totalSeats: seats.length,
      accessibleSeats,
      sectionCount: blueprint.sections.length,
      bounds,
      maxElevationM: round2(maxElevationM),
    },
  };
}
