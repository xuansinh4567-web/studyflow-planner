import type { NextFunction, Request, Response } from 'express';
import { ZodError, type z } from 'zod';
import { AppError, Errors } from '../contracts/errors.js';
import type { AuthUser } from '../contracts/schemas.js';
import type { AuthService } from '../services/authService.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function createAuthMiddleware(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return next(Errors.unauthorized('Thiếu Authorization Bearer token'));
    }
    const token = header.slice(7).trim();
    req.user = authService.verifyToken(token);
    next();
  };
}

export function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw Errors.badRequest('Dữ liệu đầu vào không hợp lệ', result.error.flatten());
  }
  return result.data;
}

export function parseIdParam(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw Errors.badRequest('ID không hợp lệ');
  }
  return id;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', details: err.flatten() },
    });
  }
  console.error('[Unhandled Error]', err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống nội bộ' },
  });
}
