# Turnstile

**Buyer-first transparent ticketing, parametric venue sightlines, and offline-capable PWA ticket wallet.**

Turnstile rethinks primary event ticketing around physical venue geometry and radical buyer transparency:
- **Parametric 3D Venue Blueprints:** Every seat has deterministic real-world coordinates `(x, y, z)`, elevation rake, and relation to versioned stages and obstruction volumes—no brittle static stadium JPGs.
- **Sightline Preview:** Interactive **SVG Vector Wireframe + Sightline Cone** (top-down cone + side elevation rake) alongside community seat notes and explicit obstruction disclosures.
- **Transparent All-In Pricing:** Integer-cent itemized fee engine (base price + facility fee + capped service fee + tax) with zero checkout surprises.
- **PWA Ticket Wallet:** Installable Progressive Web App with cached passes and deterministic SVG pass codes for offline access at venue gates.

## Quickstart

```bash
npm install
npm run build
npm test
npm run dev
```

- **Web App (PWA):** `http://localhost:5173`
- **API Server:** `http://localhost:4001`

On first boot, the API automatically creates and seeds `apps/api/data/turnstile.db` (SQLite via `better-sqlite3`, WAL mode) with 3 fictional parametric venues (*Meridian Arena*, *Redwood Bowl*, *Lyric Hall*), 5 events, realistic pre-sold inventory, and community sightline notes.

## Workspace Layout

- `packages/core` (`@turnstile/core`) — Shared TypeScript domain types, parametric seat generator, SVG sightline cone math, transparent pricing calculator, Zod validation schemas, and fictional venue blueprints.
- `apps/api` (`@turnstile/api`) — Fastify REST API + `better-sqlite3` storage, transactional seat checkout, seeded catalog, and integration tests.
- `apps/web` (`@turnstile/web`) — React + Vite + Tailwind PWA featuring the interactive zoomable 2D venue map, SVG sightline cone inspector, transparent checkout, offline ticket wallet, and venue blueprints viewer.

## License

MIT — see [LICENSE](./LICENSE).
