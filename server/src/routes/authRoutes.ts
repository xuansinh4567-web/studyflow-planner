import { Router } from 'express';
import { z } from 'zod';
import { LoginSchema, RegisterSchema } from '../contracts/schemas.js';
import type { AuthService } from '../services/authService.js';
import { createAuthMiddleware, parseBody, type AuthenticatedRequest } from './middleware.js';

const GoogleLoginSchema = z.object({
  idToken: z.string().min(20, 'Google ID token không hợp lệ'),
});

export function createAuthRouter(authService: AuthService) {
  const router = Router();
  const requireAuth = createAuthMiddleware(authService);

  router.get('/google/config', async (_req, res) => {
    const clientId = authService.getGoogleClientId();
    res.json({ enabled: Boolean(clientId), clientId: clientId || null });
  });

  router.post('/google', async (req, res, next) => {
    try {
      const body = parseBody(GoogleLoginSchema, req.body);
      const data = await authService.loginWithGoogle(body.idToken);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/register', async (req, res, next) => {
    try {
      const body = parseBody(RegisterSchema, req.body);
      const data = await authService.register(body);
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const body = parseBody(LoginSchema, req.body);
      const data = await authService.login(body);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  return router;
}
