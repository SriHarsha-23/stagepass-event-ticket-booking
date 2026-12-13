import { z } from 'zod';

export const createBookingSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a number' })
    .int('Tickets must be a whole number')
    .min(1, 'Must book at least 1 ticket'),
  couponCode: z.string().trim().toUpperCase().optional()
});