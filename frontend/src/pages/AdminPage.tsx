import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  UserPlus,
  FileSpreadsheet,
  BarChart3,
  Tag,
  X,
  Users,
  IndianRupee,
  Percent,
  BellRing,
  ScanLine,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CouponItem, EventItem } from '../types';
import { EventFormModal } from '../components/EventFormModal';

interface EventAnalyticsData {
  event: EventItem;
  metrics: {
    ticketsBooked: number;
    seatsEmpty: number;
    totalCapacity: number;
    fillRatePercent: number;
    revenueCollected: number;
    totalDiscounts: number;
    cancelledBookingsCount: number;
    waitlistCount: number;
  };
  bookings: Array<{
    id: string;
    refCode: string;
    attendeeName: string;
    attendeeEmail: string;
    tickets: number;
    couponCode: string;
    discountAmount: number;
    totalPrice: number;
    status: string;
    bookedAt: string;
  }>;
}

interface AdminOverviewData {
  summary: {
    totalEvents: number;
    totalRevenue: number;
    totalTicketsSold: number;
    totalSeatsEmpty: number;
    occupancyRate: number;
    totalWaitlist: number;
  };
  categoryBreakdown: Array<{
    category: string;
    eventsCount: number;
    ticketsSold: number;
    revenue: number;
  }>;
  recentBookings: Array<{
    id: string;
    refCode: string;
    attendeeName: string;
    attendeeEmail: string;
    eventCode: string;
    eventName: string;
    venue: string;
    eventDate: string;
    tickets: number;
    couponCode: string | null;
    totalPrice: number;
    status: string;
    bookedAt: string;
  }>;
}

