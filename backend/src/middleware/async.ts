import { Router, type NextFunction, type Request, type Response } from 'express';

type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

// Express 4 does not catch rejected promises from async handlers: an exception
// (e.g. a ZodError) becomes an unhandled rejection and crashes the process.
// Wrap every route handler so errors reach the error-handling middleware.
const wrap = (fn: unknown): unknown => {
  if (typeof fn !== 'function' || fn.length === 4) return fn; // leave error handlers alone
  const handler = fn as Handler;
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};

export function safeRouter(): Router {
  const router = Router();
  for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const original = (router as any)[method].bind(router);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (router as any)[method] = (path: unknown, ...handlers: unknown[]) => original(path, ...handlers.map(wrap));
  }
  return router;
}
