import { reportService } from '../services/reportService.js';
import { sendSuccess } from '../utils/response.js';

export const createReport = async (req, res, next) => {
  try {
    const report = await reportService.create(req.user, req.validatedBody);
    return sendSuccess(res, report, null, 201);
  } catch (err) {
    return next(err);
  }
};
