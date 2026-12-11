import React, { useCallback, useEffect, useState } from 'react';
import { Search, RotateCcw, MapPin, Calendar as CalendarIcon } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types';
import { BookModal } from '../components/BookModal';

const CATEGORIES = ['all', 'conference', 'concert', 'sports', 'theatre'];

export function EventsPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token, name, venue, category, minPrice, maxPrice, startDate, endDate]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const resetFilters = () => {
    setName('');
    setVenue('');
    setCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Upcoming Events</h1>
          <p className="text-xs text-gray-500">
            Real-time seat availability across scheduled venues
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs border capitalize cursor-pointer ${
                category === cat
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-gray-200 rounded-sm p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search event name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <input
          type="text"
          placeholder="Venue / City..."
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          className="px-3 py-1.5 text-xs border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
        />

        <div className="flex gap-1.5">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-1/2 px-2.5 py-1.5 text-xs border border-gray-300 rounded-xs mono-num focus:outline-none focus:border-[#2563EB]"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-1/2 px-2.5 py-1.5 text-xs border border-gray-300 rounded-xs mono-num focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <input
          type="date"
          title="From date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
        />

        <div className="flex gap-1.5">
          <input
            type="date"
            title="To date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="button"
            onClick={resetFilters}
            title="Reset filters"
            className="px-2.5 py-1.5 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-xs bg-white hover:bg-gray-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {toast && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xs flex justify-between items-center">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-700 font-medium cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-sm p-8 text-center text-xs text-gray-500">
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-sm p-8 text-center text-xs text-gray-500">
          No upcoming events match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {events.map((ev) => {
            const hasStarted = new Date(ev.eventDate) <= new Date();
            const isSoldOut = ev.seatsAvailable <= 0;
            const disabled = hasStarted || isSoldOut;

            return (
              <div
                key={ev.id}
                className="bg-white border border-gray-200 hover:border-gray-300 rounded-sm p-4 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="mono-num text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-xs">
                      {ev.eventCode}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider font-medium text-gray-500">
                      {ev.category}
                    </span>
                  </div>

                  <h2 className="font-semibold text-gray-900 text-base mb-2">{ev.name}</h2>

                  <div className="space-y-1 text-xs text-gray-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{ev.venue}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>
                        {new Date(ev.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="block text-[11px] text-gray-400">Price</span>
                      <span className="mono-num font-semibold text-sm text-gray-900">
                        ₹{ev.ticketPrice.toFixed(2)}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-gray-400">Seats Left</span>
                      <span
                        className={`mono-num font-semibold text-sm ${
                          isSoldOut
                            ? 'text-red-600'
                            : ev.seatsAvailable <= 10
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {ev.seatsAvailable}
                      </span>
                    </div>
                  </div>

                  <button
                    disabled={disabled}
                    onClick={() => setSelectedEvent(ev)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-xs transition-colors ${
                      disabled
                        ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                        : 'bg-[#2563EB] hover:bg-blue-700 text-white cursor-pointer'
                    }`}
                  >
                    {hasStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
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
            setToast(`Confirmed booking for ${selectedEvent.name}`);
            fetchEvents();
          }}
        />
      )}
    </div>
  );
}