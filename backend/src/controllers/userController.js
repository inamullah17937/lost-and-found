import { authService } from '../services/authService.js';
import { listingService } from '../services/listingService.js';
import { sendSuccess, parsePagination } from '../utils/response.js';
import { selfUserSerializer } from '../serializers/userSerializer.js';

export const getOwnProfile = async (req, res, next) => {
  try {
    const User = (await import('../models/User.js')).default;
    const full = await User.findById(req.user._id).select('+profile.phone');
    return sendSuccess(res, selfUserSerializer(full));
  } catch (err) {
    return next(err);
  }
};

export const updateOwnProfile = async (req, res, next) => {
  try {
    const updated = await authService.updateProfile(req.user._id, req.validatedBody);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const uploadAvatar = async (req, res, next) => {
  try {
    const updated = await authService.updateAvatar(req.user._id, req.file);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const getSummary = async (req, res, next) => {
  try {
    const summary = await authService.getSummary(req.user._id);
    return sendSuccess(res, summary);
  } catch (err) {
    return next(err);
  }
};

export const getMyListings = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query, { defaultLimit: 12, maxLimit: 48 });
    const result = await listingService.getMyListings(req.user._id, {
      status: req.query.status,
      page,
      limit,
    });
    return sendSuccess(res, { items: result.items, counts: result.counts }, result.meta);
  } catch (err) {
    return next(err);
  }
};

export const getPublicProfile = async (req, res, next) => {
  try {
    const profile = await authService.getPublicProfile(req.params.id);
    return sendSuccess(res, profile);
  } catch (err) {
    return next(err);
  }
};

export const exportMyData = async (req, res, next) => {
  try {
    const payload = await authService.exportData(req.user._id);
    res.setHeader('Content-Disposition', 'attachment; filename="lost-and-found-export.json"');
    return sendSuccess(res, payload);
  } catch (err) {
    return next(err);
  }
};
