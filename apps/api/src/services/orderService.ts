import crypto from 'node:crypto';
import {
  calculateSeatFeeBreakdown,
  computeSightlineCone,
  sumFeeBreakdowns,
  type CreateOrderRequest,
  type OrderRecord,
  type OrderTicket,
  type PriceTier,
  type VenueBlueprint,
} from '@turnstile/core';
import type { TurnstileDb } from '../db/database.js';

export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class OrderService {
  constructor(private readonly db: TurnstileDb) {}

  createOrder(input: CreateOrderRequest): OrderRecord {
    const uniqueSeatIds = Array.from(new Set(input.seatIds));

    const execute = this.db.transaction((): OrderRecord => {
      const eventRow = this.db
        .prepare(
          `SELECT e.id, e.title, e.starts_at, v.name AS venue_name, v.blueprint_json
           FROM events e
           JOIN venues v ON v.id = e.venue_id
           WHERE e.id = ?`
        )
        .get(input.eventId) as
        | {
            id: string;
            title: string;
            starts_at: string;
            venue_name: string;
            blueprint_json: string;
          }
        | undefined;

      if (!eventRow) {
        throw new NotFoundError(`Event not found: ${input.eventId}`);
      }

      const blueprint = JSON.parse(eventRow.blueprint_json) as VenueBlueprint;

      const tiersRows = this.db
        .prepare(
          `SELECT tier_code, label, color_hex, base_price_cents, facility_fee_cents, service_fee_cents, tax_rate_bps
           FROM event_tiers WHERE event_id = ?`
        )
        .all(input.eventId) as Array<{
        tier_code: string;
        label: string;
        color_hex: string;
        base_price_cents: number;
        facility_fee_cents: number;
        service_fee_cents: number;
        tax_rate_bps: number;
      }>;

      const tierMap = new Map<string, PriceTier>();
      for (const t of tiersRows) {
        tierMap.set(t.tier_code, {
          tierCode: t.tier_code,
          label: t.label,
          colorHex: t.color_hex,
          basePriceCents: t.base_price_cents,
          facilityFeeCents: t.facility_fee_cents,
          serviceFeeCents: t.service_fee_cents,
          taxRateBps: t.tax_rate_bps,
        });
      }

      const placeholders = uniqueSeatIds.map(() => '?').join(', ');
      const seatRows = this.db
        .prepare(
          `SELECT seat_id, section_name, row_label, seat_number, tier_code, x, y, z, ceiling_height_m, status
           FROM event_seats
           WHERE event_id = ? AND seat_id IN (${placeholders})`
        )
        .all(input.eventId, ...uniqueSeatIds) as Array<{
        seat_id: string;
        section_name: string;
        row_label: string;
        seat_number: number;
        tier_code: string;
        x: number;
        y: number;
        z: number;
        ceiling_height_m: number | null;
        status: string;
      }>;

      if (seatRows.length !== uniqueSeatIds.length) {
        throw new NotFoundError('One or more requested seats do not exist for this event.');
      }

      const unavailable = seatRows.filter((s) => s.status !== 'available');
      if (unavailable.length > 0) {
        throw new ConflictError(
          `Seats no longer available: ${unavailable.map((s) => s.seat_id).join(', ')}`
        );
      }

      const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const createdAt = new Date().toISOString();

      const updateSeatStmt = this.db.prepare(
        `UPDATE event_seats SET status = 'sold' WHERE event_id = ? AND seat_id = ? AND status = 'available'`
      );

      const ticketBreakdowns = [];
      const preparedTickets: OrderTicket[] = [];

      for (const seat of seatRows) {
        const updateRes = updateSeatStmt.run(input.eventId, seat.seat_id);
        if (updateRes.changes !== 1) {
          throw new ConflictError(`Concurrent reservation conflict on seat ${seat.seat_id}`);
        }

        const tier = tierMap.get(seat.tier_code);
        if (!tier) {
          throw new Error(`Missing price tier ${seat.tier_code} for event ${input.eventId}`);
        }

        const breakdown = calculateSeatFeeBreakdown(tier);
        ticketBreakdowns.push(breakdown);

        const sightline = computeSightlineCone(blueprint, {
          seatId: seat.seat_id,
          x: seat.x,
          y: seat.y,
          z: seat.z,
          ceilingHeightM: seat.ceiling_height_m,
        });

        const ticketId = `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const passCode = `TS1|${input.eventId}|${seat.seat_id}|${crypto
          .createHash('sha256')
          .update(`${orderId}:${ticketId}:${seat.seat_id}`)
          .digest('hex')
          .slice(0, 12)
          .toUpperCase()}`;

        preparedTickets.push({
          ticketId,
          orderId,
          eventId: input.eventId,
          seatId: seat.seat_id,
          sectionName: seat.section_name,
          rowLabel: seat.row_label,
          seatNumber: seat.seat_number,
          tierLabel: tier.label,
          allInCents: breakdown.totalCents,
          basePriceCents: breakdown.basePriceCents,
          facilityFeeCents: breakdown.facilityFeeCents,
          serviceFeeCents: breakdown.serviceFeeCents,
          taxCents: breakdown.taxCents,
          sightlineRating: sightline.rating,
          passCode,
        });
      }

      const totals = sumFeeBreakdowns(ticketBreakdowns);

      this.db
        .prepare(
          `INSERT INTO orders (
             order_id, event_id, buyer_name, buyer_email,
             subtotal_base_cents, total_facility_cents, total_service_cents, total_tax_cents, grand_total_cents, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          orderId,
          input.eventId,
          input.buyerName,
          input.buyerEmail,
          totals.basePriceCents,
          totals.facilityFeeCents,
          totals.serviceFeeCents,
          totals.taxCents,
          totals.totalCents,
          createdAt
        );

      const insertTicketStmt = this.db.prepare(
        `INSERT INTO order_tickets (
           ticket_id, order_id, event_id, seat_id, section_name, row_label, seat_number,
           tier_label, base_price_cents, facility_fee_cents, service_fee_cents, tax_cents,
           all_in_cents, sightline_rating, pass_code
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const t of preparedTickets) {
        insertTicketStmt.run(
          t.ticketId,
          t.orderId,
          t.eventId,
          t.seatId,
          t.sectionName,
          t.rowLabel,
          t.seatNumber,
          t.tierLabel,
          t.basePriceCents,
          t.facilityFeeCents,
          t.serviceFeeCents,
          t.taxCents,
          t.allInCents,
          t.sightlineRating,
          t.passCode
        );
      }

      return {
        orderId,
        eventId: input.eventId,
        eventTitle: eventRow.title,
        venueName: eventRow.venue_name,
        startsAt: eventRow.starts_at,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail,
        createdAt,
        subtotalBaseCents: totals.basePriceCents,
        totalFacilityCents: totals.facilityFeeCents,
        totalServiceCents: totals.serviceFeeCents,
        totalTaxCents: totals.taxCents,
        grandTotalCents: totals.totalCents,
        tickets: preparedTickets,
      };
    });

    return execute();
  }

  listOrders(): OrderRecord[] {
    const orderRows = this.db
      .prepare(
        `SELECT o.order_id, o.event_id, o.buyer_name, o.buyer_email,
                o.subtotal_base_cents, o.total_facility_cents, o.total_service_cents,
                o.total_tax_cents, o.grand_total_cents, o.created_at,
                e.title AS event_title, e.starts_at, v.name AS venue_name
         FROM orders o
         JOIN events e ON e.id = o.event_id
         JOIN venues v ON v.id = e.venue_id
         ORDER BY o.created_at DESC`
      )
      .all() as Array<{
      order_id: string;
      event_id: string;
      buyer_name: string;
      buyer_email: string;
      subtotal_base_cents: number;
      total_facility_cents: number;
      total_service_cents: number;
      total_tax_cents: number;
      grand_total_cents: number;
      created_at: string;
      event_title: string;
      starts_at: string;
      venue_name: string;
    }>;

    const ticketStmt = this.db.prepare(
      `SELECT ticket_id, order_id, event_id, seat_id, section_name, row_label, seat_number,
              tier_label, base_price_cents, facility_fee_cents, service_fee_cents, tax_cents,
              all_in_cents, sightline_rating, pass_code
       FROM order_tickets WHERE order_id = ?`
    );

    return orderRows.map((o) => {
      const tickets = (
        ticketStmt.all(o.order_id) as Array<{
          ticket_id: string;
          order_id: string;
          event_id: string;
          seat_id: string;
          section_name: string;
          row_label: string;
          seat_number: number;
          tier_label: string;
          base_price_cents: number;
          facility_fee_cents: number;
          service_fee_cents: number;
          tax_cents: number;
          all_in_cents: number;
          sightline_rating: 'clear' | 'side-angle' | 'potential-obstruction';
          pass_code: string;
        }>
      ).map((t) => ({
        ticketId: t.ticket_id,
        orderId: t.order_id,
        eventId: t.event_id,
        seatId: t.seat_id,
        sectionName: t.section_name,
        rowLabel: t.row_label,
        seatNumber: t.seat_number,
        tierLabel: t.tier_label,
        basePriceCents: t.base_price_cents,
        facilityFeeCents: t.facility_fee_cents,
        serviceFeeCents: t.service_fee_cents,
        taxCents: t.tax_cents,
        allInCents: t.all_in_cents,
        sightlineRating: t.sightline_rating,
        passCode: t.pass_code,
      }));

      return {
        orderId: o.order_id,
        eventId: o.event_id,
        eventTitle: o.event_title,
        venueName: o.venue_name,
        startsAt: o.starts_at,
        buyerName: o.buyer_name,
        buyerEmail: o.buyer_email,
        createdAt: o.created_at,
        subtotalBaseCents: o.subtotal_base_cents,
        totalFacilityCents: o.total_facility_cents,
        totalServiceCents: o.total_service_cents,
        totalTaxCents: o.total_tax_cents,
        grandTotalCents: o.grand_total_cents,
        tickets,
      };
    });
  }
}
