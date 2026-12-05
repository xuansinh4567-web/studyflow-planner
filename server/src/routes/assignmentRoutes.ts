import { Router } from 'express';
import {
  CreateAssignmentSchema,
  CreateSubtaskSchema,
  UpdateAssignmentSchema,
  UpdateSubtaskSchema,
} from '../contracts/schemas.js';
import type { StudyService } from '../services/studyService.js';
import { parseBody, parseIdParam, type AuthenticatedRequest } from './middleware.js';

export function createAssignmentRouter(studyService: StudyService) {
  const router = Router();

  router.get('/', async (req: AuthenticatedRequest, res) => {
    const assignments = await studyService.listRankedAssignments(req.user!.id);
    res.json({ assignments });
  });

  router.get('/stats', async (req: AuthenticatedRequest, res) => {
    const stats = await studyService.getDashboardStats(req.user!.id);
    res.json({ stats });
  });

  router.post('/', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateAssignmentSchema, req.body);
      const assignment = await studyService.createAssignment(req.user!.id, body);
      res.status(201).json({ assignment });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateAssignmentSchema, req.body);
      const assignment = await studyService.updateAssignment(req.user!.id, id, body);
      res.json({ assignment });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      await studyService.deleteAssignment(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/subtasks', async (req: AuthenticatedRequest, res, next) => {
    try {
      const assignmentId = parseIdParam(req.params.id);
      const body = parseBody(CreateSubtaskSchema, req.body);
      const subtask = await studyService.createSubtask(req.user!.id, assignmentId, body);
      res.status(201).json({ subtask });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/subtasks/:subtaskId', async (req: AuthenticatedRequest, res, next) => {
    try {
      const subtaskId = parseIdParam(req.params.subtaskId);
      const body = parseBody(UpdateSubtaskSchema, req.body);
      const subtask = await studyService.updateSubtask(req.user!.id, subtaskId, body);
      res.json({ subtask });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/subtasks/:subtaskId', async (req: AuthenticatedRequest, res, next) => {
    try {
      const subtaskId = parseIdParam(req.params.subtaskId);
      await studyService.deleteSubtask(req.user!.id, subtaskId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
