import { Router, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/auth.middleware.js';
import { env } from '../../config/env.js';
import { AuthController } from './auth.controller.js';

const router = Router();
const controller = new AuthController();

const asyncHandler =
  (fn: (req: any, res: any, next: any) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication requests, please try again later.' }
});

router.post('/register', authLimiter, asyncHandler(controller.register));
router.post('/login', authLimiter, asyncHandler(controller.login));
router.post('/otp/request', authLimiter, asyncHandler(controller.requestOtp));
router.post('/otp/verify', authLimiter, asyncHandler(controller.verifyOtp));
router.post('/forgot-password', authLimiter, asyncHandler(controller.forgotPassword));
router.post('/reset-password', authLimiter, asyncHandler(controller.resetPassword));
router.post('/google', authLimiter, asyncHandler(controller.googleAuth));
router.get('/me', authenticate, asyncHandler(controller.me));

export { router as authRouter };