import { z } from 'zod';

export const CreateOrderRequestSchema = z.object({
  eventId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(8),
  buyerName: z.string().trim().min(2).max(80),
  buyerEmail: z.string().trim().email().max(120),
});

export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;

export const CreateSeatNoteSchema = z.object({
  sectionId: z.string().min(1),
  rowLabel: z.string().trim().max(8).nullable().optional(),
  authorName: z.string().trim().min(2).max(40),
  rating: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().min(1).max(24)).max(5).default([]),
  comment: z.string().trim().min(6).max(400),
});

export type CreateSeatNoteRequest = z.infer<typeof CreateSeatNoteSchema>;
