import { conversationService } from '../services/conversationService.js';
import { sendSuccess } from '../utils/response.js';

export const startInquiry = async (req, res, next) => {
  try {
    const result = await conversationService.startInquiry(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, result, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const getConversations = async (req, res, next) => {
  try {
    const items = await conversationService.list(req.user._id);
    return sendSuccess(res, items);
  } catch (err) {
    return next(err);
  }
};

export const getMessages = async (req, res, next) => {
  try {
    const result = await conversationService.getMessages(req.params.id, req.user._id, {
      before: req.query.before,
      limit: req.query.limit,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const sendMessage = async (req, res, next) => {
  try {
    const msg = await conversationService.sendMessage(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, msg, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const markRead = async (req, res, next) => {
  try {
    const result = await conversationService.markRead(req.params.id, req.user._id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const toggleBlock = async (req, res, next) => {
  try {
    const result = await conversationService.toggleBlock(req.params.id, req.user._id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const count = await conversationService.getUnreadCount(req.user._id);
    return sendSuccess(res, { unreadCount: count });
  } catch (err) {
    return next(err);
  }
};
