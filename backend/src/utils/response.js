/**
 * Send standard SRS Section 3.5.1 success envelope.
 */
export const sendSuccess = (res, data = null, meta = null, statusCode = 200) => {
  const payload = { success: true, data };
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

/**
 * Compute pagination parameters clamped to SRS limits.
 */
export const parsePagination = (query, { defaultLimit = 12, minLimit = 1, maxLimit = 48 } = {}) => {
  const page = Math.max(1, parseInt(query?.page || '1', 10) || 1);
  const rawLimit = parseInt(query?.limit || String(defaultLimit), 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(minLimit, rawLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const buildMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit) || 0,
});
