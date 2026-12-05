import { Router } from 'express';
import {
  CreateAvailabilitySlotSchema,
  CreateFixedScheduleSchema,
  UpdateSessionStatusSchema,
} from '../contracts/schemas.js';
import type { ScheduleService } from '../services/scheduleService.js';
import { parseBody, parseIdParam, type AuthenticatedRequest } from './middleware.js';

export function createScheduleRouter(scheduleService: ScheduleService) {
  const router = Router();

  router.get('/week', (req: AuthenticatedRequest, res) => {
    const view = scheduleService.getWeekView(req.user!.id, req.query.weekStart);
    res.json(view);
  });

  router.post('/fixed', (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateFixedScheduleSchema, req.body);
      const fixed = scheduleService.createFixed(req.user!.id, body);
      res.status(201).json({ fixed });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/fixed/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      scheduleService.deleteFixed(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/availability', (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateAvailabilitySlotSchema, req.body);
      const slot = scheduleService.createAvailability(req.user!.id, body);
      res.status(201).json({ slot });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/availability/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      scheduleService.deleteAvailability(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.patch('/sessions/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateSessionStatusSchema, req.body);
      const session = scheduleService.updateSessionStatus(req.user!.id, id, body.status);
      res.json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/sessions/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      scheduleService.deleteSession(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
