import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Building2,
  Tag,
  Check,
  Download,
  MapPin,
  Calendar as CalendarIcon,
  ShieldCheck
} from 'lucide-react';
import { BookingItem, EventItem } from '../types';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getEventCover } from '../pages/EventsPage';
import { downloadPdfTicketPass } from '../utils/pdfTicket';

interface BookModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => void;
}

type PaymentMethod = 'upi' | 'card' | 'netbanking';

export function BookModal({ event, onClose, onSuccess }: BookModalProps) {
  const { token, user } = useAuth();
  const [tickets, setTickets] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState('harsha@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8891');

  // Promo Coupon State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Payment & Success State
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  const subtotal = Number((event.ticketPrice * tickets).toFixed(2));
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const finalTotal = Number((subtotal - discount).toFixed(2));

  const handleQuantityChange = (nextQty: number) => {
    const clamped = Math.min(event.seatsAvailable, Math.max(1, nextQty));
    setTickets(clamped);
    // Reset coupon if quantity changes so percentage discounts recalculate cleanly
    if (appliedCoupon) {
      setAppliedCoupon(null);
      setCouponError('Quantity changed — please re-apply promo code.');
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponError(null);

    try {
      const res = await apiRequest<{
        code: string;
        discountAmount: number;
      }>(
        '/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code, subtotal })
        },
        token
      );
      setAppliedCoupon({ code: res.code, discountAmount: res.discountAmount });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid promo code');
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePayAndConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ booking: BookingItem }>(
        `/events/${event.id}/book`,
        {
          method: 'POST',
          body: JSON.stringify({
            tickets,
            ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {})
          })
        },
        token
      );
      setConfirmedBooking(res.booking);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment or booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Razorpay-style Payment Success Confirmation Screen
  if (confirmedBooking) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-7 shadow-2xl text-center space-y-5">
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center ring-8 ring-emerald-50 animate-[pulse_1.5s_ease-in-out_1]">
            <div className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-700">
              Payment Successful
            </span>
            <h3 className="text-xl font-semibold text-slate-900">
              ₹{confirmedBooking.totalPrice.toFixed(2)} Paid
            </h3>
            <p className="text-xs text-slate-500">
              Booking Ref:{' '}
              <span className="mono-num font-semibold text-slate-800">
                {confirmedBooking.id.slice(0, 8).toUpperCase()}
              </span>
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Event</span>
              <span className="font-semibold text-slate-900 text-right max-w-[220px] truncate">
                {confirmedBooking.event.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tickets Reserved</span>
              <span className="mono-num font-semibold text-slate-900">
                {confirmedBooking.tickets} Seat(s)
              </span>
            </div>
            {confirmedBooking.couponCode && (
              <div className="flex justify-between text-emerald-700">
                <span>Promo ({confirmedBooking.couponCode})</span>
                <span className="mono-num">
                  -₹{Number(confirmedBooking.discountAmount || 0).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Attendee</span>
              <span className="font-medium text-slate-800">{user?.name}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => downloadPdfTicketPass(confirmedBooking, user?.name || 'Guest')}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF Pass</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Split-Screen Checkout Modal (Left: Event & Order Summary | Right: Coupon & Payment)
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-semibold text-slate-900">
              StagePass Instant Checkout
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* LEFT COLUMN: Event Summary & Ticket Quantity */}
          <div className="md:col-span-5 bg-slate-50/90 p-6 border-b md:border-b-0 md:border-r border-slate-200/80 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="relative h-36 rounded-2xl overflow-hidden border border-slate-200">
                <img
                  src={getEventCover(event)}
                  alt={event.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 left-3 text-[10px] uppercase tracking-wider font-semibold bg-white/90 text-slate-900 px-2.5 py-0.5 rounded-full">
                  {event.category}
                </span>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-base leading-snug">
                  {event.name}
                </h3>
                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{event.venue}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      {new Date(event.eventDate).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ticket Quantity Selector */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">Select Seats</label>
                  <span className="text-[11px] text-slate-500 mono-num">
                    {event.seatsAvailable} available
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4]
                    .filter((n) => n <= event.seatsAvailable)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleQuantityChange(n)}
                        className={`w-9 h-9 rounded-xl text-xs font-semibold mono-num border transition-colors cursor-pointer ${
                          tickets === n
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  <input
                    type="number"
                    min={1}
                    max={event.seatsAvailable}
                    step={1}
                    value={tickets}
                    onChange={(e) => handleQuantityChange(parseInt(e.target.value || '1', 10))}
                    className="w-16 h-9 px-2 text-xs bg-white border border-slate-200 rounded-xl mono-num text-center focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Price Breakdown Box */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>
                  ₹{event.ticketPrice.toFixed(2)} × {tickets} ticket{tickets > 1 ? 's' : ''}
                </span>
                <span className="mono-num">₹{subtotal.toFixed(2)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span className="mono-num">-₹{discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Booking Fee</span>
                <span className="mono-num text-emerald-600">FREE</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 text-sm font-semibold text-slate-900">
                <span>Amount Payable</span>
                <span className="mono-num">₹{finalTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Promo Code + Payment Gateway */}
          <form onSubmit={handlePayAndConfirm} className="md:col-span-7 p-6 space-y-5">
            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
                {error}
              </div>
            )}

            {/* Promo Coupon Section */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Have a Promo Coupon?
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Enter coupon code (e.g. LAUNCH20)"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl uppercase mono-num focus:outline-none focus:border-slate-900"
                  />
                </div>
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl cursor-pointer"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={couponLoading || !couponInput.trim()}
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-xl cursor-pointer"
                  >
                    {couponLoading ? 'Checking...' : 'Apply'}
                  </button>
                )}
              </div>
              {couponError && <p className="text-[11px] text-red-600 mt-1">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-[11px] text-emerald-700 font-medium mt-1">
                  Code {appliedCoupon.code} applied! You saved ₹{discount.toFixed(2)}.
                </p>
              )}
            </div>

            {/* Payment Method Tabs */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Select Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                    paymentMethod === 'upi'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>UPI Instant</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                    paymentMethod === 'card'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Credit / Debit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('netbanking')}
                  className={`p-3 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                    paymentMethod === 'netbanking'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>NetBanking</span>
                </button>
              </div>
            </div>

            {/* Payment Details Input */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
              {paymentMethod === 'upi' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    UPI ID / VPA
                  </label>
                  <input
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900"
                  />
                </div>
              )}

              {paymentMethod === 'card' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Card Number
                    </label>
                    <input
                      type="text"
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl mono-num focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      defaultValue="09/29"
                      className="px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl mono-num"
                    />
                    <input
                      type="password"
                      defaultValue="123"
                      className="px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl mono-num"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'netbanking' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Bank
                  </label>
                  <select className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl">
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>State Bank of India</option>
                    <option>Axis Bank</option>
                  </select>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || tickets < 1 || tickets > event.seatsAvailable}
              className="w-full py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Processing Payment...' : `Pay ₹${finalTotal.toFixed(2)} & Confirm`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}