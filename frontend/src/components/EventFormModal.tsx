import React, { useState } from 'react';
import { X } from 'lucide-react';
import { EventItem } from '../types';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface EventFormModalProps {
  existing?: EventItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function EventFormModal({ existing, onClose, onSaved }: EventFormModalProps) {
  const { token } = useAuth();

  const toLocalDateTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [eventCode, setEventCode] = useState(existing?.eventCode || '');
  const [name, setName] = useState(existing?.name || '');
  const [venue, setVenue] = useState(existing?.venue || '');
  const [category, setCategory] = useState(existing?.category || 'conference');
  const [eventDate, setEventDate] = useState(toLocalDateTime(existing?.eventDate));
  const [ticketPrice, setTicketPrice] = useState(existing ? String(existing.ticketPrice) : '500');
  const [seatsAvailable, setSeatsAvailable] = useState(
    existing ? String(existing.seatsAvailable) : '50'
  );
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
        ticketPrice: Number(ticketPrice),
        seatsAvailable: parseInt(seatsAvailable, 10)
      };

      if (existing) {
        await apiRequest(`/events/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        }, token);
      } else {
        await apiRequest('/events', {
          method: 'POST',
          body: JSON.stringify(payload)
        }, token);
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
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white border border-gray-200 rounded-sm w-full max-w-lg shadow-lg">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">
            {existing ? `Edit Event (${existing.eventCode})` : 'Create New Event'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Event Code</label>
              <input
                type="text"
                required
                placeholder="EVT-2026"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs uppercase mono-num focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs bg-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="conference">Conference</option>
                <option value="concert">Concert</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Event Name</label>
            <input
              type="text"
              required
              placeholder="Systems Engineering Summit"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Venue</label>
            <input
              type="text"
              required
              placeholder="Convention Center, Bengaluru"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Price (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs mono-num focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Seats Available</label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xs mono-num focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-xs hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 rounded-xs cursor-pointer"
            >
              {submitting ? 'Saving...' : existing ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}