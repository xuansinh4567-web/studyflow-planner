import { Router } from 'express';
import {
  AiBreakdownRequestSchema,
  AiWeeklyPlanRequestSchema,
  ApproveProposalSchema,
} from '../contracts/schemas.js';
import type { AiService } from '../services/aiService.js';
import type { HitlService } from '../services/hitlService.js';
import { parseBody, parseIdParam, type AuthenticatedRequest } from './middleware.js';

export function createAiRouter(aiService: AiService, hitlService: HitlService) {
  const router = Router();

  router.post('/breakdown', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(AiBreakdownRequestSchema, req.body);
      const { proposal, trace } = await aiService.proposeBreakdown(req.user!.id, body.assignmentId);
      res.status(201).json({
        proposal: {
          ...proposal,
          payload: JSON.parse(proposal.payload_json),
        },
        trace,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/weekly-plan', async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(AiWeeklyPlanRequestSchema, req.body);
      const { proposal, trace } = await aiService.proposeWeeklyPlan(req.user!.id, body.weekStart);
      res.status(201).json({
        proposal: {
          ...proposal,
          payload: JSON.parse(proposal.payload_json),
        },
        trace,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/proposals/pending', (req: AuthenticatedRequest, res) => {
    const proposals = hitlService.listPending(req.user!.id);
    res.json({ proposals });
  });

  router.post('/proposals/:id/approve', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const body = parseBody(ApproveProposalSchema, req.body);
      const result = hitlService.approve(
        req.user!.id,
        id,
        body.payloadSha256,
        body.selectedIndices
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/proposals/:id/reject', (req: AuthenticatedRequest, res, next) => {
    try {
      const id = parseIdParam(req.params.id);
      const result = hitlService.reject(req.user!.id, id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/traces', (req: AuthenticatedRequest, res) => {
    const traces = aiService.listTraces(req.user!.id);
    res.json({ traces });
  });

  return router;
}
