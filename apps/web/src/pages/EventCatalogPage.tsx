import React, { useMemo, useState } from 'react';
import { formatCents, type EventSummary } from '@turnstile/core';

interface EventCatalogPageProps {
  events: EventSummary[];
  loading: boolean;
  onSelectEvent: (eventId: string) => void;
}

export const EventCatalogPage: React.FC<EventCatalogPageProps> = ({
  events,
  loading,
  onSelectEvent,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    return events.filter((e) => {
      const matchesCat = categoryFilter === 'all' || e.venueCategory === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesText =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.artist.toLowerCase().includes(q) ||
        e.venueName.toLowerCase().includes(q) ||
        e.venueCity.toLowerCase().includes(q);
      return matchesCat && matchesText;
    });
  }, [events, search, categoryFilter]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 p-6">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            Zero Hidden Fees · Computed Parametric Sightlines · Offline PWA Wallet
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            See Your Exact Sightline Before You Buy.
          </h1>
          <p className="text-sm text-slate-300">
            Every Turnstile event is backed by a real-world metric venue blueprint with versioned
            stage geometry, transparent obstruction disclosures, and all-in pricing from click one.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, artists, venues, or cities..."
            className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            {(['all', 'arena', 'amphitheater', 'theater'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  categoryFilter === cat
                    ? 'bg-sky-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {cat === 'all' ? 'All Venues' : cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
          Loading seeded events &amp; parametric venues...
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((evt) => {
            const availPct = evt.totalSeats
              ? Math.round((evt.availableSeats / evt.totalSeats) * 100)
              : 0;
            const dateStr = new Date(evt.startsAt).toLocaleString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });

            return (
              <article
                key={evt.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-sky-500/50"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-300">
                      {evt.category} · {evt.venueCategory}
                    </span>
                    <span className="text-xs text-slate-400">Stage Rev v{evt.stageRevision}</span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-white">{evt.title}</h2>
                    <p className="text-sm font-medium text-sky-400">{evt.artist}</p>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-400">{evt.description}</p>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950/70 p-3 text-xs">
                    <div>
                      <div className="text-slate-500">Venue</div>
                      <div className="font-semibold text-slate-200">{evt.venueName}</div>
                      <div className="text-slate-400">{evt.venueCity}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Showtime</div>
                      <div className="font-semibold text-slate-200">{dateStr}</div>
                      <div className="text-emerald-400">
                        {evt.availableSeats.toLocaleString()} / {evt.totalSeats.toLocaleString()}{' '}
                        open ({availPct}%)
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                  <div>
                    <div className="text-[11px] text-slate-500">All-in range (fees included)</div>
                    <div className="text-sm font-bold text-white">
                      {formatCents(evt.minAllInCents)} – {formatCents(evt.maxAllInCents)}
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectEvent(evt.id)}
                    className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                  >
                    Inspect Seat Map →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
