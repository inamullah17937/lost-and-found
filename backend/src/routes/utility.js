import { Router } from 'express';
import { getCategories, healthCheck, serveFile, submitContact } from '../controllers/utilityController.js';
import { optionalAuth } from '../middleware/auth.js';
import { contactLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { contactSchema } from '../validators/schemas.js';

const router = Router();

router.get('/categories', getCategories);
router.post('/contact', contactLimiter, validateBody(contactSchema), submitContact);
router.get('/health', healthCheck);
router.get('/files/:key', optionalAuth, serveFile);

export default router;
