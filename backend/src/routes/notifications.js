import { Router } from 'express';
import {
  getNotifications,
  getUnreadCount,
  markAllRead,
  markOneRead,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireObjectIdParam } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);
router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.post('/read-all', markAllRead);
router.post('/:id/read', requireObjectIdParam('id'), markOneRead);

export default router;
