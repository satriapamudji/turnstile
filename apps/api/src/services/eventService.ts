import {
  calculateSeatFeeBreakdown,
  computeSightlineCone,
  type EventDetail,
  type EventSummary,
  type PriceTier,
  type SeatWithStatus,
  type SightlineConePreview,
  type VenueBlueprint,
} from '@turnstile/core';
import type { TurnstileDb } from '../db/database.js';

interface EventRow {
  id: string;
  slug: string;
  venue_id: string;
  title: string;
  artist: string;
  category: string;
  description: string;
  starts_at: string;
  doors_at: string;
  stage_revision: number;
  venue_name: string;
  venue_city: string;
  venue_category: 'arena' | 'amphitheater' | 'theater';
  blueprint_json: string;
  total_seats: number;
  available_seats: number;
}

interface TierRow {
  tier_code: string;
  label: string;
  color_hex: string;
  base_price_cents: number;
  facility_fee_cents: number;
  service_fee_cents: number;
  tax_rate_bps: number;
}

interface SeatRow {
  seat_id: string;
  section_id: string;
  section_name: string;
  level: string;
  tier_code: string;
  row_label: string;
  row_index: number;
  seat_number: number;
  x: number;
  y: number;
  z: number;
  is_accessible: number;
  ceiling_height_m: number | null;
  status: 'available' | 'held' | 'sold';
}

function mapTier(row: TierRow): PriceTier {
  return {
    tierCode: row.tier_code,
    label: row.label,
    colorHex: row.color_hex,
    basePriceCents: row.base_price_cents,
    facilityFeeCents: row.facility_fee_cents,
    serviceFeeCents: row.service_fee_cents,
    taxRateBps: row.tax_rate_bps,
  };
}

function mapSeat(row: SeatRow): SeatWithStatus {
  return {
    seatId: row.seat_id,
    sectionId: row.section_id,
    sectionName: row.section_name,
    level: row.level,
    tierCode: row.tier_code,
    rowLabel: row.row_label,
    rowIndex: row.row_index,
    seatNumber: row.seat_number,
    x: row.x,
    y: row.y,
    z: row.z,
    isAccessible: row.is_accessible === 1,
    ceilingHeightM: row.ceiling_height_m,
    status: row.status,
  };
}

export class EventService {
  constructor(private readonly db: TurnstileDb) {}

