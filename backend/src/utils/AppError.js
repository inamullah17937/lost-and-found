/**
 * Application error with standardized SRS error code and optional field details.
 */
export class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export const badRequest = (message, details = null) =>
  new AppError(400, 'VALIDATION_ERROR', message, details);

export const unauthorized = (message = 'Authentication required.') =>
  new AppError(401, 'UNAUTHENTICATED', message);

export const forbidden = (message = 'You do not have permission to perform this action.') =>
  new AppError(403, 'FORBIDDEN', message);

export const accountSuspended = (message = 'Your account has been suspended. Please contact support.') =>
  new AppError(403, 'ACCOUNT_SUSPENDED', message);

export const notFoundError = (message = 'Resource not found.') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message = 'Action conflicts with current resource state.') =>
  new AppError(409, 'CONFLICT', message);

export const payloadTooLarge = (message = 'Payload or uploaded file exceeds size limit.') =>
  new AppError(413, 'PAYLOAD_TOO_LARGE', message);

export const unsupportedMedia = (message = 'Unsupported file type.') =>
  new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', message);

export const rateLimited = (message = 'Too many requests. Please try again later.') =>
  new AppError(429, 'RATE_LIMITED', message);
