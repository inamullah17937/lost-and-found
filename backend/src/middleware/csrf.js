import { forbidden } from '../utils/AppError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Require custom X-Requested-With header on state-changing API requests (SEC-04).
 */
export const csrfProtection = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }
  const header = req.get('X-Requested-With');
  if (header !== 'XMLHttpRequest') {
    return next(forbidden('Missing required security header (X-Requested-With).'));
  }
  return next();
};
