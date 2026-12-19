import { claimService } from '../services/claimService.js';
import { sendSuccess, parsePagination, buildMeta } from '../utils/response.js';

export const createClaim = async (req, res, next) => {
  try {
    const claim = await claimService.create(req.params.id, req.user, req.validatedBody, req.files || []);
    return sendSuccess(res, claim, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const listClaims = async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query, { defaultLimit: 12, maxLimit: 48 });
    const role = req.query.role === 'finder' ? 'finder' : 'claimant';
    const { items, total } = await claimService.list(req.user, {
      role,
      status: req.query.status,
      page,
      limit,
    });
    return sendSuccess(res, items, buildMeta(page, limit, total));
  } catch (err) {
    return next(err);
  }
};

export const getClaimDetail = async (req, res, next) => {
  try {
    const claim = await claimService.getDetail(req.params.id, req.user, req);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const requestInfo = async (req, res, next) => {
  try {
    const claim = await claimService.requestInfo(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const respondInfo = async (req, res, next) => {
  try {
    const claim = await claimService.respondInfo(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const acceptClaim = async (req, res, next) => {
  try {
    const claim = await claimService.accept(req.params.id, req.user, req.validatedBody || {});
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const rejectClaim = async (req, res, next) => {
  try {
    const claim = await claimService.reject(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const disputeClaim = async (req, res, next) => {
  try {
    const claim = await claimService.dispute(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const escalateClaim = async (req, res, next) => {
  try {
    const claim = await claimService.escalate(req.params.id, req.user, req.validatedBody);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const withdrawClaim = async (req, res, next) => {
  try {
    const claim = await claimService.withdraw(req.params.id, req.user);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};

export const confirmHandover = async (req, res, next) => {
  try {
    const claim = await claimService.confirmHandover(req.params.id, req.user);
    return sendSuccess(res, claim);
  } catch (err) {
    return next(err);
  }
};
