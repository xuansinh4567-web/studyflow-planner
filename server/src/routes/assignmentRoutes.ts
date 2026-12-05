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

  router.get('/', (req: AuthenticatedRequest, res) => {
    const assignments = studyService.listRankedAssignments(req.user!.id);
    res.json({ assignments });
  });

  router.get('/stats', (req: AuthenticatedRequest, res) => {
    const stats = studyService.getDashboardStats(req.user!.id);
    res.json({ stats });
  });

  router.post('/', (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(CreateAssignmentSchema, req.body);
      const assignment = studyService.createAssignment(req.user!.id, body);
      res.status(201).json({ assignment });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(UpdateAssignmentSchema, req.body);
      const assignment = studyService.updateAssignment(req.user!.id, id, body);
      res.json({ assignment });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      studyService.deleteAssignment(req.user!.id, id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/subtasks', (req: AuthenticatedRequest, res, next) => {
    try {
      const assignmentId = parseIdParam(req.params.id);
      const body = parseBody(CreateSubtaskSchema, req.body);
      const subtask = studyService.createSubtask(req.user!.id, assignmentId, body);
      res.status(201).json({ subtask });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/subtasks/:subtaskId', (req: AuthenticatedRequest, res, next) => {
    try {
      const subtaskId = parseIdParam(req.params.subtaskId);
      const body = parseBody(UpdateSubtaskSchema, req.body);
      const subtask = studyService.updateSubtask(req.user!.id, subtaskId, body);
      res.json({ subtask });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/subtasks/:subtaskId', (req: AuthenticatedRequest, res, next) => {
    try {
      const subtaskId = parseIdParam(req.params.subtaskId);
      studyService.deleteSubtask(req.user!.id, subtaskId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
