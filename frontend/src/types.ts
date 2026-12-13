export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  provider?: 'LOCAL' | 'GOOGLE';
  isVerified?: boolean;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  bookingOpensAt?: string | null;
  ticketPrice: number;
  seatsAvailable: number;
  breakevenTarget?: number;
  imageUrl?: string | null;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  couponCode?: string | null;
  discountAmount?: number;
  bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED';
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
  };
}

export interface CouponItem {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FLAT';
  discountValue: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string | null;
}