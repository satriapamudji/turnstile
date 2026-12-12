import React, { useState } from 'react';
import {
  calculateSeatFeeBreakdown,
  formatCents,
  type PriceTier,
  type SeatCommunityNote,
  type SeatWithStatus,
  type SightlineConePreview,
  type VenueBlueprint,
} from '@turnstile/core';
import { SightlineConeSvg } from './SightlineConeSvg.js';

interface SeatInspectorProps {
  blueprint: VenueBlueprint;
  seat: SeatWithStatus | null;
  tier: PriceTier | null;
  sightline: SightlineConePreview | null;
  loadingSightline: boolean;
  notes: SeatCommunityNote[];
  inCart: boolean;
  onToggleCart: (seat: SeatWithStatus) => void;
  onAddNote: (payload: {
    sectionId: string;
    rowLabel: string | null;
    authorName: string;
    rating: number;
    tags: string[];
    comment: string;
  }) => Promise<void>;
}

export const SeatInspector: React.FC<SeatInspectorProps> = ({
  blueprint,
  seat,
  tier,
  sightline,
  loadingSightline,
  notes,
  inCart,
  onToggleCart,
  onAddNote,
}) => {
  const [showItemized, setShowItemized] = useState(true);
  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(4);
  const [comment, setComment] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  if (!seat || !tier) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/15 text-sky-400">
          ◎
        </div>
        <h3 className="text-sm font-semibold text-white">Select Any Seat on the Map</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          Click any available or sold seat to inspect its real-world 3D coordinates, SVG sightline
          cone, obstruction warnings, fan notes, and transparent all-in price breakdown.
        </p>
      </div>
    );
  }

  const fees = calculateSeatFeeBreakdown(tier);

  const handleNoteSubmit: React.FormEventHandler = async (e) => {
    e.preventDefault();
    if (!authorName.trim() || !comment.trim()) return;
    setSubmittingNote(true);
    try {
      await onAddNote({
        sectionId: seat.sectionId,
        rowLabel: seat.rowLabel,
        authorName: authorName.trim(),
        rating,
        tags: sightline?.rating === 'potential-obstruction' ? ['obstruction-check'] : ['fan-report'],
        comment: comment.trim(),
      });
      setAuthorName('');
      setComment('');
      setNoteFormOpen(false);
    } finally {
      setSubmittingNote(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      {/* Seat Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white">{seat.sectionName}</h3>
            {seat.isAccessible && (
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                ADA Accessible
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Row <span className="font-semibold text-slate-200">{seat.rowLabel}</span> · Seat{' '}
            <span className="font-semibold text-slate-200">{seat.seatNumber}</span> · {tier.label}
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            seat.status === 'available'
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          {seat.status}
        </span>
      </div>

      {/* Transparent All-In Pricing Box */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              All-In Transparent Price
            </div>
            <div className="text-2xl font-bold text-white">{formatCents(fees.totalCents)}</div>
          </div>
          <button
            onClick={() => setShowItemized((v) => !v)}
            className="text-xs text-sky-400 hover:text-sky-300"
          >
            {showItemized ? 'Hide breakdown' : 'Show breakdown'}
          </button>
        </div>

        {showItemized && (
          <dl className="mt-2.5 space-y-1 border-t border-slate-800 pt-2 text-xs">
            <div className="flex justify-between text-slate-300">
              <dt>Face value</dt>
              <dd>{formatCents(fees.basePriceCents)}</dd>
            </div>
            <div className="flex justify-between text-slate-400">
              <dt>Venue facility fee</dt>
              <dd>{formatCents(fees.facilityFeeCents)}</dd>
            </div>
            <div className="flex justify-between text-slate-400">
              <dt>Flat Turnstile service fee</dt>
              <dd>{formatCents(fees.serviceFeeCents)}</dd>
            </div>
            <div className="flex justify-between text-slate-400">
              <dt>Estimated tax ({(tier.taxRateBps / 100).toFixed(2)}%)</dt>
              <dd>{formatCents(fees.taxCents)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-800 pt-1 text-[11px] text-emerald-400">
              <dt>Total fees vs. face value</dt>
              <dd>{fees.feePercentage}% (zero hidden checkout add-ons)</dd>
            </div>
          </dl>
        )}

        <button
          disabled={seat.status !== 'available'}
          onClick={() => onToggleCart(seat)}
          className={`mt-3 w-full rounded-lg px-4 py-2 text-sm font-semibold transition ${
            seat.status !== 'available'
              ? 'cursor-not-allowed bg-slate-800 text-slate-500'
              : inCart
                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
          }`}
        >
          {seat.status !== 'available'
            ? 'Seat Already Sold'
            : inCart
              ? 'Remove from Cart'
              : 'Add Seat to Cart'}
        </button>
      </div>

      {/* Sightline Cone SVG */}
      {loadingSightline ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-center text-xs text-slate-400">
          Computing sightline geometry...
        </div>
      ) : sightline ? (
        <SightlineConeSvg blueprint={blueprint} preview={sightline} />
      ) : null}

      {/* Community Fan Sightline Notes */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Fan Notes — {seat.sectionName} ({notes.length})
          </h4>
          <button
            onClick={() => setNoteFormOpen((v) => !v)}
            className="text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            {noteFormOpen ? 'Cancel' : '+ Add Report'}
          </button>
        </div>

        {noteFormOpen && (
          <form onSubmit={handleNoteSubmit} className="space-y-2 rounded-lg border border-slate-800 bg-slate-900 p-2.5">
            <div className="flex gap-2">
              <input
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name"
                className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                required
              />
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}/5 ★
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share view, legroom, acoustics, or obstruction notes..."
              rows={2}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
              required
            />
            <button
              type="submit"
              disabled={submittingNote}
              className="rounded bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              {submittingNote ? 'Saving...' : 'Post Fan Note'}
            </button>
          </form>
        )}

        {notes.length === 0 ? (
          <p className="text-xs text-slate-500">
            No fan reports for this section yet. Be the first to add legroom or sightline tips.
          </p>
        ) : (
          <ul className="space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">
                    {n.authorName}
                    {n.rowLabel ? (
                      <span className="ml-1.5 font-normal text-slate-400">Row {n.rowLabel}</span>
                    ) : null}
                  </span>
                  <span className="text-amber-400">{'★'.repeat(n.rating)}</span>
                </div>
                <p className="mt-1 text-slate-300">{n.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
