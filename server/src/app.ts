import cors from 'cors';
import express from 'express';
import { createDatabase, type SqliteDb } from './config/db.js';
import { env } from './config/env.js';
import { DemoSeedBodySchema } from './contracts/schemas.js';
import { AssignmentRepo } from './repos/assignmentRepo.js';
import { CourseRepo } from './repos/courseRepo.js';
import { ProposalRepo } from './repos/proposalRepo.js';
import { ScheduleRepo } from './repos/scheduleRepo.js';
import { TraceRepo } from './repos/traceRepo.js';
import { UserRepo } from './repos/userRepo.js';
import { createAiRouter } from './routes/aiRoutes.js';
import { createAssignmentRouter } from './routes/assignmentRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createCourseRouter } from './routes/courseRoutes.js';
import { createAuthMiddleware, errorHandler, parseBody, type AuthenticatedRequest } from './routes/middleware.js';
import { createScheduleRouter } from './routes/scheduleRoutes.js';
import { AiService, buildEnvLlmCaller, type LlmCaller } from './services/aiService.js';
import { AuthService, type GoogleTokenVerifier } from './services/authService.js';
import { DemoSeedService } from './services/demoSeedService.js';
import { HitlService } from './services/hitlService.js';
import { ScheduleService } from './services/scheduleService.js';
import { StudyService } from './services/studyService.js';

export interface AppOptions {
  jwtSecret: string;
  geminiApiKey?: string;
  geminiModel?: string;
  openaiApiKey?: string;
  openaiModel?: string;
  googleClientId?: string;
  verifyGoogle?: GoogleTokenVerifier;
  llmCaller?: LlmCaller | null;
}

export function createApp(db: SqliteDb, options: AppOptions) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasTursoUrl: Boolean(process.env.TURSO_DATABASE_URL),
      hasTursoToken: Boolean(process.env.TURSO_AUTH_TOKEN),
      hasGoogleClientId: Boolean(options.googleClientId),
      hasGeminiKey: Boolean(options.geminiApiKey),
    });
  });

  app.get('/api/auth/google/config', (_req, res) => {
    const clientId = options.googleClientId ?? '';
    res.json({ enabled: Boolean(clientId), clientId: clientId || null });
  });

  app.use(async (_req, _res, next) => {
    try {
      await db.ensureSchema();
      next();
    } catch (err) {
      next(err);
    }
  });

  const userRepo = new UserRepo(db);
  const courseRepo = new CourseRepo(db);
  const assignmentRepo = new AssignmentRepo(db);
  const scheduleRepo = new ScheduleRepo(db);
  const proposalRepo = new ProposalRepo(db);
  const traceRepo = new TraceRepo(db);

  const authService = new AuthService(
    userRepo,
    options.jwtSecret,
    options.googleClientId ?? '',
    options.verifyGoogle
  );
  const studyService = new StudyService(courseRepo, assignmentRepo);
  const scheduleService = new ScheduleService(db, scheduleRepo, courseRepo);
  const demoSeedService = new DemoSeedService(db, courseRepo, assignmentRepo, scheduleRepo);
  const llmCaller =
    options.llmCaller !== undefined
      ? options.llmCaller
      : buildEnvLlmCaller({
          geminiApiKey: options.geminiApiKey,
          geminiModel: options.geminiModel,
          openaiApiKey: options.openaiApiKey,
          openaiModel: options.openaiModel,
        });

  const aiService = new AiService(
    assignmentRepo,
    courseRepo,
    scheduleRepo,
    proposalRepo,
    traceRepo,
    llmCaller
  );
  const hitlService = new HitlService(db, proposalRepo, assignmentRepo, scheduleRepo);

  const requireAuth = createAuthMiddleware(authService);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiProvider: llmCaller ? llmCaller.providerName : 'deterministic-fallback',
      aiModel: llmCaller ? llmCaller.modelName : 'rule-based-v1',
    });
  });

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/courses', requireAuth, createCourseRouter(studyService));
  app.use('/api/assignments', requireAuth, createAssignmentRouter(studyService));
  app.use('/api/schedules', requireAuth, createScheduleRouter(scheduleService));
  app.use('/api/ai', requireAuth, createAiRouter(aiService, hitlService));

  app.post('/api/demo/seed', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = parseBody(DemoSeedBodySchema, req.body ?? {});
      const summary = await demoSeedService.seedForUser(req.user!.id, body.replaceExisting);
      res.status(201).json({ seeded: summary });
    } catch (err) {
      next(err);
    }
  });

  app.use(errorHandler);
  return app;
}

const defaultApp = process.env.VERCEL
  ? createApp(
      createDatabase(env.TURSO_DATABASE_URL || env.DB_PATH, env.TURSO_AUTH_TOKEN || undefined),
      {
        jwtSecret: env.JWT_SECRET,
        geminiApiKey: env.GEMINI_API_KEY,
        geminiModel: env.GEMINI_MODEL,
        openaiApiKey: env.OPENAI_API_KEY,
        openaiModel: env.OPENAI_MODEL,
        googleClientId: env.GOOGLE_CLIENT_ID,
      }
    )
  : undefined;

export default defaultApp;
