import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';
import { seedDatabaseIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.TURNSTILE_DB_PATH ?? path.resolve(__dirname, '../../data/turnstile.db');

const db = openDatabase(dbPath);
const result = seedDatabaseIfEmpty(db);
console.log(
  result.seeded
    ? `Seeded Turnstile DB (${dbPath}) with ${result.seatCount} event seats.`
    : `Turnstile DB (${dbPath}) already seeded (${result.seatCount} event seats).`
);
db.close();
