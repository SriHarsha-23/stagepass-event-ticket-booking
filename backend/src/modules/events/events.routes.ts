import { Router, RequestHandler } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth.middleware.js';
import { EventsController } from './events.controller.js';
import { bookingsController } from '../bookings/bookings.routes.js';

const router = Router();
const controller = new EventsController();

const asyncHandler =
  (fn: (req: any, res: any, next: any) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

router.use(authenticate);

router.get('/', asyncHandler(controller.list));
router.get('/search', asyncHandler(controller.search));
router.get('/reminders/me', asyncHandler(controller.myReminders));
router.get('/admin/overview', requireAdmin, asyncHandler(controller.adminOverview));
router.post('/:id/notify', asyncHandler(controller.toggleNotify));
router.get('/:id/analytics', requireAdmin, asyncHandler(controller.analytics));
router.get('/:id/export', requireAdmin, asyncHandler(controller.exportSingleEventCsv));
router.post('/', requireAdmin, asyncHandler(controller.create));
router.put('/:id', requireAdmin, asyncHandler(controller.update));
router.delete('/:id', requireAdmin, asyncHandler(controller.remove));
router.post('/:id/add-seats', requireAdmin, asyncHandler(controller.addSeats));
router.post('/:id/book', asyncHandler(bookingsController.book));

export { router as eventsRouter };