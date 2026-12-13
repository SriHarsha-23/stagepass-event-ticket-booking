import { z } from 'zod';

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(30).toUpperCase(),
  name: z.string().trim().min(2, 'Event name is required').max(120),
  venue: z.string().trim().min(2, 'Venue is required').max(120),
  category: z.string().trim().min(2, 'Category is required').max(50).toLowerCase(),
  eventDate: z.coerce.date({ invalid_type_error: 'Invalid event date and time' }),
  bookingOpensAt: z.coerce.date().nullable().optional(),
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z.number().int('Seats must be a whole number').min(0, 'Seats cannot be negative'),
  breakevenTarget: z.coerce.number().min(0).optional().default(0),
  imageUrl: z.string().trim().url().nullable().optional()
});

export const updateEventSchema = z.object({
  eventCode: z.string().trim().min(2).max(30).toUpperCase().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  venue: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(50).toLowerCase().optional(),
  eventDate: z.coerce.date().optional(),
  bookingOpensAt: z.coerce.date().nullable().optional(),
  ticketPrice: z.coerce.number().min(0).optional(),
  seatsAvailable: z.number().int().min(0).optional(),
  breakevenTarget: z.coerce.number().min(0).optional(),
  imageUrl: z.string().trim().url().nullable().optional()
});

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Must add at least 1 seat')
});

export const searchEventsQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional()
});