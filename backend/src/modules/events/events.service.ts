import { Event } from '@prisma/client';
import { AppError } from '../../utils/errors.js';
import { EventSearchFilters, EventsRepository } from './events.repository.js';

export class EventsService {
  constructor(private readonly repo = new EventsRepository()) {}

  private formatEvent(event: Event) {
    return {
      ...event,
      ticketPrice: Number(event.ticketPrice)
    };
  }

  async createEvent(input: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: Date;
    ticketPrice: number;
    seatsAvailable: number;
  }) {
    const existing = await this.repo.findByEventCode(input.eventCode);
    if (existing) {
      throw new AppError(`Event code '${input.eventCode}' already exists`, 409);
    }

    const event = await this.repo.create(input);
    return { event: this.formatEvent(event) };
  }

  async listUpcomingEvents() {
    const events = await this.repo.findUpcoming(new Date());
    return { events: events.map((e) => this.formatEvent(e)) };
  }

  async searchEvents(filters: EventSearchFilters) {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new AppError('minPrice cannot be greater than maxPrice', 400);
    }

    const events = await this.repo.searchUpcoming(new Date(), filters);
    return { events: events.map((e) => this.formatEvent(e)) };
  }

  async updateEvent(
    id: string,
    input: {
      eventCode?: string;
      name?: string;
      venue?: string;
      category?: string;
      eventDate?: Date;
      ticketPrice?: number;
      seatsAvailable?: number;
    }
  ) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const collision = await this.repo.findByEventCode(input.eventCode);
      if (collision) {
        throw new AppError(`Event code '${input.eventCode}' already exists`, 409);
      }
    }

    const updated = await this.repo.update(id, input);
    return { event: this.formatEvent(updated) };
  }

  async addSeats(id: string, seats: number) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const updated = await this.repo.incrementSeats(id, seats);
    return { event: this.formatEvent(updated) };
  }

  async deleteEvent(id: string) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const bookingCount = await this.repo.countBookings(id);
    if (bookingCount > 0) {
      throw new AppError('Cannot delete an event that has existing booking records', 409);
    }

    await this.repo.delete(id);
    return { message: 'Event deleted successfully' };
  }
}