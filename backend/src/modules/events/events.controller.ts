import { Request, Response } from 'express';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema
} from './events.schema.js';
import { EventsService } from './events.service.js';

export class EventsController {
  constructor(private readonly service = new EventsService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const data = createEventSchema.parse(req.body);
    const result = await this.service.createEvent(data);
    res.status(201).json(result);
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.service.listUpcomingEvents();
    res.status(200).json(result);
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const filters = searchEventsQuerySchema.parse(req.query);
    const result = await this.service.searchEvents(filters);
    res.status(200).json(result);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const data = updateEventSchema.parse(req.body);
    const result = await this.service.updateEvent(String(req.params.id), data);
    res.status(200).json(result);
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = addSeatsSchema.parse(req.body);
    const result = await this.service.addSeats(String(req.params.id), seats);
    res.status(200).json(result);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.deleteEvent(String(req.params.id));
    res.status(200).json(result);
  };

  adminOverview = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.service.getAdminOverview();
    res.status(200).json(result);
  };

  analytics = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getEventAnalytics(String(req.params.id));
    res.status(200).json(result);
  };

  exportSingleEventCsv = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getEventAnalytics(String(req.params.id));
    const { event, metrics, bookings } = data;

    const lines: string[] = [
      'EVENT SUMMARY REPORT',
      `Event Code,"${event.eventCode}"`,
      `Event Name,"${event.name.replace(/"/g, '""')}"`,
      `Venue,"${event.venue.replace(/"/g, '""')}"`,
      `Category,"${event.category}"`,
      `Event Date,"${new Date(event.eventDate).toISOString()}"`,
      `Ticket Price,${event.ticketPrice}`,
      `Tickets Booked,${metrics.ticketsBooked}`,
      `Seats Empty,${metrics.seatsEmpty}`,
      `Seat Fill Rate,${metrics.fillRatePercent}%`,
      `Revenue Collected,${metrics.revenueCollected}`,
      `Discounts Given,${metrics.totalDiscounts}`,
      `Waitlist Subscribers,${metrics.waitlistCount}`,
      '',
      'ATTENDEE BOOKINGS LEDGER',
      'Pass Reference,Booking ID,Attendee Name,Attendee Email,Tickets,Coupon Applied,Discount,Amount Paid,Status,Booked At'
    ];

    for (const b of bookings) {
      lines.push(
        `"${b.refCode}","${b.id}","${b.attendeeName.replace(/"/g, '""')}","${b.attendeeEmail}",${b.tickets},"${b.couponCode}",${b.discountAmount},${b.totalPrice},"${b.status}","${new Date(b.bookedAt).toISOString()}"`
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${event.eventCode}-report.csv"`);
    res.status(200).send(lines.join('\n'));
  };

  toggleNotify = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.toggleReminder(req.user!.userId, String(req.params.id));
    res.status(200).json(result);
  };

  myReminders = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getUserReminders(req.user!.userId);
    res.status(200).json(result);
  };
}