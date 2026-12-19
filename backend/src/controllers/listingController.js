import { listingService } from '../services/listingService.js';
import { matchService } from '../services/matchService.js';
import { sendSuccess } from '../utils/response.js';

export const searchListings = async (req, res, next) => {
  try {
    const { items, meta } = await listingService.search(req.query, req.user?._id);
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
};

export const getRecentListings = async (req, res, next) => {
  try {
    const items = await listingService.getRecent(req.user?._id);
    return sendSuccess(res, items);
  } catch (err) {
    return next(err);
  }
};

export const getListingDetail = async (req, res, next) => {
  try {
    const listing = await listingService.getPublicDetail(req.params.slug, req.user);
    return sendSuccess(res, listing);
  } catch (err) {
    return next(err);
  }
};

export const getListingPrivate = async (req, res, next) => {
  try {
    const listing = await listingService.getPrivateDetail(req.params.id, req.user);
    return sendSuccess(res, listing);
  } catch (err) {
    return next(err);
  }
};

export const createListing = async (req, res, next) => {
  try {
    const result = await listingService.create(req.user, req.validatedBody, req.files || []);
    return sendSuccess(res, result, null, 201);
  } catch (err) {
    return next(err);
  }
};

export const updateListing = async (req, res, next) => {
  try {
    const updated = await listingService.update(req.params.id, req.user, req.validatedBody, req.files || []);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const closeListing = async (req, res, next) => {
  try {
    const updated = await listingService.close(req.params.id, req.user, req.validatedBody.reason);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const renewListing = async (req, res, next) => {
  try {
    const updated = await listingService.renew(req.params.id, req.user);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const archiveListing = async (req, res, next) => {
  try {
    const updated = await listingService.setArchive(req.params.id, req.user, true);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const unarchiveListing = async (req, res, next) => {
  try {
    const updated = await listingService.setArchive(req.params.id, req.user, false);
    return sendSuccess(res, updated);
  } catch (err) {
    return next(err);
  }
};

export const deleteListing = async (req, res, next) => {
  try {
    const result = await listingService.softDelete(req.params.id, req.user);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const getListingMatches = async (req, res, next) => {
  try {
    const items = await matchService.getForListing(req.params.id, req.user._id);
    return sendSuccess(res, items);
  } catch (err) {
    return next(err);
  }
};

export const dismissMatch = async (req, res, next) => {
  try {
    const result = await matchService.dismiss(req.params.id, req.user._id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};

export const inviteToClaim = async (req, res, next) => {
  try {
    const result = await matchService.inviteToClaim(req.params.id, req.user._id);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
};
