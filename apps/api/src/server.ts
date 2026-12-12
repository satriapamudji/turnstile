import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4001);
const host = process.env.HOST ?? '127.0.0.1';
const dbPath = process.env.TURNSTILE_DB_PATH ?? path.resolve(__dirname, '../data/turnstile.db');

const { app } = await buildApp({ dbPath, logger: true });

try {
  await app.listen({ port, host });
  console.log(`Turnstile API listening on http://${host}:${port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