  listEvents(): EventSummary[] {
    const rows = this.db
      .prepare(
        `
      SELECT
        e.id, e.slug, e.venue_id, e.title, e.artist, e.category, e.description,
        e.starts_at, e.doors_at, e.stage_revision,
        v.name AS venue_name, v.city AS venue_city, v.category AS venue_category,
        v.blueprint_json,
        COUNT(s.seat_id) AS total_seats,
        SUM(CASE WHEN s.status = 'available' THEN 1 ELSE 0 END) AS available_seats
      FROM events e
      JOIN venues v ON v.id = e.venue_id
      LEFT JOIN event_seats s ON s.event_id = e.id
      GROUP BY e.id
      ORDER BY e.starts_at ASC
    `
      )
      .all() as EventRow[];

    const tiersStmt = this.db.prepare(
      'SELECT tier_code, label, color_hex, base_price_cents, facility_fee_cents, service_fee_cents, tax_rate_bps FROM event_tiers WHERE event_id = ?'
    );

    return rows.map((row) => {
      const tiers = (tiersStmt.all(row.id) as TierRow[]).map(mapTier);
      const allIns = tiers.map((t) => calculateSeatFeeBreakdown(t).totalCents);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        artist: row.artist,
        category: row.category,
        startsAt: row.starts_at,
        doorsAt: row.doors_at,
        venueId: row.venue_id,
        venueName: row.venue_name,
        venueCity: row.venue_city,
        venueCategory: row.venue_category,
        stageRevision: row.stage_revision,
        totalSeats: row.total_seats,
        availableSeats: row.available_seats ?? 0,
        minAllInCents: allIns.length ? Math.min(...allIns) : 0,
        maxAllInCents: allIns.length ? Math.max(...allIns) : 0,
        description: row.description,
      };
    });
  }

  getEventDetail(eventId: string): EventDetail | null {
    const row = this.db
      .prepare(
        `
      SELECT
        e.id, e.slug, e.venue_id, e.title, e.artist, e.category, e.description,
        e.starts_at, e.doors_at, e.stage_revision,
        v.name AS venue_name, v.city AS venue_city, v.category AS venue_category,
        v.blueprint_json,
        COUNT(s.seat_id) AS total_seats,
        SUM(CASE WHEN s.status = 'available' THEN 1 ELSE 0 END) AS available_seats
      FROM events e
      JOIN venues v ON v.id = e.venue_id
      LEFT JOIN event_seats s ON s.event_id = e.id
      WHERE e.id = ?
      GROUP BY e.id
    `
      )
      .get(eventId) as EventRow | undefined;

    if (!row) return null;

    const tiers = (
      this.db
        .prepare(
          'SELECT tier_code, label, color_hex, base_price_cents, facility_fee_cents, service_fee_cents, tax_rate_bps FROM event_tiers WHERE event_id = ? ORDER BY base_price_cents DESC'
        )
        .all(eventId) as TierRow[]
    ).map(mapTier);

    const allIns = tiers.map((t) => calculateSeatFeeBreakdown(t).totalCents);

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      artist: row.artist,
      category: row.category,
      startsAt: row.starts_at,
      doorsAt: row.doors_at,
      venueId: row.venue_id,
      venueName: row.venue_name,
      venueCity: row.venue_city,
      venueCategory: row.venue_category,
      stageRevision: row.stage_revision,
      totalSeats: row.total_seats,
      availableSeats: row.available_seats ?? 0,
      minAllInCents: allIns.length ? Math.min(...allIns) : 0,
      maxAllInCents: allIns.length ? Math.max(...allIns) : 0,
      description: row.description,
      blueprint: JSON.parse(row.blueprint_json) as VenueBlueprint,
      tiers,
    };
  }

  getEventSeats(eventId: string, sectionId?: string): SeatWithStatus[] {
    const rows = sectionId
      ? (this.db
          .prepare(
            `SELECT seat_id, section_id, section_name, level, tier_code, row_label, row_index, seat_number,
                    x, y, z, is_accessible, ceiling_height_m, status
             FROM event_seats
             WHERE event_id = ? AND section_id = ?
             ORDER BY row_index ASC, seat_number ASC`
          )
          .all(eventId, sectionId) as SeatRow[])
      : (this.db
          .prepare(
            `SELECT seat_id, section_id, section_name, level, tier_code, row_label, row_index, seat_number,
                    x, y, z, is_accessible, ceiling_height_m, status
             FROM event_seats
             WHERE event_id = ?
             ORDER BY section_id ASC, row_index ASC, seat_number ASC`
          )
          .all(eventId) as SeatRow[]);

    return rows.map(mapSeat);
  }

  getSeatSightline(eventId: string, seatId: string): SightlineConePreview | null {
    const detail = this.getEventDetail(eventId);
    if (!detail) return null;

    const seatRow = this.db
      .prepare(
        `SELECT seat_id, x, y, z, ceiling_height_m
         FROM event_seats
         WHERE event_id = ? AND seat_id = ?`
      )
      .get(eventId, seatId) as
      | { seat_id: string; x: number; y: number; z: number; ceiling_height_m: number | null }
      | undefined;

    if (!seatRow) return null;

    return computeSightlineCone(detail.blueprint, {
      seatId: seatRow.seat_id,
      x: seatRow.x,
      y: seatRow.y,
      z: seatRow.z,
      ceilingHeightM: seatRow.ceiling_height_m,
    });
  }

  listVenues(): Array<{
    id: string;
    slug: string;
    name: string;
    city: string;
    category: string;
    description: string;
    revision: number;
    totalSeats: number;
    blueprint: VenueBlueprint;
  }> {
    const rows = this.db
      .prepare(
        'SELECT id, slug, name, city, category, description, revision, total_seats, blueprint_json FROM venues ORDER BY total_seats DESC'
      )
      .all() as Array<{
      id: string;
      slug: string;
      name: string;
      city: string;
      category: string;
      description: string;
      revision: number;
      total_seats: number;
      blueprint_json: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      city: r.city,
      category: r.category,
      description: r.description,
      revision: r.revision,
      totalSeats: r.total_seats,
      blueprint: JSON.parse(r.blueprint_json) as VenueBlueprint,
    }));
  }
}
