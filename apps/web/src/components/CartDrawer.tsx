import React, { useState } from 'react';
import {
  calculateSeatFeeBreakdown,
  formatCents,
  sumFeeBreakdowns,
  type PriceTier,
  type SeatWithStatus,
} from '@turnstile/core';

interface CartDrawerProps {
  cartSeats: SeatWithStatus[];
  tiers: PriceTier[];
  checkingOut: boolean;
  error: string | null;
  onRemoveSeat: (seatId: string) => void;
  onCheckout: (buyerName: string, buyerEmail: string) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  cartSeats,
  tiers,
  checkingOut,
  error,
  onRemoveSeat,
  onCheckout,
}) => {
  const [buyerName, setBuyerName] = useState('Alex Rivera');
  const [buyerEmail, setBuyerEmail] = useState('alex.rivera@example.test');

  if (cartSeats.length === 0) return null;

  const tierMap = new Map(tiers.map((t) => [t.tierCode, t]));
  const breakdowns = cartSeats
    .map((s) => tierMap.get(s.tierCode))
    .filter((t): t is PriceTier => Boolean(t))
    .map(calculateSeatFeeBreakdown);
  const totals = sumFeeBreakdowns(breakdowns);

  const handleSubmit: React.FormEventHandler = async (e) => {
    e.preventDefault();
    await onCheckout(buyerName.trim(), buyerEmail.trim());
  };

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-4 shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="text-sm font-bold text-white">Checkout Cart ({cartSeats.length})</h3>
        <span className="text-sm font-bold text-amber-300">{formatCents(totals.totalCents)}</span>
      </div>

      <ul className="my-2.5 space-y-1.5 text-xs">
        {cartSeats.map((s) => {
          const tier = tierMap.get(s.tierCode);
          const price = tier ? calculateSeatFeeBreakdown(tier).totalCents : 0;
          return (
            <li
              key={s.seatId}
              className="flex items-center justify-between rounded-lg bg-slate-950 px-2.5 py-1.5"
            >
              <span>
                <strong className="text-slate-200">{s.sectionName}</strong> · Row {s.rowLabel}, Seat{' '}
                {s.seatNumber}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-slate-300">{formatCents(price)}</span>
                <button
                  onClick={() => onRemoveSeat(s.seatId)}
                  className="text-rose-400 hover:text-rose-300"
                  aria-label={`Remove ${s.seatId}`}
                >
                  ✕
                </button>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mb-3 space-y-0.5 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
        <div className="flex justify-between">
          <span>Base face value</span>
          <span>{formatCents(totals.basePriceCents)}</span>
        </div>
        <div className="flex justify-between">
          <span>Facility + flat service fees</span>
          <span>{formatCents(totals.facilityFeeCents + totals.serviceFeeCents)}</span>
        </div>
        <div className="flex justify-between">
          <span>Estimated tax</span>
          <span>{formatCents(totals.taxCents)}</span>
        </div>
      </div>

      {error && (
        <div className="mb-2.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          value={buyerName}
          onChange={(e) => setBuyerName(e.target.value)}
          placeholder="Demo buyer name"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
          required
        />
        <input
          type="email"
          value={buyerEmail}
          onChange={(e) => setBuyerEmail(e.target.value)}
          placeholder="demo@example.test"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
          required
        />
        <button
          type="submit"
          disabled={checkingOut}
          className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {checkingOut
            ? 'Confirming Atomic Order...'
            : `Complete All-In Order (${formatCents(totals.totalCents)})`}
        </button>
      </form>
    </div>
  );
};
