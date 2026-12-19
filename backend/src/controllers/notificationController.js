import { notificationService } from '../services/notificationService.js';
import { sendSuccess, parsePagination, buildMeta } from '../utils/response.js';
import { notFoundError } from '../utils/AppError.js';

export const getNotifications = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
    const unreadOnly = req.query.unread === 'true';
    const { items, total } = await notificationService.listForUser(req.user._id, {
      unreadOnly,
      page,
      limit,
    });
    return sendSuccess(res, items, buildMeta(page, limit, total));
  } catch (err) {
    return next(err);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user._id);
    return sendSuccess(res, { unreadCount: count });
  } catch (err) {
    return next(err);
  }
};

export const markOneRead = async (req, res, next) => {
  try {
    const doc = await notificationService.markOneRead(req.params.id, req.user._id);
    if (!doc) return next(notFoundError('Notification not found.'));
    return sendSuccess(res, { id: String(doc._id), isRead: true });
  } catch (err) {
    return next(err);
  }
};

export const markAllRead = async (req, res, next) => {
  try {
    await notificationService.markAllRead(req.user._id);
    return sendSuccess(res, { markedAllRead: true });
  } catch (err) {
    return next(err);
  }
};
