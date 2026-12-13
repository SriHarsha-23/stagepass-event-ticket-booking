import React, { useState } from 'react';
import { X } from 'lucide-react';
import { EventItem } from '../types';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface EventFormModalProps {
  existing?: EventItem | null;
  availableCategories?: string[];
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_CATEGORIES = ['conference', 'concert', 'sports', 'theatre', 'workshop', 'comedy'];

export function EventFormModal({
  existing,
  availableCategories = [],
  onClose,
  onSaved
}: EventFormModalProps) {
  const { token } = useAuth();

  const toLocalDateTime = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const mergedCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...availableCategories.map((c) => c.toLowerCase())])
  );

  const [eventCode, setEventCode] = useState(existing?.eventCode || '');
  const [name, setName] = useState(existing?.name || '');
  const [venue, setVenue] = useState(existing?.venue || '');
  const [category, setCategory] = useState(existing?.category || 'conference');
  const [eventDate, setEventDate] = useState(toLocalDateTime(existing?.eventDate));
  const [bookingOpensAt, setBookingOpensAt] = useState(toLocalDateTime(existing?.bookingOpensAt));
  const [ticketPrice, setTicketPrice] = useState(existing ? String(existing.ticketPrice) : '500');
  const [seatsAvailable, setSeatsAvailable] = useState(
    existing ? String(existing.seatsAvailable) : '50'
  );
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        eventCode: eventCode.trim().toUpperCase(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim().toLowerCase(),
        eventDate: new Date(eventDate).toISOString(),
        bookingOpensAt: bookingOpensAt ? new Date(bookingOpensAt).toISOString() : null,
        ticketPrice: Number(ticketPrice),
        seatsAvailable: parseInt(seatsAvailable, 10),
        imageUrl: imageUrl.trim() ? imageUrl.trim() : null
      };

      if (existing) {
        await apiRequest(
          `/events/${existing.id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload)
          },
          token
        );
      } else {
        await apiRequest(
          '/events',
          {
            method: 'POST',
            body: JSON.stringify(payload)
          },
          token
        );
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            {existing ? `Edit Event (${existing.eventCode})` : 'Create New Event'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unique Event Code (Admin ID)
              </label>
              <input
                type="text"
                required
                placeholder="EVT-2026"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl uppercase mono-num focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category (Pick or Type Custom)
              </label>
              <input
                type="text"
                list="event-category-options"
                required
                placeholder="e.g. concert, hackathon..."
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl capitalize focus:outline-none focus:border-slate-900"
              />
              <datalist id="event-category-options">
                {mergedCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Event Name</label>
            <input
              type="text"
              required
              placeholder="Systems Engineering Summit"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Venue</label>
            <input
              type="text"
              required
              placeholder="Convention Center, Hyderabad"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Event Date & Time
              </label>
              <input
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Booking Opens At (Optional)
              </label>
              <input
                type="datetime-local"
                value={bookingOpensAt}
                onChange={(e) => setBookingOpensAt(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ticket Price (₹)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl mono-num focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Seats Available
              </label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl mono-num focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cover Image URL (Optional — auto-assigned by category if blank)
            </label>
            <input
              type="url"
              placeholder="https://images.unsplash.com/..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {submitting ? 'Saving...' : existing ? 'Update Event' : 'Publish Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}