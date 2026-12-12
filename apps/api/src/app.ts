import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { CreateOrderRequestSchema, CreateSeatNoteSchema } from '@turnstile/core';
import { openDatabase, type TurnstileDb } from './db/database.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { EventService } from './services/eventService.js';
import { NoteService } from './services/noteService.js';
import { ConflictError, NotFoundError, OrderService } from './services/orderService.js';

export interface BuildAppOptions {
  dbPath: string;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions): Promise<{
  app: FastifyInstance;
  db: TurnstileDb;
}> {
  const db = openDatabase(options.dbPath);
  seedDatabaseIfEmpty(db);

  const eventService = new EventService(db);
  const orderService = new OrderService(db);
  const noteService = new NoteService(db);

  const app = Fastify({ logger: options.logger ?? false });
  await app.register(cors, { origin: true });

  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'turnstile-api',
    version: '0.5.0',
  }));

  app.get('/api/events', async () => ({
    events: eventService.listEvents(),
  }));

  app.get<{ Params: { eventId: string } }>('/api/events/:eventId', async (req, reply) => {
    const detail = eventService.getEventDetail(req.params.eventId);
    if (!detail) {
      return reply.status(404).send({ error: 'Event not found' });
    }
    return detail;
  });

  app.get<{ Params: { eventId: string }; Querystring: { sectionId?: string } }>(
    '/api/events/:eventId/seats',
    async (req, reply) => {
      const detail = eventService.getEventDetail(req.params.eventId);
      if (!detail) {
        return reply.status(404).send({ error: 'Event not found' });
      }
      const seats = eventService.getEventSeats(req.params.eventId, req.query.sectionId);
      return { eventId: req.params.eventId, count: seats.length, seats };
    }
  );

  app.get<{ Params: { eventId: string; seatId: string } }>(
    '/api/events/:eventId/sightline/:seatId',
    async (req, reply) => {
      const preview = eventService.getSeatSightline(req.params.eventId, req.params.seatId);
      if (!preview) {
        return reply.status(404).send({ error: 'Seat or event not found' });
      }
      return preview;
    }
  );

  app.get('/api/venues', async () => ({
    venues: eventService.listVenues(),
  }));

  app.get<{ Params: { venueId: string }; Querystring: { sectionId?: string } }>(
    '/api/venues/:venueId/notes',
    async (req) => ({
      notes: noteService.listNotes(req.params.venueId, req.query.sectionId),
    })
  );

  app.post<{ Params: { venueId: string } }>('/api/venues/:venueId/notes', async (req, reply) => {
    const parsed = CreateSeatNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid note payload', details: parsed.error.flatten() });
    }
    const note = noteService.createNote(req.params.venueId, parsed.data);
    return reply.status(201).send(note);
  });

  app.get('/api/orders', async () => ({
    orders: orderService.listOrders(),
  }));

  app.post('/api/orders', async (req, reply) => {
    const parsed = CreateOrderRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'Invalid order payload', details: parsed.error.flatten() });
    }
    try {
      const order = orderService.createOrder(parsed.data);
      return reply.status(201).send(order);
    } catch (err) {
      if (err instanceof ConflictError || err instanceof NotFoundError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.addHook('onClose', async () => {
    db.close();
  });

  return { app, db };
}
