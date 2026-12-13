import { QRCodeSVG } from 'qrcode.react';
import { X, Download, MapPin, Calendar, Users, CheckCircle2, XCircle, Ticket } from 'lucide-react';
import { BookingItem } from '../types';
import { downloadPdfTicketPass } from '../utils/pdfTicket';

interface TicketQrModalProps {
  booking: BookingItem;
  attendeeName: string;
  onClose: () => void;
}

export function TicketQrModal({ booking, attendeeName, onClose }: TicketQrModalProps) {
  const refCode = booking.id.slice(0, 8).toUpperCase();
  const formattedDate = new Date(booking.event.eventDate).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  // Scannable payload containing complete ticket verification details
  const qrPayload = [
    `STAGEPASS ENTRY PASS`,
    `Ref: ${refCode}`,
    `Booking ID: ${booking.id}`,
    `Event: ${booking.event.name} (${booking.event.eventCode})`,
    `Venue: ${booking.event.venue}`,
    `Schedule: ${formattedDate}`,
    `Attendee: ${attendeeName}`,
    `Admit: ${booking.tickets} Ticket(s)`,
    `Paid: INR ${booking.totalPrice.toFixed(2)}`,
    `Status: ${booking.status}`
  ].join('\n');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden my-auto">
        {/* Top Dark Pass Header */}
        <div className="bg-slate-900 text-white p-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-semibold text-indigo-300 mb-1.5">
            <Ticket className="w-3.5 h-3.5" />
            <span>Digital Entry Pass · {booking.event.category}</span>
          </div>

          <h3 className="text-lg font-semibold leading-snug pr-8">{booking.event.name}</h3>

          <div className="mt-2.5 space-y-1 text-xs text-slate-300">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>{booking.event.venue}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>{formattedDate}</span>
            </div>
          </div>
        </div>

        {/* Scannable QR Code Section */}
        <div className="p-6 flex flex-col items-center text-center bg-slate-50/70 border-b border-dashed border-slate-300">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <QRCodeSVG
              value={qrPayload}
              size={184}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            Scan with any camera or venue scanner to inspect pass details
          </p>
          <span className="mt-1 mono-num text-xs font-bold tracking-widest text-slate-900 bg-white border border-slate-200 px-3 py-1 rounded-full">
            REF: {refCode}
          </span>
        </div>

        {/* Ticket Metadata Grid */}
        <div className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Attendee
              </span>
              <span className="font-semibold text-slate-900">{attendeeName}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Admit Count
              </span>
              <span className="mono-num font-semibold text-slate-900 inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                {booking.tickets} Ticket{booking.tickets > 1 ? 's' : ''}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Amount Paid
              </span>
              <span className="mono-num font-semibold text-slate-900">
                ₹{booking.totalPrice.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Gate Status
              </span>
              {booking.status === 'CONFIRMED' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  CONFIRMED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                  <XCircle className="w-3.5 h-3.5" />
                  CANCELLED
                </span>
              )}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => downloadPdfTicketPass(booking, attendeeName)}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}