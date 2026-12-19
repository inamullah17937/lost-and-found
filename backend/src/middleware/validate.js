import { badRequest } from '../utils/AppError.js';
import { hasNoSqlOperator } from '../utils/sanitize.js';

/**
 * Reject NoSQL operators ($gt, $ne, dotted paths) in query/body (FR-SRC-10, SEC-06).
 */
export const rejectNoSqlOperators = (req, res, next) => {
  if (hasNoSqlOperator(req.query) || hasNoSqlOperator(req.body)) {
    return next(badRequest('Invalid query or request parameters.'));
  }
  return next();
};

/**
 * Validate request body with a Zod schema, stripping/rejecting unknown keys per SRS 7.12.
 */
export const validateBody = (schema, sourceGetter = (req) => req.body) => (req, res, next) => {
  const raw = sourceGetter(req);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return next(badRequest('Please correct the highlighted fields.', details));
  }
  req.validatedBody = parsed.data;
  return next();
};

export const requireObjectIdParam = (paramName = 'id') => (req, res, next) => {
  const val = req.params[paramName];
  if (!/^[0-9a-fA-F]{24}$/.test(val || '')) {
    return next(badRequest(`Invalid ${paramName} parameter.`));
  }
  return next();
};
