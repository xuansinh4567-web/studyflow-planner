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

  router.get('/week', async (req: AuthenticatedRequest, res) => {
    const view = await scheduleService.getWeekView(req.user!.id, req.query.weekStart);
    res.json(view);
  });

  router.post('/fixed', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateFixedScheduleSchema, req.body);
      const fixed = await scheduleService.createFixed(req.user!.id, body);
      res.status(201).json({ fixed });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/fixed/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      await scheduleService.deleteFixed(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/availability', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateAvailabilitySlotSchema, req.body);
      const slot = await scheduleService.createAvailability(req.user!.id, body);
      res.status(201).json({ slot });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/availability/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      await scheduleService.deleteAvailability(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.patch('/sessions/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateSessionStatusSchema, req.body);
      const session = await scheduleService.updateSessionStatus(req.user!.id, id, body.status);
      res.json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/sessions/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      await scheduleService.deleteSession(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
