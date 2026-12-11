import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, UserPlus } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types';
import { EventFormModal } from '../components/EventFormModal';

export function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ events: EventItem[] }>('/events', {}, token);
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleAddSeats = async (eventId: string) => {
    const raw = seatInputs[eventId] || '10';
    const seats = parseInt(raw, 10);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Enter a valid whole number of seats (>= 1)');
      return;
    }

    setError(null);
    try {
      await apiRequest(`/events/${eventId}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats })
      }, token);
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  const handleDelete = async (event: EventItem) => {
    setError(null);
    try {
      await apiRequest(`/events/${event.id}`, { method: 'DELETE' }, token);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Admin Event Console</h1>
          <p className="text-xs text-gray-500">
            Create events, adjust capacity, edit details, or remove unbooked listings
          </p>
        </div>

        <button
          onClick={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-blue-700 rounded-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Event</span>
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-sm p-8 text-center text-xs text-gray-500">
          Loading event inventory...
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 bg-[#FAFAFA] text-gray-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4 font-medium">Code</th>
                <th className="py-2.5 px-4 font-medium">Event & Venue</th>
                <th className="py-2.5 px-4 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium text-right">Price</th>
                <th className="py-2.5 px-4 font-medium text-right">Seats</th>
                <th className="py-2.5 px-4 font-medium">Add Capacity</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-gray-50/60">
                  <td className="py-3 px-4 mono-num font-medium text-gray-700 whitespace-nowrap">
                    {ev.eventCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-gray-900 text-sm">{ev.name}</div>
                    <div className="text-gray-500">
                      {ev.venue} · <span className="capitalize">{ev.category}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                    {new Date(ev.eventDate).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
                  </td>
                  <td className="py-3 px-4 text-right mono-num font-medium text-gray-900">
                    ₹{ev.ticketPrice.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right mono-num font-semibold text-gray-900">
                    {ev.seatsAvailable}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        placeholder="10"
                        value={seatInputs[ev.id] || ''}
                        onChange={(e) =>
                          setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                        }
                        className="w-16 px-2 py-1 text-xs border border-gray-300 rounded-xs mono-num focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSeats(ev.id)}
                        title="Add seats"
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-xs cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(ev);
                          setModalOpen(true);
                        }}
                        title="Edit event"
                        className="p-1.5 text-gray-600 hover:text-[#2563EB] border border-gray-200 rounded-xs bg-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev)}
                        title="Delete event"
                        className="p-1.5 text-gray-600 hover:text-red-600 border border-gray-200 rounded-xs bg-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <EventFormModal
          existing={editingEvent}
          onClose={() => setModalOpen(false)}
          onSaved={loadEvents}
        />
      )}
    </div>
  );
}