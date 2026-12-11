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
  ticketPrice: number;
  seatsAvailable: number;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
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