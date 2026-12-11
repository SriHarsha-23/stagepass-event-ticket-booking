import { Request, Response } from 'express';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema
} from './events.schema.js';
import { EventsService } from './events.service.js';

export class EventsController {
  constructor(private readonly service = new EventsService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const data = createEventSchema.parse(req.body);
    const result = await this.service.createEvent(data);
    res.status(201).json(result);
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.service.listUpcomingEvents();
    res.status(200).json(result);
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const filters = searchEventsQuerySchema.parse(req.query);
    const result = await this.service.searchEvents(filters);
    res.status(200).json(result);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const data = updateEventSchema.parse(req.body);
    const result = await this.service.updateEvent(String(req.params.id), data);
    res.status(200).json(result);
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = addSeatsSchema.parse(req.body);
    const result = await this.service.addSeats(String(req.params.id), seats);
    res.status(200).json(result);
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.deleteEvent(String(req.params.id));
    res.status(200).json(result);
  };
}