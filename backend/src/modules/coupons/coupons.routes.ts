import { Router, Request, Response, RequestHandler } from 'express';
import { DiscountType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireAdmin } from '../../middleware/auth.middleware.js';
import { AppError } from '../../utils/errors.js';

const router = Router();

const asyncHandler =
  (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

const createCouponSchema = z.object({
  code: z.string().trim().min(3, 'Code must be at least 3 characters').max(25).toUpperCase(),
  discountType: z.nativeEnum(DiscountType).default(DiscountType.PERCENTAGE),
  discountValue: z.coerce.number().positive('Discount value must be greater than 0'),
  maxUses: z.number().int().min(1).default(100),
  expiresAt: z.coerce.date().nullable().optional()
});

const validateCouponSchema = z.object({
  code: z.string().trim().min(1).toUpperCase(),
  subtotal: z.coerce.number().min(0)
});

router.use(authenticate);

// Admin: List all coupons
router.get(
  '/',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    res.status(200).json({
      coupons: coupons.map((c) => ({ ...c, discountValue: Number(c.discountValue) }))
    });
  })
);

// Admin: Create a coupon
router.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = createCouponSchema.parse(req.body);
    if (data.discountType === DiscountType.PERCENTAGE && data.discountValue > 100) {
      throw new AppError('Percentage discount cannot exceed 100%', 400);
    }

    const existing = await prisma.coupon.findUnique({ where: { code: data.code } });
    if (existing) {
      throw new AppError(`Coupon code '${data.code}' already exists`, 409);
    }

    const coupon = await prisma.coupon.create({ data });
    res.status(201).json({
      coupon: { ...coupon, discountValue: Number(coupon.discountValue) }
    });
  })
);

// Admin: Delete a coupon
router.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Coupon not found', 404);
    }
    await prisma.coupon.delete({ where: { id } });
    res.status(200).json({ message: 'Coupon deleted' });
  })
);

// User: Validate coupon at checkout
router.post(
  '/validate',
  asyncHandler(async (req, res) => {
    const { code, subtotal } = validateCouponSchema.parse(req.body);
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon || !coupon.isActive) {
      throw new AppError('Invalid or inactive promo code', 400);
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
      throw new AppError('This promo code has expired', 400);
    }
    if (coupon.usedCount >= coupon.maxUses) {
      throw new AppError('This promo code has reached its redemption limit', 400);
    }

    const val = Number(coupon.discountValue);
    const rawDiscount =
      coupon.discountType === DiscountType.PERCENTAGE ? (subtotal * val) / 100 : val;
    const discountAmount = Math.min(subtotal, Number(rawDiscount.toFixed(2)));
    const finalTotal = Number((subtotal - discountAmount).toFixed(2));

    res.status(200).json({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: val,
      discountAmount,
      finalTotal
    });
  })
);

export { router as couponsRouter };