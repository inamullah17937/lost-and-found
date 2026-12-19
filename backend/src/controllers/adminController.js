import { adminService } from '../services/adminService.js';
import { settingsService } from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';

export const getStats = async (req, res, next) => {
  try {
    const stats = await adminService.getStats();
    return sendSuccess(res, stats);
  } catch (err) {
    return next(err);
  }
};

export const getTrends = async (req, res, next) => {
  try {
    const trends = await adminService.getTrends(req.query.days);
    return sendSuccess(res, trends);
  } catch (err) {
    return next(err);
  }
};

export const listListings = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listListings(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const hideListing = async (req, res, next) => {
  try {
    const data = await adminService.moderateListingStatus(req.params.id, req.user, 'hide', req.body?.reason, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const unhideListing = async (req, res, next) => {
  try {
    const data = await adminService.moderateListingStatus(req.params.id, req.user, 'unhide', req.body?.reason, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const restoreListing = async (req, res, next) => {
  try {
    const data = await adminService.moderateListingStatus(req.params.id, req.user, 'restore', req.body?.reason, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const approveListing = async (req, res, next) => {
  try {
    const data = await adminService.moderateListingStatus(req.params.id, req.user, 'approve', '', req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const editListing = async (req, res, next) => {
  try {
    const data = await adminService.editListingByStaff(req.params.id, req.user, req.body, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const listDisputedClaims = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listDisputedClaims(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const resolveDisputedClaim = async (req, res, next) => {
  try {
    const data = await adminService.resolveDisputedClaim(req.params.id, req.user, req.validatedBody, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const listReports = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listReports(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getReportDetail = async (req, res, next) => {
  try {
    const data = await adminService.getReportDetail(req.params.id, req.user, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    const data = await adminService.updateReport(req.params.id, req.user, req.body || {}, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const actOnReport = async (req, res, next) => {
  try {
    const data = await adminService.actOnReport(req.params.id, req.user, req.validatedBody, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listUsers(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getUserDetail = async (req, res, next) => {
  try {
    const data = await adminService.getUserDetail(req.params.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const suspendUser = async (req, res, next) => {
  try {
    const data = await adminService.suspendUser(req.params.id, req.user, req.body || {}, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const reactivateUser = async (req, res, next) => {
  try {
    const data = await adminService.reactivateUser(req.params.id, req.user, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const forceLogout = async (req, res, next) => {
  try {
    const data = await adminService.forceLogout(req.params.id, req.user, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const changeRole = async (req, res, next) => {
  try {
    const data = await adminService.changeRole(req.params.id, req.user, req.validatedBody.role, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const listCategories = async (req, res, next) => {
  try {
    const data = await adminService.listCategories(false);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const data = await adminService.createCategory(req.user, req.validatedBody, req);
    return sendSuccess(res, data, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const data = await adminService.updateCategory(req.params.id, req.user, req.validatedBody, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const getSettings = async (req, res, next) => {
  try {
    const data = await settingsService.getAll();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const data = await adminService.updateSettings(req.user, req.validatedBody, req);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};

export const listAuditLogs = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listAuditLogs(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const listContactMessages = async (req, res, next) => {
  try {
    const { items, meta } = await adminService.listContactMessages(req.query);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const markContactHandled = async (req, res, next) => {
  try {
    const data = await adminService.markContactHandled(req.params.id, req.user, req.body?.handled !== false);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
};
