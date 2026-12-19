import { Router } from 'express';
import { createReport } from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';
import { reportCreateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { createReportSchema } from '../validators/schemas.js';

const router = Router();
router.post('/', requireAuth, reportCreateLimiter, validateBody(createReportSchema), createReport);

export default router;
