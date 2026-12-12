import React from 'react';
import { formatCents, type OrderRecord } from '@turnstile/core';
import { QrCodeSvg } from '../components/QrCodeSvg.js';

interface WalletPageProps {
  orders: OrderRecord[];
  isOnline: boolean;
  onBrowseEvents: () => void;
}

export const WalletPage: React.FC<WalletPageProps> = ({ orders, isOnline, onBrowseEvents }) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div>
          <h1 className="text-xl font-bold text-white">Offline PWA Ticket Wallet</h1>
          <p className="text-xs text-slate-400">
            All purchased tickets, transparent fee receipts, and gate pass codes are cached locally
            for zero-signal venue entry.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            isOnline
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
          }`}
        >
          {isOnline ? '● Online · Synced' : '● Offline Mode · Cached Passes Ready'}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center">
          <p className="text-sm text-slate-300">No tickets in your wallet yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Pick seats from any event to test atomic checkout and offline pass caching.
          </p>
          <button
            onClick={onBrowseEvents}
            className="mt-4 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            Browse Events
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <section
              key={order.orderId}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-mono text-sky-400">{order.orderId}</div>
                  <h2 className="text-lg font-bold text-white">{order.eventTitle}</h2>
                  <p className="text-xs text-slate-400">
                    {order.venueName} · {new Date(order.startsAt).toLocaleString()} · Buyer:{' '}
                    {order.buyerName}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">All-In Total Paid</div>
                  <div className="text-lg font-bold text-emerald-400">
                    {formatCents(order.grandTotalCents)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Base {formatCents(order.subtotalBaseCents)} · Fees{' '}
                    {formatCents(order.totalFacilityCents + order.totalServiceCents)} · Tax{' '}
                    {formatCents(order.totalTaxCents)}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {order.tickets.map((ticket) => (
                  <div
                    key={ticket.ticketId}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-sky-300">{ticket.tierLabel}</div>
                      <div className="text-sm font-bold text-white">
                        {ticket.sectionName} · Row {ticket.rowLabel}, Seat {ticket.seatNumber}
                      </div>
                      <div className="text-xs text-slate-400">
                        All-in: {formatCents(ticket.allInCents)} · Sightline:{' '}
                        <span className="capitalize text-slate-200">{ticket.sightlineRating}</span>
                      </div>
                      <div className="pt-1 font-mono text-[10px] text-slate-500">
                        {ticket.passCode}
                      </div>
                    </div>
                    <QrCodeSvg value={ticket.passCode} size={96} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
