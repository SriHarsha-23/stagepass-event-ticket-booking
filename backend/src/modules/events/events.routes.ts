import { Router, RequestHandler } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth.middleware.js';
import { EventsController } from './events.controller.js';

const router = Router();
const controller = new EventsController();

const asyncHandler =
  (fn: (req: any, res: any, next: any) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// All event endpoints are protected
router.use(authenticate);

router.get('/', asyncHandler(controller.list));
router.get('/search', asyncHandler(controller.search));
router.post('/', requireAdmin, asyncHandler(controller.create));
router.put('/:id', requireAdmin, asyncHandler(controller.update));
router.delete('/:id', requireAdmin, asyncHandler(controller.remove));
router.post('/:id/add-seats', requireAdmin, asyncHandler(controller.addSeats));

export { router as eventsRouter };