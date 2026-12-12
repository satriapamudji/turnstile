import crypto from 'node:crypto';
import type { CreateSeatNoteRequest, SeatCommunityNote } from '@turnstile/core';
import type { TurnstileDb } from '../db/database.js';

export class NoteService {
  constructor(private readonly db: TurnstileDb) {}

  listNotes(venueId: string, sectionId?: string): SeatCommunityNote[] {
    const rows = sectionId
      ? (this.db
          .prepare(
            `SELECT id, venue_id, section_id, row_label, author_name, rating, tags_json, comment, created_at
             FROM seat_notes
             WHERE venue_id = ? AND section_id = ?
             ORDER BY created_at DESC`
          )
          .all(venueId, sectionId) as Array<{
          id: string;
          venue_id: string;
          section_id: string;
          row_label: string | null;
          author_name: string;
          rating: number;
          tags_json: string;
          comment: string;
          created_at: string;
        }>)
      : (this.db
          .prepare(
            `SELECT id, venue_id, section_id, row_label, author_name, rating, tags_json, comment, created_at
             FROM seat_notes
             WHERE venue_id = ?
             ORDER BY created_at DESC`
          )
          .all(venueId) as Array<{
          id: string;
          venue_id: string;
          section_id: string;
          row_label: string | null;
          author_name: string;
          rating: number;
          tags_json: string;
          comment: string;
          created_at: string;
        }>);

    return rows.map((r) => ({
      id: r.id,
      venueId: r.venue_id,
      sectionId: r.section_id,
      rowLabel: r.row_label,
      authorName: r.author_name,
      rating: r.rating,
      tags: JSON.parse(r.tags_json) as string[],
      comment: r.comment,
      createdAt: r.created_at,
    }));
  }

  createNote(venueId: string, input: CreateSeatNoteRequest): SeatCommunityNote {
    const id = `note-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();
    const rowLabel = input.rowLabel ?? null;

    this.db
      .prepare(
        `INSERT INTO seat_notes (id, venue_id, section_id, row_label, author_name, rating, tags_json, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        venueId,
        input.sectionId,
        rowLabel,
        input.authorName,
        input.rating,
        JSON.stringify(input.tags),
        input.comment,
        createdAt
      );

    return {
      id,
      venueId,
      sectionId: input.sectionId,
      rowLabel,
      authorName: input.authorName,
      rating: input.rating,
      tags: input.tags,
      comment: input.comment,
      createdAt,
    };
  }
}
