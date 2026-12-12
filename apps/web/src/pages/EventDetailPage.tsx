import React, { useEffect, useMemo, useState } from 'react';
import type {
  EventDetail,
  OrderRecord,
  SeatCommunityNote,
  SeatWithStatus,
  SightlineConePreview,
} from '@turnstile/core';
import { api } from '../api/client.js';
import { CartDrawer } from '../components/CartDrawer.js';
import { SeatInspector } from '../components/SeatInspector.js';
import { VenueMap2D } from '../components/VenueMap2D.js';

interface EventDetailPageProps {
  eventId: string;
  onBack: () => void;
  onOrderCompleted: (order: OrderRecord) => void;
}

export const EventDetailPage: React.FC<EventDetailPageProps> = ({
  eventId,
  onBack,
  onOrderCompleted,
}) => {
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [seats, setSeats] = useState<SeatWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSeat, setSelectedSeat] = useState<SeatWithStatus | null>(null);
  const [sightline, setSightline] = useState<SightlineConePreview | null>(null);
  const [loadingSightline, setLoadingSightline] = useState(false);
  const [notes, setNotes] = useState<SeatCommunityNote[]>([]);
  const [activeSectionFilter, setActiveSectionFilter] = useState<string | null>(null);
  const [cartSeatIds, setCartSeatIds] = useState<string[]>([]);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const loadEventData = async () => {
    setLoading(true);
    try {
      const [evt, evtSeats] = await Promise.all([
        api.getEvent(eventId),
        api.getEventSeats(eventId),
      ]);
      setDetail(evt);
      setSeats(evtSeats);
      const venueNotes = await api.listVenueNotes(evt.venueId);
      setNotes(venueNotes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEventData();
  }, [eventId]);

  useEffect(() => {
    if (!selectedSeat) {
      setSightline(null);
      return;
    }
    let cancelled = false;
    setLoadingSightline(true);
    api
      .getSightline(eventId, selectedSeat.seatId)
      .then((preview) => {
        if (!cancelled) setSightline(preview);
      })
      .finally(() => {
        if (!cancelled) setLoadingSightline(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, selectedSeat]);

  const cartSeatSet = useMemo(() => new Set(cartSeatIds), [cartSeatIds]);
  const cartSeats = useMemo(
    () => seats.filter((s) => cartSeatSet.has(s.seatId)),
    [seats, cartSeatSet]
  );

  const selectedTier = useMemo(() => {
    if (!detail || !selectedSeat) return null;
    return detail.tiers.find((t) => t.tierCode === selectedSeat.tierCode) ?? null;
  }, [detail, selectedSeat]);

  const sectionNotes = useMemo(() => {
    if (!selectedSeat) return [];
    return notes.filter((n) => n.sectionId === selectedSeat.sectionId);
  }, [notes, selectedSeat]);

  const handleToggleCart = (seat: SeatWithStatus) => {
    setCheckoutError(null);
    setCartSeatIds((prev) =>
      prev.includes(seat.seatId)
        ? prev.filter((id) => id !== seat.seatId)
        : prev.length >= 8
          ? prev
          : [...prev, seat.seatId]
    );
  };

  const handleCheckout = async (buyerName: string, buyerEmail: string) => {
    setCheckingOut(true);
    setCheckoutError(null);
    try {
      const order = await api.createOrder({
        eventId,
        seatIds: cartSeatIds,
        buyerName,
        buyerEmail,
      });
      setCartSeatIds([]);
      await loadEventData();
      onOrderCompleted(order);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setCheckingOut(false);
    }
  };

  const handleAddNote = async (payload: {
    sectionId: string;
    rowLabel: string | null;
    authorName: string;
    rating: number;
    tags: string[];
    comment: string;
  }) => {
    if (!detail) return;
    const created = await api.createVenueNote(detail.venueId, payload);
    setNotes((prev) => [created, ...prev]);
  };

  if (loading || !detail) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-12 text-center text-sm text-slate-400">
        Loading interactive parametric venue map...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            ← Events
          </button>
          <div>
            <h1 className="text-base font-bold text-white sm:text-lg">{detail.title}</h1>
            <p className="text-xs text-slate-400">
              {detail.artist} · {detail.venueName} ({detail.venueCity}) · Stage Blueprint Rev v
              {detail.stageRevision}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2.5 py-1 text-rose-200">
            {detail.blueprint.obstructions.length} disclosed obstructions in blueprint
          </span>
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-emerald-300">
            {detail.availableSeats.toLocaleString()} seats available
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <VenueMap2D
            blueprint={detail.blueprint}
            tiers={detail.tiers}
            seats={seats}
            selectedSeatId={selectedSeat?.seatId ?? null}
            cartSeatIds={cartSeatSet}
            activeSectionFilter={activeSectionFilter}
            onSelectSeat={setSelectedSeat}
            onFilterSection={setActiveSectionFilter}
          />
        </div>

        <div className="space-y-4 lg:col-span-4">
          <CartDrawer
            cartSeats={cartSeats}
            tiers={detail.tiers}
            checkingOut={checkingOut}
            error={checkoutError}
            onRemoveSeat={(id) => setCartSeatIds((prev) => prev.filter((x) => x !== id))}
            onCheckout={handleCheckout}
          />

          <SeatInspector
            blueprint={detail.blueprint}
            seat={selectedSeat}
            tier={selectedTier}
            sightline={sightline}
            loadingSightline={loadingSightline}
            notes={sectionNotes}
            inCart={selectedSeat ? cartSeatSet.has(selectedSeat.seatId) : false}
            onToggleCart={handleToggleCart}
            onAddNote={handleAddNote}
          />
        </div>
      </div>
    </div>
  );
};
