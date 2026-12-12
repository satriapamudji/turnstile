export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  blueprint_json TEXT NOT NULL,
  total_seats INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  venue_id TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  doors_at TEXT NOT NULL,
  stage_revision INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS event_tiers (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tier_code TEXT NOT NULL,
  label TEXT NOT NULL,
  color_hex TEXT NOT NULL,
  base_price_cents INTEGER NOT NULL,
  facility_fee_cents INTEGER NOT NULL,
  service_fee_cents INTEGER NOT NULL,
  tax_rate_bps INTEGER NOT NULL,
  PRIMARY KEY (event_id, tier_code)
);

CREATE TABLE IF NOT EXISTS event_seats (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  seat_id TEXT NOT NULL,
  section_id TEXT NOT NULL,
  section_name TEXT NOT NULL,
  level TEXT NOT NULL,
  tier_code TEXT NOT NULL,
  row_label TEXT NOT NULL,
  row_index INTEGER NOT NULL,
  seat_number INTEGER NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  z REAL NOT NULL,
  is_accessible INTEGER NOT NULL DEFAULT 0,
  ceiling_height_m REAL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'held', 'sold')),
  PRIMARY KEY (event_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_event_seats_event_section ON event_seats(event_id, section_id);
CREATE INDEX IF NOT EXISTS idx_event_seats_event_status ON event_seats(event_id, status);

CREATE TABLE IF NOT EXISTS seat_notes (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  section_id TEXT NOT NULL,
  row_label TEXT,
  author_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  tags_json TEXT NOT NULL DEFAULT '[]',
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_seat_notes_venue_section ON seat_notes(venue_id, section_id);

CREATE TABLE IF NOT EXISTS orders (
  order_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  buyer_name TEXT NOT NULL,
  buyer_email TEXT NOT NULL,
  subtotal_base_cents INTEGER NOT NULL,
  total_facility_cents INTEGER NOT NULL,
  total_service_cents INTEGER NOT NULL,
  total_tax_cents INTEGER NOT NULL,
  grand_total_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_tickets (
  ticket_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES events(id),
  seat_id TEXT NOT NULL,
  section_name TEXT NOT NULL,
  row_label TEXT NOT NULL,
  seat_number INTEGER NOT NULL,
  tier_label TEXT NOT NULL,
  base_price_cents INTEGER NOT NULL,
  facility_fee_cents INTEGER NOT NULL,
  service_fee_cents INTEGER NOT NULL,
  tax_cents INTEGER NOT NULL,
  all_in_cents INTEGER NOT NULL,
  sightline_rating TEXT NOT NULL,
  pass_code TEXT NOT NULL UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_order_tickets_order ON order_tickets(order_id);
`;
