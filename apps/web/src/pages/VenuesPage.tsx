import React, { useEffect, useState } from 'react';
import type { VenueBlueprint } from '@turnstile/core';
import { api } from '../api/client.js';

export const VenuesPage: React.FC = () => {
  const [venues, setVenues] = useState<
    Array<{
      id: string;
      name: string;
      city: string;
      category: string;
      description: string;
      revision: number;
      totalSeats: number;
      blueprint: VenueBlueprint;
    }>
  >([]);

  useEffect(() => {
    api.listVenues().then(setVenues).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h1 className="text-xl font-bold text-white">Parametric Venue Blueprints</h1>
        <p className="mt-1 text-xs text-slate-400">
          Every venue in Turnstile is generated from real-world 3D metric geometry—enabling computed
          sightlines and explicit obstruction disclosures.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {venues.map((v) => (
          <article
            key={v.id}
            className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-sky-300">
                {v.category}
              </span>
              <span className="text-xs text-slate-400">Rev v{v.revision}</span>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{v.name}</h2>
              <p className="text-xs text-slate-400">{v.city}</p>
            </div>
            <p className="text-xs text-slate-300">{v.description}</p>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950 p-2.5 text-center text-xs">
              <div>
                <div className="text-slate-500">Seats</div>
                <div className="font-bold text-white">{v.totalSeats.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-500">Sections</div>
                <div className="font-bold text-white">{v.blueprint.sections.length}</div>
              </div>
              <div>
                <div className="text-slate-500">Obstructions</div>
                <div className="font-bold text-rose-300">{v.blueprint.obstructions.length}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Disclosed Obstruction Volumes
              </h3>
              <ul className="space-y-1 text-xs text-slate-300">
                {v.blueprint.obstructions.map((o) => (
                  <li key={o.id} className="rounded-lg bg-slate-950/80 px-2.5 py-1.5">
                    <div className="font-medium text-rose-200">{o.label}</div>
                    <div className="text-[11px] text-slate-400">
                      ({o.x}m, {o.y}m) · Z {o.minZM}–{o.maxZM}m
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
