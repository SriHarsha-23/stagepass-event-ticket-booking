import React, { useState } from 'react';
import { X, Ticket } from 'lucide-react';
import { EventItem } from '../types';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface BookModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function BookModal({ event, onClose, onSuccess }: BookModalProps) {
  const { token } = useAuth();
  const [tickets, setTickets] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalAmount = (event.ticketPrice * tickets).toFixed(2);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await apiRequest(`/events/${event.id}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets })
      }, token);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white border border-gray-200 rounded-sm w-full max-w-md shadow-lg">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-sm font-semibold text-gray-900">Confirm Ticket Booking</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleBook} className="p-5 space-y-4">
          <div className="bg-[#FAFAFA] border border-gray-200 rounded-xs p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="mono-num text-xs font-medium text-gray-500">{event.eventCode}</span>
              <span className="text-xs uppercase tracking-wider text-gray-500">{event.category}</span>
            </div>
            <p className="font-semibold text-gray-900 text-sm">{event.name}</p>
            <p className="text-xs text-gray-600">{event.venue}</p>
            <p className="text-xs text-gray-500">
              {new Date(event.eventDate).toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short'
              })}
            </p>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Number of Tickets (Max {event.seatsAvailable})
            </label>
            <input
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(Math.max(1, parseInt(e.target.value || '1', 10)))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xs focus:outline-none focus:border-[#2563EB] mono-num"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-sm">
            <span className="text-gray-600">Total Payable</span>
            <span className="mono-num font-semibold text-gray-900 text-base">
              ₹{totalAmount}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-xs hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || tickets < 1 || tickets > event.seatsAvailable}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 rounded-xs cursor-pointer"
            >
              {submitting ? 'Booking...' : `Book ${tickets} Ticket${tickets > 1 ? 's' : ''}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}