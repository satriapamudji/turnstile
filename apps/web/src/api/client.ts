import type {
  CreateOrderRequest,
  CreateSeatNoteRequest,
  EventDetail,
  EventSummary,
  OrderRecord,
  SeatCommunityNote,
  SeatWithStatus,
  SightlineConePreview,
  VenueBlueprint,
} from '@turnstile/core';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  listEvents: () => requestJson<{ events: EventSummary[] }>('/api/events').then((r) => r.events),
  getEvent: (eventId: string) => requestJson<EventDetail>(`/api/events/${eventId}`),
  getEventSeats: (eventId: string, sectionId?: string) => {
    const query = sectionId ? `?sectionId=${encodeURIComponent(sectionId)}` : '';
    return requestJson<{ seats: SeatWithStatus[] }>(`/api/events/${eventId}/seats${query}`).then(
      (r) => r.seats
    );
  },
  getSightline: (eventId: string, seatId: string) =>
    requestJson<SightlineConePreview>(
      `/api/events/${eventId}/sightline/${encodeURIComponent(seatId)}`
    ),
  listVenues: () =>
    requestJson<{
      venues: Array<{
        id: string;
        slug: string;
        name: string;
        city: string;
        category: string;
        description: string;
        revision: number;
        totalSeats: number;
        blueprint: VenueBlueprint;
      }>;
    }>('/api/venues').then((r) => r.venues),
  listVenueNotes: (venueId: string, sectionId?: string) => {
    const query = sectionId ? `?sectionId=${encodeURIComponent(sectionId)}` : '';
    return requestJson<{ notes: SeatCommunityNote[] }>(`/api/venues/${venueId}/notes${query}`).then(
      (r) => r.notes
    );
  },
  createVenueNote: (venueId: string, payload: CreateSeatNoteRequest) =>
    requestJson<SeatCommunityNote>(`/api/venues/${venueId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listOrders: () => requestJson<{ orders: OrderRecord[] }>('/api/orders').then((r) => r.orders),
  createOrder: (payload: CreateOrderRequest) =>
    requestJson<OrderRecord>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
