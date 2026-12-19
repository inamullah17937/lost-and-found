import { utilityService } from '../services/utilityService.js';
import { sendSuccess } from '../utils/response.js';

export const getCategories = async (req, res, next) => {
  try {
    const cats = await utilityService.listActiveCategories();
    return sendSuccess(res, cats);
  } catch (err) {
    return next(err);
  }
};

export const submitContact = async (req, res, next) => {
  try {
    const result = await utilityService.submitContact(req.validatedBody);
    return sendSuccess(res, result, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const healthCheck = (req, res) => {
  const health = utilityService.getHealth();
  const status = health.db === 'up' ? 200 : 503;
  return res.status(status).json(health);
};

export const serveFile = async (req, res, next) => {
  try {
    const { stream, mime } = await utilityService.resolveControlledFile(req.params.key, req.user);
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', req.params.key.startsWith('ev_') ? 'private, no-store' : 'public, max-age=604800');
    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
};
