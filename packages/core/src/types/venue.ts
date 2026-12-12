export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type VenueCategory = 'arena' | 'amphitheater' | 'theater';

export type StageElementKind = 'main_stage' | 'catwalk' | 'b_stage' | 'foh_booth';

export interface StageElement {
  id: string;
  label: string;
  kind: StageElementKind;
  /** Center position in meters (x: lateral, y: depth from front of main stage, z: deck top elevation) */
  x: number;
  y: number;
  widthM: number;
  depthM: number;
  elevationM: number;
}

export type ObstructionKind =
  | 'speaker_tower'
  | 'lighting_rig'
  | 'structural_column'
  | 'balcony_overhang'
  | 'mix_tent';

export interface ObstructionVolume {
  id: string;
  label: string;
  kind: ObstructionKind;
  /** Center (x, y) in meters */
  x: number;
  y: number;
  widthM: number;
  depthM: number;
  /** Bottom and top vertical bounds in meters */
  minZM: number;
  maxZM: number;
  /** Optional description surfaced to buyers */
  note?: string;
}

export type SectionShape = 'straight' | 'curved';

export interface BaseSectionSpec {
  id: string;
  name: string;
  level: 'floor' | 'lower' | 'club' | 'upper' | 'balcony';
  shape: SectionShape;
  tierCode: string;
  rowCount: number;
  seatsPerRow: number;
  /** Optional growth of seats per row on curved arcs */
  seatsPerRowGrowth?: number;
  /** Starting row label index (0 -> A, or numeric 1 -> 1) */
  rowLabelStyle: 'alpha' | 'numeric';
  baseElevationM: number;
  rakeAngleDeg: number;
  rowPitchM: number;
  seatPitchM: number;
  /** Optional ceiling height above this section if under an overhang */
  ceilingHeightM?: number;
  /** Row indices (0-based) flagged as ADA accessible */
  accessibleRows?: number[];
}

export interface StraightSectionSpec extends BaseSectionSpec {
  shape: 'straight';
  /** Center of row 0 in meters */
  originX: number;
  originY: number;
  /** Rotation in degrees around Z axis (0 = facing -Y toward stage) */
  facingAngleDeg: number;
}

export interface CurvedSectionSpec extends BaseSectionSpec {
  shape: 'curved';
  /** Center of curvature in meters (typically near stage center) */
  centerX: number;
  centerY: number;
  /** Radius of first row in meters */
  innerRadiusM: number;
  /** Start/end polar angles in degrees where 90° = +Y (directly back from stage) */
  startAngleDeg: number;
  endAngleDeg: number;
}

export type SectionSpec = StraightSectionSpec | CurvedSectionSpec;

export interface VenueBlueprint {
  id: string;
  slug: string;
  name: string;
  city: string;
  category: VenueCategory;
  description: string;
  revision: number;
  stageElements: StageElement[];
  obstructions: ObstructionVolume[];
  sections: SectionSpec[];
}

export interface GeneratedSeat {
  seatId: string;
  venueId: string;
  sectionId: string;
  sectionName: string;
  level: BaseSectionSpec['level'];
  tierCode: string;
  rowLabel: string;
  rowIndex: number;
  seatNumber: number;
  /** 3D seated eye-level position in meters */
  x: number;
  y: number;
  z: number;
  isAccessible: boolean;
  ceilingHeightM: number | null;
}

export interface BoundingBox2D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface VenueLayoutStats {
  totalSeats: number;
  accessibleSeats: number;
  sectionCount: number;
  bounds: BoundingBox2D;
  maxElevationM: number;
}
