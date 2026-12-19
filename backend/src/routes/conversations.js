import { Router } from 'express';
import {
  getConversations,
  getMessages,
  getUnreadCount,
  markRead,
  sendMessage,
  toggleBlock,
} from '../controllers/conversationController.js';
import { requireAuth } from '../middleware/auth.js';
import { messageSendLimiter } from '../middleware/rateLimit.js';
import { requireObjectIdParam, validateBody } from '../middleware/validate.js';
import { sendMessageSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/unread-count', getUnreadCount);
router.get('/', getConversations);
router.get('/:id/messages', requireObjectIdParam('id'), getMessages);
router.post('/:id/messages', requireObjectIdParam('id'), messageSendLimiter, validateBody(sendMessageSchema), sendMessage);
router.post('/:id/read', requireObjectIdParam('id'), markRead);
router.post('/:id/block', requireObjectIdParam('id'), toggleBlock);

export default router;
