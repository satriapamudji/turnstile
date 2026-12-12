import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

describe('Turnstile API integration', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    const built = await buildApp({ dbPath: ':memory:', logger: false });
    app = built.app;
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns seeded events and venues on startup', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/events' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.events.length).toBe(4);
    expect(body.events[0].totalSeats).toBeGreaterThan(800);
    expect(body.events[0].minAllInCents).toBeGreaterThan(0);
  });

  it('computes sightline cone previews for specific seats', async () => {
    const seatsRes = await app.inject({
      method: 'GET',
      url: '/api/events/evt-neon-horizon/seats?sectionId=FL-C2',
    });
    expect(seatsRes.statusCode).toBe(200);
    const firstSeat = seatsRes.json().seats[8];

    const sightRes = await app.inject({
      method: 'GET',
      url: `/api/events/evt-neon-horizon/sightline/${firstSeat.seatId}`,
    });
    expect(sightRes.statusCode).toBe(200);
    const sightline = sightRes.json();
    expect(sightline.rating).toBe('potential-obstruction');
    expect(sightline.obstructionHits.length).toBeGreaterThan(0);
  });

  it('books available seats atomically and prevents double booking', async () => {
    const seatsRes = await app.inject({
      method: 'GET',
      url: '/api/events/evt-glass-harbor/seats?sectionId=DRESS-C',
    });
    const available = seatsRes.json().seats.filter((s: { status: string }) => s.status === 'available');
    expect(available.length).toBeGreaterThan(2);

    const targetIds = [available[0].seatId, available[1].seatId];

    const orderRes = await app.inject({
      method: 'POST',
      url: '/api/orders',
      payload: {
        eventId: 'evt-glass-harbor',
        seatIds: targetIds,
        buyerName: 'Alex Rivera',
        buyerEmail: 'alex@example.test',
      },
    });
    expect(orderRes.statusCode).toBe(201);
    const order = orderRes.json();
    expect(order.tickets).toHaveLength(2);
    expect(order.grandTotalCents).toBe(
      order.subtotalBaseCents +
        order.totalFacilityCents +
        order.totalServiceCents +
        order.totalTaxCents
    );

    // Attempt to double-book the exact same seat
    const conflictRes = await app.inject({
      method: 'POST',
      url: '/api/orders',
      payload: {
        eventId: 'evt-glass-harbor',
        seatIds: [targetIds[0]],
        buyerName: 'Jordan Lee',
        buyerEmail: 'jordan@example.test',
      },
    });
    expect(conflictRes.statusCode).toBe(409);
  });

  it('stores and retrieves community seat notes', async () => {
    const postRes = await app.inject({
      method: 'POST',
      url: '/api/venues/venue-lyric-hall/notes',
      payload: {
        sectionId: 'DRESS-C',
        rowLabel: 'B',
        authorName: 'Samira',
        rating: 5,
        tags: ['clear-view', 'great-acoustics'],
        comment: 'Super crisp vocals and unobstructed view of the entire stage floor.',
      },
    });
    expect(postRes.statusCode).toBe(201);

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/venues/venue-lyric-hall/notes?sectionId=DRESS-C',
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().notes.some((n: { authorName: string }) => n.authorName === 'Samira')).toBe(
      true
    );
  });
});
