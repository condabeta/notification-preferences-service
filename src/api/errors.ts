import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import type { Logger } from '../infrastructure/logging/logger';

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function makeErrorMiddleware(logger: Logger) {
  return function errorMiddleware(
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ): void {
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'validation_error', issues: err.issues });
      return;
    }
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err instanceof Error) {
      logger.error({ err: { message: err.message, stack: err.stack } }, 'unhandled error');
      res.status(500).json({ error: 'internal_server_error', message: err.message });
      return;
    }
    logger.error({ err }, 'unknown error');
    res.status(500).json({ error: 'internal_server_error' });
  };
}
