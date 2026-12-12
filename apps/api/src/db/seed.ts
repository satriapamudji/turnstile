import {
  BUILTIN_VENUE_BLUEPRINTS,
  LYRIC_HALL_BLUEPRINT,
  MERIDIAN_ARENA_BLUEPRINT,
  REDWOOD_BOWL_BLUEPRINT,
  generateVenueSeats,
  type PriceTier,
} from '@turnstile/core';
import type { TurnstileDb } from './database.js';

/** Deterministic xorshift32 PRNG so seeded occupancy is repeatable across runs. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

interface SeedEventSpec {
  id: string;
  slug: string;
  venueId: string;
  title: string;
  artist: string;
  category: string;
  description: string;
  startsAt: string;
  doorsAt: string;
  sellThroughRate: number;
  tiers: PriceTier[];
}

const SEED_EVENTS: SeedEventSpec[] = [
  {
    id: 'evt-neon-horizon',
    slug: 'neon-horizon-world-tour',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    title: 'Neon Horizon World Tour',
    artist: 'Kairo & The Static',
    category: 'Concert',
    description:
      'Full arena production featuring a 14m thrust catwalk, twin delay towers, and transparent all-in face value seating.',
    startsAt: '2027-02-14T20:00:00-06:00',
    doorsAt: '2027-02-14T18:30:00-06:00',
    sellThroughRate: 0.58,
    tiers: [
      {
        tierCode: 'FLOOR',
        label: 'Floor Seated',
        colorHex: '#0ea5e9',
        basePriceCents: 16500,
        facilityFeeCents: 600,
        serviceFeeCents: 1200,
        taxRateBps: 850,
      },
      {
        tierCode: 'LOWER_PREM',
        label: 'Lower Center',
        colorHex: '#8b5cf6',
        basePriceCents: 14500,
        facilityFeeCents: 600,
        serviceFeeCents: 1100,
        taxRateBps: 850,
      },
      {
        tierCode: 'LOWER',
        label: 'Lower Bowl',
        colorHex: '#10b981',
        basePriceCents: 11500,
        facilityFeeCents: 500,
        serviceFeeCents: 950,
        taxRateBps: 850,
      },
      {
        tierCode: 'SIDE',
        label: 'Lower Side-Angle',
        colorHex: '#f59e0b',
        basePriceCents: 8200,
        facilityFeeCents: 500,
        serviceFeeCents: 750,
        taxRateBps: 850,
      },
      {
        tierCode: 'UPPER',
        label: 'Upper Deck',
        colorHex: '#64748b',
        basePriceCents: 5900,
        facilityFeeCents: 400,
        serviceFeeCents: 600,
        taxRateBps: 850,
      },
    ],
  },
  {
    id: 'evt-midnight-synth',
    slug: 'midnight-synth-orchestra',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    title: 'Midnight Synth Philharmonic',
    artist: 'Vespera Collective',
    category: 'Electronic / Orchestral',
    description:
      '40-piece string ensemble paired with analog modular synthesizers in an acoustic-tuned arena layout.',
    startsAt: '2027-03-06T19:30:00-06:00',
    doorsAt: '2027-03-06T18:00:00-06:00',
    sellThroughRate: 0.36,
    tiers: [
      {
        tierCode: 'FLOOR',
        label: 'Floor Seated',
        colorHex: '#0ea5e9',
        basePriceCents: 13500,
        facilityFeeCents: 500,
        serviceFeeCents: 1000,
        taxRateBps: 850,
      },
      {
        tierCode: 'LOWER_PREM',
        label: 'Lower Center',
        colorHex: '#8b5cf6',
        basePriceCents: 12000,
        facilityFeeCents: 500,
        serviceFeeCents: 950,
        taxRateBps: 850,
      },
      {
        tierCode: 'LOWER',
        label: 'Lower Bowl',
        colorHex: '#10b981',
        basePriceCents: 9200,
        facilityFeeCents: 500,
        serviceFeeCents: 800,
        taxRateBps: 850,
      },
      {
        tierCode: 'SIDE',
        label: 'Lower Side-Angle',
        colorHex: '#f59e0b',
        basePriceCents: 6800,
        facilityFeeCents: 400,
        serviceFeeCents: 650,
        taxRateBps: 850,
      },
      {
        tierCode: 'UPPER',
        label: 'Upper Deck',
        colorHex: '#64748b',
        basePriceCents: 4800,
        facilityFeeCents: 400,
        serviceFeeCents: 500,
        taxRateBps: 850,
      },
    ],
  },
  {
    id: 'evt-solstice-sessions',
    slug: 'solstice-indie-sessions',
    venueId: REDWOOD_BOWL_BLUEPRINT.id,
    title: 'Solstice Indie Sessions',
    artist: 'Pine & Harbor + Guests',
    category: 'Festival Night',
    description:
      'Open-air sunset concert under the pines at Redwood Bowl. Check Terrace sightline cones around the Mix Pavilion canopy.',
    startsAt: '2027-05-22T18:00:00-07:00',
    doorsAt: '2027-05-22T16:30:00-07:00',
    sellThroughRate: 0.44,
    tiers: [
      {
        tierCode: 'ORCH_PREM',
        label: 'Orchestra Center',
        colorHex: '#8b5cf6',
        basePriceCents: 11800,
        facilityFeeCents: 450,
        serviceFeeCents: 850,
        taxRateBps: 0, // Oregon has 0% sales tax
      },
      {
        tierCode: 'ORCH',
        label: 'Orchestra Wings',
        colorHex: '#0ea5e9',
        basePriceCents: 8900,
        facilityFeeCents: 450,
        serviceFeeCents: 750,
        taxRateBps: 0,
      },
      {
        tierCode: 'TERRACE',
        label: 'Hillside Terrace',
        colorHex: '#10b981',
        basePriceCents: 5400,
        facilityFeeCents: 350,
        serviceFeeCents: 550,
        taxRateBps: 0,
      },
    ],
  },
  {
    id: 'evt-glass-harbor',
    slug: 'glass-harbor-broadway-preview',
    venueId: LYRIC_HALL_BLUEPRINT.id,
    title: 'Glass Harbor — New Musical',
    artist: 'Lyric Repertory Company',
    category: 'Theater',
    description:
      'Pre-Broadway run in historic Lyric Hall. Inspect Orchestra back rows for Dress Circle overhang clearance and side pillars.',
    startsAt: '2027-04-10T19:30:00-04:00',
    doorsAt: '2027-04-10T18:45:00-04:00',
    sellThroughRate: 0.52,
    tiers: [
      {
        tierCode: 'ORCH_PREM',
        label: 'Orchestra Center',
        colorHex: '#8b5cf6',
        basePriceCents: 13200,
        facilityFeeCents: 500,
        serviceFeeCents: 900,
        taxRateBps: 625,
      },
      {
        tierCode: 'ORCH',
        label: 'Orchestra Side',
        colorHex: '#0ea5e9',
        basePriceCents: 9800,
        facilityFeeCents: 500,
        serviceFeeCents: 750,
        taxRateBps: 625,
      },
      {
        tierCode: 'MEZZ',
        label: 'Dress Circle',
        colorHex: '#10b981',
        basePriceCents: 10800,
        facilityFeeCents: 500,
        serviceFeeCents: 800,
        taxRateBps: 625,
      },
      {
        tierCode: 'BALC',
        label: 'Upper Balcony',
        colorHex: '#64748b',
        basePriceCents: 5600,
        facilityFeeCents: 350,
        serviceFeeCents: 550,
        taxRateBps: 625,
      },
    ],
  },
];

const SEED_NOTES = [
  {
    id: 'note-1',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    sectionId: 'FL-C2',
    rowLabel: '1',
    authorName: 'Maya R.',
    rating: 2,
    tags: ['foh-obstruction', 'flat-floor'],
    comment:
      'FOH console tent sits right in front of rows 1–3 here. Fine if you stand, but shorter fans lose sight of the lower stage deck.',
  },
  {
    id: 'note-2',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    sectionId: '103',
    rowLabel: 'E',
    authorName: 'Devon K.',
    rating: 5,
    tags: ['sweet-spot', 'great-sound'],
    comment:
      'Dead-center elevated sightline right above FOH—easily the best acoustics and full light-show framing in the arena.',
  },
  {
    id: 'note-3',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    sectionId: '101',
    rowLabel: 'C',
    authorName: 'Sonia T.',
    rating: 3,
    tags: ['side-angle', 'close-to-stage'],
    comment:
      'Super close to the artist when they walk out, but steep side angle hides the back LED wall.',
  },
  {
    id: 'note-4',
    venueId: MERIDIAN_ARENA_BLUEPRINT.id,
    sectionId: '102',
    rowLabel: 'J',
    authorName: 'Carlos M.',
    rating: 4,
    tags: ['delay-tower-edge'],
    comment:
      'Great overall view; seats 1–4 slightly catch the stage-left delay speaker stack at the far edge of stage.',
  },
  {
    id: 'note-5',
    venueId: REDWOOD_BOWL_BLUEPRINT.id,
    sectionId: 'TERR-C',
    rowLabel: 'B',
    authorName: 'Hanna L.',
    rating: 3,
    tags: ['canopy-clip', 'good-audio'],
    comment:
      'Terrace rows A–C look right over the Mix Pavilion canopy roof. Row E and back clear it cleanly.',
  },
  {
    id: 'note-6',
    venueId: REDWOOD_BOWL_BLUEPRINT.id,
    sectionId: 'ORCH-C',
    rowLabel: 'F',
    authorName: 'Toby W.',
    rating: 5,
    tags: ['clear-view', 'legroom'],
    comment:
      'Gentle rake gives an unobstructed acoustic shell view and plenty of knee room.',
  },
  {
    id: 'note-7',
    venueId: LYRIC_HALL_BLUEPRINT.id,
    sectionId: 'ORCH-L',
    rowLabel: 'N',
    authorName: 'Priya S.',
    rating: 2,
    tags: ['pillar', 'overhang'],
    comment:
      'Watch out for the historic cast-iron column on Orchestra Left rows M–P and the low Dress Circle overhang ceiling.',
  },
  {
    id: 'note-8',
    venueId: LYRIC_HALL_BLUEPRINT.id,
    sectionId: 'DRESS-C',
    rowLabel: 'A',
    authorName: 'Liam N.',
    rating: 5,
    tags: ['best-value', 'clear-view'],
    comment:
      'Front row Dress Circle feels closer than mid-Orchestra with zero heads or overhangs in your line of sight.',
  },
];

export function seedDatabaseIfEmpty(db: TurnstileDb): { seeded: boolean; seatCount: number } {
  const existing = db.prepare('SELECT COUNT(*) as count FROM venues').get() as { count: number };
  if (existing.count > 0) {
    const seatRow = db.prepare('SELECT COUNT(*) as count FROM event_seats').get() as { count: number };
    return { seeded: false, seatCount: seatRow.count };
  }

  const rng = createRng(20261212);
  let totalSeatsInserted = 0;

  const insertVenue = db.prepare(`
    INSERT INTO venues (id, slug, name, city, category, description, revision, blueprint_json, total_seats)
    VALUES (@id, @slug, @name, @city, @category, @description, @revision, @blueprintJson, @totalSeats)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO events (id, slug, venue_id, title, artist, category, description, starts_at, doors_at, stage_revision)
    VALUES (@id, @slug, @venueId, @title, @artist, @category, @description, @startsAt, @doorsAt, 1)
  `);

  const insertTier = db.prepare(`
    INSERT INTO event_tiers (event_id, tier_code, label, color_hex, base_price_cents, facility_fee_cents, service_fee_cents, tax_rate_bps)
    VALUES (@eventId, @tierCode, @label, @colorHex, @basePriceCents, @facilityFeeCents, @serviceFeeCents, @taxRateBps)
  `);

  const insertSeat = db.prepare(`
    INSERT INTO event_seats (
      event_id, seat_id, section_id, section_name, level, tier_code,
      row_label, row_index, seat_number, x, y, z, is_accessible, ceiling_height_m, status
    ) VALUES (
      @eventId, @seatId, @sectionId, @sectionName, @level, @tierCode,
      @rowLabel, @rowIndex, @seatNumber, @x, @y, @z, @isAccessible, @ceilingHeightM, @status
    )
  `);

  const insertNote = db.prepare(`
    INSERT INTO seat_notes (id, venue_id, section_id, row_label, author_name, rating, tags_json, comment, created_at)
    VALUES (@id, @venueId, @sectionId, @rowLabel, @authorName, @rating, @tagsJson, @comment, @createdAt)
  `);

  const seatsByVenue = new Map<string, ReturnType<typeof generateVenueSeats>>();

  const runSeed = db.transaction(() => {
    for (const bp of BUILTIN_VENUE_BLUEPRINTS) {
      const generated = generateVenueSeats(bp);
      seatsByVenue.set(bp.id, generated);
      insertVenue.run({
        id: bp.id,
        slug: bp.slug,
        name: bp.name,
        city: bp.city,
        category: bp.category,
        description: bp.description,
        revision: bp.revision,
        blueprintJson: JSON.stringify(bp),
        totalSeats: generated.stats.totalSeats,
      });
    }

    for (const evt of SEED_EVENTS) {
      insertEvent.run({
        id: evt.id,
        slug: evt.slug,
        venueId: evt.venueId,
        title: evt.title,
        artist: evt.artist,
        category: evt.category,
        description: evt.description,
        startsAt: evt.startsAt,
        doorsAt: evt.doorsAt,
      });

      for (const tier of evt.tiers) {
        insertTier.run({ eventId: evt.id, ...tier });
      }

      const venueData = seatsByVenue.get(evt.venueId);
      if (!venueData) continue;

      // Seed realistic clustered availability (pairs/groups sold rather than random noise)
      let clusterSold = false;
      let clusterRemaining = 0;

      for (const seat of venueData.seats) {
        if (clusterRemaining <= 0) {
          clusterSold = rng() < evt.sellThroughRate;
          clusterRemaining = 2 + Math.floor(rng() * 4);
        }
        clusterRemaining -= 1;

        insertSeat.run({
          eventId: evt.id,
          seatId: seat.seatId,
          sectionId: seat.sectionId,
          sectionName: seat.sectionName,
          level: seat.level,
          tierCode: seat.tierCode,
          rowLabel: seat.rowLabel,
          rowIndex: seat.rowIndex,
          seatNumber: seat.seatNumber,
          x: seat.x,
          y: seat.y,
          z: seat.z,
          isAccessible: seat.isAccessible ? 1 : 0,
          ceilingHeightM: seat.ceilingHeightM,
          status: clusterSold ? 'sold' : 'available',
        });
        totalSeatsInserted += 1;
      }
    }

    const baseDate = new Date('2026-11-15T14:00:00Z').getTime();
    SEED_NOTES.forEach((note, idx) => {
      insertNote.run({
        id: note.id,
        venueId: note.venueId,
        sectionId: note.sectionId,
        rowLabel: note.rowLabel,
        authorName: note.authorName,
        rating: note.rating,
        tagsJson: JSON.stringify(note.tags),
        comment: note.comment,
        createdAt: new Date(baseDate + idx * 86_400_000).toISOString(),
      });
    });
  });

  runSeed();
  return { seeded: true, seatCount: totalSeatsInserted };
}