export function AdminPage() {
  const { token } = useAuth();
  const [adminTab, setAdminTab] = useState<'events' | 'coupons' | 'verify'>('events');

  // Events & Overview State
  const [events, setEvents] = useState<EventItem[]>([]);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  // Single Event Analytics Modal State
  const [analyticsData, setAnalyticsData] = useState<EventAnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Coupons State
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [couponCode, setCouponCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FLAT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('20');
  const [maxUses, setMaxUses] = useState('50');
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  // Gate Pass Verifier State
  const [passQuery, setPassQuery] = useState('');

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [evRes, ovRes, cpRes] = await Promise.all([
        apiRequest<{ events: EventItem[] }>('/events', {}, token),
        apiRequest<AdminOverviewData>('/events/admin/overview', {}, token),
        apiRequest<{ coupons: CouponItem[] }>('/coupons', {}, token)
      ]);
      setEvents(evRes.events);
      setOverview(ovRes);
      setCoupons(cpRes.coupons);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const openAnalytics = async (eventId: string) => {
    setAnalyticsLoading(true);
    setError(null);
    try {
      const data = await apiRequest<EventAnalyticsData>(`/events/${eventId}/analytics`, {}, token);
      setAnalyticsData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load event analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const downloadSingleEventExcel = async (ev: EventItem) => {
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const res = await fetch(`${baseUrl}/events/${ev.id}/export`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ev.eventCode}-attendees-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSeats = async (eventId: string) => {
    const raw = seatInputs[eventId] || '10';
    const seats = parseInt(raw, 10);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Enter a valid whole number of seats (>= 1)');
      return;
    }

    setError(null);
    try {
      await apiRequest(
        `/events/${eventId}/add-seats`,
        {
          method: 'POST',
          body: JSON.stringify({ seats })
        },
        token
      );
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  const handleDeleteEvent = async (event: EventItem) => {
    setError(null);
    try {
      await apiRequest(`/events/${event.id}`, { method: 'DELETE' }, token);
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingCoupon(true);
    try {
      await apiRequest(
        '/coupons',
        {
          method: 'POST',
          body: JSON.stringify({
            code: couponCode.trim().toUpperCase(),
            discountType,
            discountValue: Number(discountValue),
            maxUses: parseInt(maxUses, 10)
          })
        },
        token
      );
      setCouponCode('');
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setCreatingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/coupons/${id}`, { method: 'DELETE' }, token);
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete coupon');
    }
  };

  const matchedPasses = (overview?.recentBookings || []).filter((b) => {
    const q = passQuery.trim().toUpperCase();
    if (!q) return true;
    return (
      b.refCode.includes(q) ||
      b.attendeeName.toUpperCase().includes(q) ||
      b.attendeeEmail.toUpperCase().includes(q) ||
      b.eventCode.toUpperCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Admin Operations Console</h1>
          <p className="text-xs text-slate-500">
            Live revenue analytics, per-event attendee exports, promo codes, and gate pass verification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-medium">
            <button
              type="button"
              onClick={() => setAdminTab('events')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                adminTab === 'events'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Events & Stats
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('coupons')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                adminTab === 'coupons'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Coupons ({coupons.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('verify')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                adminTab === 'verify'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gate Verifier
            </button>
          </div>

          {adminTab === 'events' && (
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
          {error}
        </div>
      )}

      {/* Executive KPI Strip */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Total Revenue</span>
              <IndianRupee className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mono-num">
              ₹{overview.summary.totalRevenue.toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Across {overview.summary.totalEvents} active events
            </p>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Tickets Sold</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mono-num">
              {overview.summary.totalTicketsSold}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 mono-num">
              {overview.summary.totalSeatsEmpty} seats remaining
            </p>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Seat Fill Rate</span>
              <Percent className="w-4 h-4 text-sky-600" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mono-num">
              {overview.summary.occupancyRate}%
            </p>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
              <div
                className="h-full bg-slate-900 rounded-full"
                style={{ width: `${overview.summary.occupancyRate}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Notify Waitlist</span>
              <BellRing className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mono-num">
              {overview.summary.totalWaitlist}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Users subscribed for alerts</p>
          </div>
        </div>
      )}

      {/* TAB 1: EVENTS & ANALYTICS */}
      {adminTab === 'events' && (
        <div className="space-y-5">
          {/* Category Revenue Breakdown Bar */}
          {overview && overview.categoryBreakdown.length > 0 && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Revenue & Ticket Volume by Category
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {overview.categoryBreakdown.map((cat) => (
                  <div
                    key={cat.category}
                    className="bg-slate-50/80 border border-slate-200/70 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-semibold capitalize text-slate-900 block">
                        {cat.category}
                      </span>
                      <span className="text-[11px] text-slate-500 mono-num">
                        {cat.ticketsSold} tickets · {cat.eventsCount} event(s)
                      </span>
                    </div>
                    <span className="mono-num text-xs font-semibold text-emerald-700">
                      ₹{cat.revenue.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              Loading event inventory...
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-2xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 font-medium">Admin Code</th>
                    <th className="py-3 px-4 font-medium">Event & Venue</th>
                    <th className="py-3 px-4 font-medium">Schedule</th>
                    <th className="py-3 px-4 font-medium text-right">Price</th>
                    <th className="py-3 px-4 font-medium text-right">Seats Left</th>
                    <th className="py-3 px-4 font-medium">Add Capacity</th>
                    <th className="py-3 px-4 font-medium text-right">Insights & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 mono-num font-medium text-slate-700 whitespace-nowrap">
                        {ev.eventCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => openAnalytics(ev.id)}
                          className="font-semibold text-slate-900 hover:text-indigo-600 text-sm text-left cursor-pointer"
                        >
                          {ev.name}
                        </button>
                        <div className="text-slate-500">
                          {ev.venue} · <span className="capitalize">{ev.category}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {new Date(ev.eventDate).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-right mono-num font-medium text-slate-900">
                        ₹{ev.ticketPrice.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right mono-num font-semibold text-slate-900">
                        {ev.seatsAvailable}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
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
                            className="w-16 px-2 py-1 text-xs border border-slate-300 rounded-lg mono-num focus:outline-none focus:border-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddSeats(ev.id)}
                            title="Add seats"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAnalytics(ev.id)}
                            title="View tickets sold, revenue & attendees"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer"
                          >
                            <BarChart3 className="w-3.5 h-3.5" />
                            <span>View Stats</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSingleEventExcel(ev)}
                            title="Download this event's Excel/CSV report"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-lg bg-white cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEvent(ev);
                              setModalOpen(true);
                            }}
                            title="Edit event"
                            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg bg-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            title="Delete event"
                            className="p-1.5 text-slate-600 hover:text-red-600 border border-slate-200 rounded-lg bg-white cursor-pointer"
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
        </div>
      )}

      {/* TAB 2: PROMO COUPONS */}
      {adminTab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">Create Promo Code</h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Coupon Code</label>
              <input
                type="text"
                required
                placeholder="LAUNCH20"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl uppercase mono-num focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FLAT')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FLAT">Flat Off (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {discountType === 'PERCENTAGE' ? 'Discount (%)' : 'Amount (₹)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={discountType === 'PERCENTAGE' ? 100 : undefined}
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Maximum Redemptions
              </label>
              <input
                type="number"
                min={1}
                required
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl mono-num"
              />
            </div>

            <button
              type="submit"
              disabled={creatingCoupon}
              className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              {creatingCoupon ? 'Creating...' : 'Activate Coupon'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Discount</th>
                  <th className="py-3 px-4 font-medium">Redemptions</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No active promo coupons yet. Create one on the left (e.g. LAUNCH20).
                    </td>
                  </tr>
                ) : (
                  coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 mono-num font-semibold text-slate-900">{c.code}</td>
                      <td className="py-3 px-4 mono-num text-emerald-700 font-medium">
                        {c.discountType === 'PERCENTAGE'
                          ? `${c.discountValue}% OFF`
                          : `₹${c.discountValue} FLAT OFF`}
                      </td>
                      <td className="py-3 px-4 mono-num text-slate-600">
                        {c.usedCount} / {c.maxUses} used
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(c.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GATE ENTRY PASS VERIFIER */}
      {adminTab === 'verify' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                <ScanLine className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Venue Gate Pass Verifier</h2>
                <p className="text-xs text-slate-500">
                  Search by 8-character PDF Pass Reference (e.g. 16D1CCB1), attendee email, or event code
                </p>
              </div>
            </div>

            <input
              type="text"
              placeholder="Enter Pass Ref or Attendee..."
              value={passQuery}
              onChange={(e) => setPassQuery(e.target.value)}
              className="w-full sm:w-72 px-3.5 py-2 text-xs border border-slate-300 rounded-xl mono-num uppercase focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] uppercase">
                  <th className="py-2.5 px-4 font-medium">Pass Ref</th>
                  <th className="py-2.5 px-4 font-medium">Attendee</th>
                  <th className="py-2.5 px-4 font-medium">Event</th>
                  <th className="py-2.5 px-4 font-medium text-right">Admit</th>
                  <th className="py-2.5 px-4 font-medium">Gate Validity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matchedPasses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No matching ticket pass found.
                    </td>
                  </tr>
                ) : (
                  matchedPasses.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4 mono-num font-bold text-slate-900">{b.refCode}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{b.attendeeName}</div>
                        <div className="text-slate-500 text-[11px]">{b.attendeeEmail}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{b.eventName}</div>
                        <div className="text-slate-500 text-[11px] mono-num">{b.eventCode}</div>
                      </td>
                      <td className="py-3 px-4 text-right mono-num font-semibold">
                        {b.tickets} Seat(s)
                      </td>
                      <td className="py-3 px-4">
                        {b.status === 'CONFIRMED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>VALID ENTRY</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700 border border-red-200">
                            <XCircle className="w-3 h-3" />
                            <span>CANCELLED</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Per-Event Analytics & Attendee Ledger Modal */}
      {(analyticsLoading || analyticsData) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-auto">
            {analyticsLoading || !analyticsData ? (
              <div className="p-12 text-center text-xs text-slate-500">
                Loading event financial & attendance report...
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                  <div>
                    <span className="mono-num text-[11px] font-medium text-indigo-600">
                      {analyticsData.event.eventCode}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900">
                      {analyticsData.event.name} — Event Report & Ledger
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadSingleEventExcel(analyticsData.event)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Download Event Excel (.csv)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsData(null)}
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span>Tickets Sold vs Empty</span>
                        <Users className="w-4 h-4 text-indigo-600" />
                      </div>
                      <p className="text-xl font-semibold text-slate-900 mono-num">
                        {analyticsData.metrics.ticketsBooked}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          sold / {analyticsData.metrics.seatsEmpty} empty
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Waitlist reminders: {analyticsData.metrics.waitlistCount} user(s)
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span>Net Revenue Collected</span>
                        <IndianRupee className="w-4 h-4 text-emerald-600" />
                      </div>
                      <p className="text-xl font-semibold text-emerald-700 mono-num">
                        ₹{analyticsData.metrics.revenueCollected.toFixed(2)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 mono-num">
                        Promo discounts given: ₹{analyticsData.metrics.totalDiscounts.toFixed(2)}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span>Capacity Fill Rate</span>
                        <Percent className="w-4 h-4 text-sky-600" />
                      </div>
                      <p className="text-xl font-semibold text-slate-900 mono-num">
                        {analyticsData.metrics.fillRatePercent}%
                      </p>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-slate-900 rounded-full"
                          style={{ width: `${analyticsData.metrics.fillRatePercent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 mono-num">
                        {analyticsData.metrics.ticketsBooked} of {analyticsData.metrics.totalCapacity}{' '}
                        total seats
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-2.5">
                      Attendee & Coupon Ledger ({analyticsData.bookings.length})
                    </h4>
                    <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px]">
                            <th className="py-2.5 px-3.5 font-medium">Pass Ref</th>
                            <th className="py-2.5 px-3.5 font-medium">Attendee</th>
                            <th className="py-2.5 px-3.5 font-medium text-right">Tickets</th>
                            <th className="py-2.5 px-3.5 font-medium">Coupon Applied</th>
                            <th className="py-2.5 px-3.5 font-medium text-right">Paid</th>
                            <th className="py-2.5 px-3.5 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {analyticsData.bookings.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-slate-500">
                                No bookings recorded for this event yet.
                              </td>
                            </tr>
                          ) : (
                            analyticsData.bookings.map((b) => (
                              <tr key={b.id}>
                                <td className="py-2.5 px-3.5 mono-num font-semibold text-slate-800">
                                  {b.refCode}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <div className="font-medium text-slate-900">{b.attendeeName}</div>
                                  <div className="text-slate-500 text-[11px]">{b.attendeeEmail}</div>
                                </td>
                                <td className="py-2.5 px-3.5 text-right mono-num font-medium">
                                  {b.tickets}
                                </td>
                                <td className="py-2.5 px-3.5 mono-num">
                                  {b.couponCode !== '-' ? (
                                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[11px]">
                                      {b.couponCode} (-₹{b.discountAmount.toFixed(0)})
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5 text-right mono-num font-semibold">
                                  ₹{b.totalPrice.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                      b.status === 'CONFIRMED'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {b.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <EventFormModal
          existing={editingEvent}
          availableCategories={events.map((e) => e.category)}
          onClose={() => setModalOpen(false)}
          onSaved={loadAllAdminData}
        />
      )}
    </div>
  );
}