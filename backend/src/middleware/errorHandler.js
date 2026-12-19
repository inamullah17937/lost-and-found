import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger, hashUserId } from '../utils/logger.js';

export const requestContext = (req, res, next) => {
  const reqId = req.get('X-Request-Id') || crypto.randomUUID();
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);

  const start = Date.now();
  res.on('finish', () => {
    logger.info('http_request', {
      requestId: reqId,
      userId: req.user ? hashUserId(req.user._id) : null,
      method: req.method,
      route: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Date.now() - start,
    });
  });
  next();
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.originalUrl} not found.`,
    },
  });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Mongoose duplicate key -> 409 CONFLICT
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A conflicting record already exists.',
      },
    });
  }

  // Mongoose validation error -> 400 VALIDATION_ERROR
  if (err.name === 'ValidationError') {
    const details = Object.entries(err.errors || {}).map(([field, e]) => ({
      field,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed.',
        details,
      },
    });
  }

  // Invalid JSON syntax -> 400
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body.',
      },
    });
  }

  // Body too large -> 413
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds maximum allowed size.',
      },
    });
  }

  const status = err.status || 500;
  const code = err.code || (status === 500 ? 'INTERNAL_ERROR' : 'ERROR');

  if (status >= 500) {
    logger.error('unhandled_error', {
      requestId: req.requestId,
      route: req.originalUrl,
      message: err.message,
      stack: err.stack,
    });
  }

  const message =
    status >= 500 && env.isProd
      ? 'An unexpected error occurred. Please try again later.'
      : err.message || 'An unexpected error occurred.';

  const body = {
    success: false,
    error: {
      code,
      message,
    },
  };
  if (err.details) {
    body.error.details = err.details;
  }

  return res.status(status).json(body);
};
