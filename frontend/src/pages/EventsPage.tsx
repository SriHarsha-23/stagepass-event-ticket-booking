import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RotateCcw,
  MapPin,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Bell,
  BellRing,
  SlidersHorizontal
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types';
import { BookModal } from '../components/BookModal';

const CATEGORY_IMAGES: Record<string, string> = {
  concert:
    'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1200&q=80',
  conference:
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
  sports:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
  theatre:
    'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80',
  workshop:
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
  comedy:
    'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=1200&q=80'
};

const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80';

export function getEventCover(event: EventItem): string {
  if (event.imageUrl) return event.imageUrl;
  return CATEGORY_IMAGES[event.category.toLowerCase()] || DEFAULT_COVER;
}

export function EventsPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([
    'conference',
    'concert',
    'sports',
    'theatre'
  ]);
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Filters
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const fetchReminders = useCallback(async () => {
    try {
      const res = await apiRequest<{ eventIds: string[] }>('/events/reminders/me', {}, token);
      setRemindedIds(new Set(res.eventIds));
    } catch {
      // Non-blocking
    }
  }, [token]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (name.trim()) params.set('name', name.trim());
      if (venue.trim()) params.set('venue', venue.trim());
      if (category !== 'all') params.set('category', category);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (startDate) params.set('startDate', new Date(startDate).toISOString());
      if (endDate) params.set('endDate', new Date(endDate).toISOString());

      const queryString = params.toString();
      const path = queryString ? `/events/search?${queryString}` : '/events';
      const data = await apiRequest<{ events: EventItem[] }>(path, {}, token);
      setEvents(data.events);

      if (!queryString) {
        const dynamicCats = Array.from(
          new Set(['conference', 'concert', 'sports', 'theatre', ...data.events.map((e) => e.category)])
        );
        setAllCategories(dynamicCats);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token, name, venue, category, minPrice, maxPrice, startDate, endDate]);

  useEffect(() => {
    fetchEvents();
    fetchReminders();
  }, [fetchEvents, fetchReminders]);

  const handleToggleNotify = async (ev: EventItem) => {
    try {
      const res = await apiRequest<{ subscribed: boolean; message: string }>(
        `/events/${ev.id}/notify`,
        { method: 'POST' },
        token
      );
      setRemindedIds((prev) => {
        const next = new Set(prev);
        if (res.subscribed) next.add(ev.id);
        else next.delete(ev.id);
        return next;
      });
      setToast(`${ev.name}: ${res.message}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update reminder');
    }
  };

  const resetFilters = () => {
    setName('');
    setVenue('');
    setCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
  };

  const featuredEvents = events.slice(0, 4);
  const currentSpotlight = featuredEvents[spotlightIndex % Math.max(1, featuredEvents.length)];
  const activeFilterCount = [venue, minPrice, maxPrice, startDate, endDate].filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Matte-Glass Image Spotlight Hero */}
      {!loading && currentSpotlight && (
        <div className="relative rounded-3xl overflow-hidden border border-slate-200/80 shadow-md min-h-[260px] flex items-end">
          <img
            src={getEventCover(currentSpotlight)}
            alt={currentSpotlight.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/25" />

          <div className="relative z-10 w-full p-6 sm:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3 text-white">
              <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 rounded-full text-[11px] uppercase tracking-wider font-medium">
                <span>Spotlight</span>
                <span>·</span>
                <span>{currentSpotlight.category}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                {currentSpotlight.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-indigo-300" />
                  {currentSpotlight.venue}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-indigo-300" />
                  {new Date(currentSpotlight.eventDate).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </span>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {(() => {
                  const opensFuture =
                    currentSpotlight.bookingOpensAt &&
                    new Date(currentSpotlight.bookingOpensAt) > new Date();
                  const soldOut = currentSpotlight.seatsAvailable <= 0;
                  const isReminded = remindedIds.has(currentSpotlight.id);

                  return (
                    <>
                      <button
                        disabled={Boolean(opensFuture) || soldOut}
                        onClick={() => setSelectedEvent(currentSpotlight)}
                        className="px-5 py-2.5 text-xs font-semibold bg-white text-slate-950 hover:bg-slate-100 disabled:bg-white/25 disabled:text-white rounded-full transition-all cursor-pointer shadow-sm"
                      >
                        {soldOut
                          ? 'Sold Out'
                          : opensFuture
                          ? `Opens ${new Date(currentSpotlight.bookingOpensAt!).toLocaleDateString()}`
                          : `Book Now · ₹${currentSpotlight.ticketPrice.toFixed(0)}`}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleNotify(currentSpotlight)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-full backdrop-blur-md border transition-colors cursor-pointer ${
                          isReminded
                            ? 'bg-indigo-500/30 border-indigo-300/50 text-white'
                            : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                        }`}
                      >
                        {isReminded ? (
                          <>
                            <BellRing className="w-3.5 h-3.5 text-indigo-200" />
                            <span>Notifying</span>
                          </>
                        ) : (
                          <>
                            <Bell className="w-3.5 h-3.5" />
                            <span>Notify Me</span>
                          </>
                        )}
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            {featuredEvents.length > 1 && (
              <div className="flex items-center gap-2 self-start sm:self-end bg-black/30 backdrop-blur-md border border-white/15 p-1.5 rounded-full">
                <button
                  type="button"
                  onClick={() =>
                    setSpotlightIndex((i) => (i - 1 + featuredEvents.length) % featuredEvents.length)
                  }
                  className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex gap-1.5 px-1">
                  {featuredEvents.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === spotlightIndex % featuredEvents.length
                          ? 'w-5 bg-white'
                          : 'w-1.5 bg-white/40'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSpotlightIndex((i) => (i + 1) % featuredEvents.length)}
                  className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sleek Matte-Glass Search & Category Bar */}
      <div className="bg-white/80 backdrop-blur-xl border border-slate-200/90 rounded-2xl p-3 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="Search concerts, conferences, sports, or venues..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50/80 border border-slate-200/80 rounded-xl focus:bg-white focus:outline-none focus:border-slate-900 transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {['all', ...allCategories].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium rounded-xl capitalize whitespace-nowrap transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border whitespace-nowrap cursor-pointer ${
                showAdvancedFilters || activeFilterCount > 0
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              type="text"
              placeholder="City or venue..."
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-slate-900"
            />
            <input
              type="number"
              min={0}
              placeholder="Min Price (₹)"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl mono-num focus:bg-white focus:outline-none focus:border-slate-900"
            />
            <input
              type="number"
              min={0}
              placeholder="Max Price (₹)"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl mono-num focus:bg-white focus:outline-none focus:border-slate-900"
            />
            <input
              type="date"
              title="From date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-slate-900"
            />
            <div className="flex gap-1.5">
              <input
                type="date"
                title="To date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={resetFilters}
                title="Reset all filters"
                className="px-3 py-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-2xl flex justify-between items-center">
          <span>{toast}</span>
          <button
            onClick={() => setToast(null)}
            className="text-emerald-700 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-2xl">
          {error}
        </div>
      )}

      {/* Event Cards Grid */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500">
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500">
          No upcoming events match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((ev) => {
            const hasStarted = new Date(ev.eventDate) <= new Date();
            const opensInFuture = ev.bookingOpensAt && new Date(ev.bookingOpensAt) > new Date();
            const isSoldOut = ev.seatsAvailable <= 0;
            const disabled = hasStarted || Boolean(opensInFuture) || isSoldOut;
            const isReminded = remindedIds.has(ev.id);

            return (
              <div
                key={ev.id}
                className="group bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-md rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
              >
                <div>
                  <div className="relative h-40 overflow-hidden bg-slate-900">
                    <img
                      src={getEventCover(ev)}
                      alt={ev.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />

                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider font-semibold bg-white/90 backdrop-blur-md text-slate-900 px-2.5 py-0.5 rounded-full">
                        {ev.category}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleNotify(ev)}
                        title={isReminded ? 'Remove reminder' : 'Notify me about this event'}
                        className={`p-1.5 rounded-full backdrop-blur-md border transition-colors cursor-pointer ${
                          isReminded
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-black/40 text-white border-white/20 hover:bg-black/60'
                        }`}
                      >
                        {isReminded ? (
                          <BellRing className="w-3.5 h-3.5" />
                        ) : (
                          <Bell className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="mono-num text-[11px] font-medium bg-black/45 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/15">
                        {ev.seatsAvailable} seats left
                      </span>
                    </div>
                  </div>

                  <div className="p-4">
                    <h3 className="font-semibold text-slate-900 text-base leading-snug mb-2">
                      {ev.name}
                    </h3>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{ev.venue}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {new Date(ev.eventDate).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short'
                          })}
                        </span>
                      </div>
                      {opensInFuture && (
                        <div className="flex items-center gap-1.5 text-amber-700 font-medium pt-0.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Opens{' '}
                            {new Date(ev.bookingOpensAt!).toLocaleString(undefined, {
                              dateStyle: 'short',
                              timeStyle: 'short'
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                      Ticket Price
                    </span>
                    <span className="mono-num font-semibold text-sm text-slate-900">
                      ₹{ev.ticketPrice.toFixed(2)}
                    </span>
                  </div>

                  <button
                    disabled={disabled}
                    onClick={() => setSelectedEvent(ev)}
                    className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
                      disabled
                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                    }`}
                  >
                    {hasStarted
                      ? 'Started'
                      : isSoldOut
                      ? 'Sold Out'
                      : opensInFuture
                      ? 'Opens Soon'
                      : 'Book Tickets'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={() => {
            setToast(`Payment verified — tickets confirmed for ${selectedEvent.name}`);
            fetchEvents();
          }}
        />
      )}
    </div>
  );
}