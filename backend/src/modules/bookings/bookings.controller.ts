import { Request, Response } from 'express';
import { createBookingSchema } from './bookings.schema.js';
import { BookingsService } from './bookings.service.js';

export class BookingsController {
  constructor(private readonly service = new BookingsService()) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const { tickets, couponCode } = createBookingSchema.parse(req.body);
    const result = await this.service.bookTickets(
      req.user!.userId,
      String(req.params.id),
      tickets,
      couponCode
    );
    res.status(201).json(result);
  };

  myBookings = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getUserBookings(req.user!.userId);
    res.status(200).json(result);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.cancelBooking(req.user!.userId, String(req.params.id));
    res.status(200).json(result);
  };
}