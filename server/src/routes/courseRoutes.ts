import { Router } from 'express';
import { CreateCourseSchema, UpdateCourseSchema } from '../contracts/schemas.js';
import type { StudyService } from '../services/studyService.js';
import { parseBody, parseIdParam, type AuthenticatedRequest } from './middleware.js';

export function createCourseRouter(studyService: StudyService) {
  const router = Router();

  router.get('/', (req: AuthenticatedRequest, res) => {
    const courses = studyService.listCourses(req.user!.id);
    res.json({ courses });
  });

  router.post('/', (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateCourseSchema, req.body);
      const course = studyService.createCourse(req.user!.id, body);
      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateCourseSchema, req.body);
      const course = studyService.updateCourse(req.user!.id, id, body);
      res.json({ course });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      studyService.deleteCourse(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
