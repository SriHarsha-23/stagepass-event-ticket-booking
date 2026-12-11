import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BookingItem } from '../types';

export function BookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
      setBookings(data.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    setError(null);
    setCancellingId(bookingId);
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'POST' }, token);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">My Bookings</h1>
        <p className="text-xs text-gray-500">
          Confirmed reservations and cancellation ledger
        </p>
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-sm p-8 text-center text-xs text-gray-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-sm p-8 text-center text-xs text-gray-500">
          You have no bookings yet. Browse Upcoming Events to reserve tickets.
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 bg-[#FAFAFA] text-gray-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4 font-medium">Event</th>
                <th className="py-2.5 px-4 font-medium">Event Date</th>
                <th className="py-2.5 px-4 font-medium text-right">Tickets</th>
                <th className="py-2.5 px-4 font-medium text-right">Total Paid</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.map((b) => {
                const eventStarted = new Date(b.event.eventDate) <= new Date();
                const canCancel = b.status === 'CONFIRMED' && !eventStarted;

                return (
                  <tr key={b.id} className="hover:bg-gray-50/60">
                    <td className="py-3 px-4">
                      <div className="mono-num text-[11px] text-gray-500">{b.event.eventCode}</div>
                      <div className="font-medium text-gray-900 text-sm">{b.event.name}</div>
                      <div className="text-gray-500">{b.event.venue}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                      {new Date(b.event.eventDate).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </td>
                    <td className="py-3 px-4 text-right mono-num font-medium text-gray-900">
                      {b.tickets}
                    </td>
                    <td className="py-3 px-4 text-right mono-num font-semibold text-gray-900">
                      ₹{b.totalPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-xs text-[11px] font-medium border ${
                          b.status === 'CONFIRMED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canCancel ? (
                        <button
                          disabled={cancellingId === b.id}
                          onClick={() => handleCancel(b.id)}
                          className="px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 border border-red-200 rounded-xs disabled:opacity-50 cursor-pointer"
                        >
                          {cancellingId === b.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      ) : (
                        <span className="text-gray-400">
                          {b.status === 'CANCELLED' ? 'Cancelled' : 'Event Started'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}