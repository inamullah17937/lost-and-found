import { Router } from 'express';
import {
  exportMyData,
  getMyListings,
  getOwnProfile,
  getPublicProfile,
  getSummary,
  updateOwnProfile,
  uploadAvatar,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { handleImageUpload } from '../middleware/upload.js';
import { requireObjectIdParam, validateBody } from '../middleware/validate.js';
import { writeRouteLimiter } from '../middleware/rateLimit.js';
import { updateProfileSchema } from '../validators/schemas.js';

const router = Router();

router.get('/me', requireAuth, getOwnProfile);
router.patch('/me', requireAuth, writeRouteLimiter, validateBody(updateProfileSchema), updateOwnProfile);
router.post('/me/avatar', requireAuth, writeRouteLimiter, handleImageUpload('avatar', 1), uploadAvatar);
router.get('/me/summary', requireAuth, getSummary);
router.get('/me/listings', requireAuth, getMyListings);
router.get('/me/export', requireAuth, exportMyData);
router.get('/:id/public', requireObjectIdParam('id'), getPublicProfile);

export default router;
