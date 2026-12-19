import { authService } from '../services/authService.js';
import { clearSessionCookie, issueSessionCookie } from '../middleware/auth.js';
import { sendSuccess } from '../utils/response.js';
import { selfUserSerializer } from '../serializers/userSerializer.js';

export const register = async (req, res, next) => {
  try {
    const { user, serialized } = await authService.register(req.validatedBody);
    issueSessionCookie(res, user);
    return sendSuccess(res, serialized, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { user, serialized } = await authService.login({
      ...req.validatedBody,
      ip: req.ip,
    });
    issueSessionCookie(res, user);
    return sendSuccess(res, serialized);
  } catch (err) {
    return next(err);
  }
};

export const logout = async (req, res) => {
  clearSessionCookie(res);
  return sendSuccess(res, { loggedOut: true });
};

export const getMe = async (req, res) => {
  return sendSuccess(res, selfUserSerializer(req.user));
};

export const changePassword = async (req, res, next) => {
  try {
    const user = await authService.changePassword(req.user._id, req.validatedBody);
    issueSessionCookie(res, user);
    return sendSuccess(res, { changed: true });
  } catch (err) {
    return next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const result = await authService.forgotPassword(req.validatedBody);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const result = await authService.resetPassword(req.validatedBody);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const deactivateAccount = async (req, res, next) => {
  try {
    const result = await authService.deactivateAccount(req.user._id, req.validatedBody);
    clearSessionCookie(res);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};
