import { useCallback, useEffect, useState } from 'react';
import { Download, AlertTriangle, X, QrCode } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BookingItem } from '../types';
import { downloadPdfTicketPass } from '../utils/pdfTicket';
import { TicketQrModal } from '../components/TicketQrModal';

export function BookingsPage() {
  const { token, user } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewTicketBooking, setViewTicketBooking] = useState<BookingItem | null>(null);
  const [confirmCancelBooking, setConfirmCancelBooking] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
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

  const executeCancel = async () => {
    if (!confirmCancelBooking) return;
    setError(null);
    setCancelling(true);
    try {
      await apiRequest(`/bookings/${confirmCancelBooking.id}/cancel`, { method: 'POST' }, token);
      setConfirmCancelBooking(null);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel booking');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">My Tickets</h1>
        <p className="text-xs text-slate-500">
          View scannable QR entry passes, download PDF receipts, or cancel before event start
        </p>
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          You have no bookings yet. Explore Upcoming Events to reserve tickets.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-2xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-medium">Event</th>
                <th className="py-3 px-4 font-medium">Schedule</th>
                <th className="py-3 px-4 font-medium text-right">Tickets</th>
                <th className="py-3 px-4 font-medium text-right">Amount Paid</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => {
                const eventStarted = new Date(b.event.eventDate) <= new Date();
                const canCancel = b.status === 'CONFIRMED' && !eventStarted;

                return (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{b.event.name}</div>
                      <div className="text-slate-500">{b.event.venue}</div>
                      {b.couponCode && (
                        <span className="inline-block mt-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full mono-num">
                          Promo: {b.couponCode} (-₹{Number(b.discountAmount || 0).toFixed(2)})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(b.event.eventDate).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right mono-num font-medium text-slate-900">
                      {b.tickets}
                    </td>
                    <td className="py-3.5 px-4 text-right mono-num font-semibold text-slate-900">
                      ₹{b.totalPrice.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          b.status === 'CONFIRMED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewTicketBooking(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>View Ticket</span>
                        </button>

                        {b.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            onClick={() => downloadPdfTicketPass(b, user?.name || 'Guest')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        )}

                        {canCancel ? (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelBooking(b)}
                            className="px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-slate-400">
                            {b.status === 'CANCELLED' ? 'Cancelled' : 'Started'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Scannable QR Ticket Modal */}
      {viewTicketBooking && (
        <TicketQrModal
          booking={viewTicketBooking}
          attendeeName={user?.name || 'Guest'}
          onClose={() => setViewTicketBooking(null)}
        />
      )}

      {/* Centered Cancel Confirmation Modal */}
      {confirmCancelBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">Cancel Reservation?</h3>
              </div>
              <button
                onClick={() => setConfirmCancelBooking(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to cancel your{' '}
              <strong>
                {confirmCancelBooking.tickets} ticket
                {confirmCancelBooking.tickets > 1 ? 's' : ''}
              </strong>{' '}
              for <strong>{confirmCancelBooking.event.name}</strong>? Those seats will immediately
              return to public availability.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setConfirmCancelBooking(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Keep Tickets
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={executeCancel}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Booking'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}