import { Router } from 'express';
import { CreateCourseSchema, UpdateCourseSchema } from '../contracts/schemas.js';
import type { StudyService } from '../services/studyService.js';
import { parseBody, parseIdParam, type AuthenticatedRequest } from './middleware.js';

export function createCourseRouter(studyService: StudyService) {
  const router = Router();

  router.get('/', async (req: AuthenticatedRequest, res) => {
    const courses = await studyService.listCourses(req.user!.id);
    res.json({ courses });
  });

  router.post('/', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateCourseSchema, req.body);
      const course = await studyService.createCourse(req.user!.id, body);
      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateCourseSchema, req.body);
      const course = await studyService.updateCourse(req.user!.id, id, body);
      res.json({ course });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      await studyService.deleteCourse(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
