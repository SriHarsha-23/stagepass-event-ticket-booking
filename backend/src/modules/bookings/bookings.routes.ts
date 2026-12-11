import { Router, RequestHandler } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { BookingsController } from './bookings.controller.js';

const router = Router();
const controller = new BookingsController();

const asyncHandler =
  (fn: (req: any, res: any, next: any) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

router.use(authenticate);

router.get('/me', asyncHandler(controller.myBookings));
router.post('/:id/cancel', asyncHandler(controller.cancel));

export { router as bookingsRouter, controller as bookingsController };