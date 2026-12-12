import React, { useEffect, useState } from 'react';
import type { EventSummary, OrderRecord } from '@turnstile/core';
import { api } from './api/client.js';
import { EventCatalogPage } from './pages/EventCatalogPage.js';
import { EventDetailPage } from './pages/EventDetailPage.js';
import { VenuesPage } from './pages/VenuesPage.js';
import { WalletPage } from './pages/WalletPage.js';
import { loadCachedOrders, mergeAndCacheOrders } from './storage/walletStore.js';

type ActiveTab = 'events' | 'wallet' | 'venues';

export const App: React.FC = () => {
  const [tab, setTab] = useState<ActiveTab>('events');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [orders, setOrders] = useState<OrderRecord[]>(() => loadCachedOrders());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    api
      .listEvents()
      .then(setEvents)
      .catch(() => {})
      .finally(() => setLoadingEvents(false));

    api
      .listOrders()
      .then((serverOrders) => setOrders(mergeAndCacheOrders(serverOrders)))
      .catch(() => {
        // Offline fallback keeps cached orders visible in Wallet
      });
  }, []);

  const handleOrderCompleted = (order: OrderRecord) => {
    setOrders(mergeAndCacheOrders([order]));
    setSelectedEventId(null);
    setTab('wallet');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <button
            onClick={() => {
              setSelectedEventId(null);
              setTab('events');
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 font-black text-slate-950">
              T
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">Turnstile</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Transparent Ticketing PWA
              </div>
            </div>
          </button>

          <nav className="flex items-center gap-1.5">
            {(
              [
                ['events', 'Events'],
                ['wallet', `Ticket Wallet (${orders.reduce((n, o) => n + o.tickets.length, 0)})`],
                ['venues', 'Venue Blueprints'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setSelectedEventId(null);
                  setTab(key);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  tab === key && !selectedEventId
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {selectedEventId ? (
          <EventDetailPage
            eventId={selectedEventId}
            onBack={() => setSelectedEventId(null)}
            onOrderCompleted={handleOrderCompleted}
          />
        ) : tab === 'events' ? (
          <EventCatalogPage
            events={events}
            loading={loadingEvents}
            onSelectEvent={(id) => setSelectedEventId(id)}
          />
        ) : tab === 'wallet' ? (
          <WalletPage
            orders={orders}
            isOnline={isOnline}
            onBrowseEvents={() => setTab('events')}
          />
        ) : (
          <VenuesPage />
        )}
      </main>
    </div>
  );
};
