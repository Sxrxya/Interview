import type { RequestHandler } from 'express';
import { AppError } from '../utils/errors.ts';

/**
 * The app has no sign-in, so this is what stops other websites from writing through a colleague's
 * browser: a page on another origin cannot add a custom header without passing CORS preflight.
 */
export const requireAppHeader: RequestHandler = (req, _res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('x-requested-with') !== 'voltare') {
    throw new AppError(403, 'FORBIDDEN', 'This request did not come from the VOLTARE app.');
  }
  next();
};
