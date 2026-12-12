import type { ObstructionKind, VenueBlueprint, VenueCategory } from './venue.js';

export type SeatAvailabilityStatus = 'available' | 'held' | 'sold';

export interface PriceTier {
  tierCode: string;
  label: string;
  colorHex: string;
  basePriceCents: number;
  facilityFeeCents: number;
  serviceFeeCents: number;
  taxRateBps: number; // e.g., 850 = 8.50%
}

export interface FeeBreakdown {
  basePriceCents: number;
  facilityFeeCents: number;
  serviceFeeCents: number;
  taxCents: number;
  totalCents: number;
  feePercentage: number;
}

export interface EventSummary {
  id: string;
  slug: string;
  title: string;
  artist: string;
  category: string;
  startsAt: string;
  doorsAt: string;
  venueId: string;
  venueName: string;
  venueCity: string;
  venueCategory: VenueCategory;
  stageRevision: number;
  totalSeats: number;
  availableSeats: number;
  minAllInCents: number;
  maxAllInCents: number;
  description: string;
}

export interface SeatWithStatus {
  seatId: string;
  sectionId: string;
  sectionName: string;
  level: string;
  tierCode: string;
  rowLabel: string;
  rowIndex: number;
  seatNumber: number;
  x: number;
  y: number;
  z: number;
  isAccessible: boolean;
  ceilingHeightM: number | null;
  status: SeatAvailabilityStatus;
}

export interface EventDetail extends EventSummary {
  blueprint: VenueBlueprint;
  tiers: PriceTier[];
}

export interface SightlineObstructionHit {
  obstructionId: string;
  label: string;
  kind: ObstructionKind;
  distanceFromSeatM: number;
  note?: string;
}

export type SightlineRating = 'clear' | 'side-angle' | 'potential-obstruction';

export interface SightlineConePreview {
  seatId: string;
  seatPosition: { x: number; y: number; z: number };
  stageCenter: { x: number; y: number; z: number };
  stageLeftEdge: { x: number; y: number };
  stageRightEdge: { x: number; y: number };
  horizontalDistanceM: number;
  directDistanceM: number;
  /** 0 deg = dead front center, 90 deg = extreme side stage */
  offCenterAngleDeg: number;
  /** Positive = looking down at stage, Negative = looking up */
  verticalLookAngleDeg: number;
  /** Apparent horizontal field of view spanned by main stage */
  stageHorizontalFovDeg: number;
  overhangClearanceM: number | null;
  obstructionHits: SightlineObstructionHit[];
  rating: SightlineRating;
  summary: string;
}

export interface SeatCommunityNote {
  id: string;
  venueId: string;
  sectionId: string;
  rowLabel: string | null;
  authorName: string;
  rating: number;
  tags: string[];
  comment: string;
  createdAt: string;
}

export interface OrderTicket {
  ticketId: string;
  orderId: string;
  eventId: string;
  seatId: string;
  sectionName: string;
  rowLabel: string;
  seatNumber: number;
  tierLabel: string;
  allInCents: number;
  basePriceCents: number;
  facilityFeeCents: number;
  serviceFeeCents: number;
  taxCents: number;
  sightlineRating: SightlineRating;
  passCode: string;
}

export interface OrderRecord {
  orderId: string;
  eventId: string;
  eventTitle: string;
  venueName: string;
  startsAt: string;
  buyerName: string;
  buyerEmail: string;
  createdAt: string;
  subtotalBaseCents: number;
  totalFacilityCents: number;
  totalServiceCents: number;
  totalTaxCents: number;
  grandTotalCents: number;
  tickets: OrderTicket[];
}
