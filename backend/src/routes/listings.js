import { Router } from 'express';
import {
  archiveListing,
  closeListing,
  createListing,
  deleteListing,
  dismissMatch,
  getListingDetail,
  getListingMatches,
  getListingPrivate,
  getRecentListings,
  inviteToClaim,
  renewListing,
  searchListings,
  unarchiveListing,
  updateListing,
} from '../controllers/listingController.js';
import { createClaim } from '../controllers/claimController.js';
import { startInquiry } from '../controllers/conversationController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { handleImageUpload } from '../middleware/upload.js';
import { requireObjectIdParam, validateBody } from '../middleware/validate.js';
import {
  claimCreateLimiter,
  inquiryCreateLimiter,
  writeRouteLimiter,
} from '../middleware/rateLimit.js';
import {
  closeListingSchema,
  createClaimSchema,
  createListingSchema,
  sendMessageSchema,
  updateListingSchema,
} from '../validators/schemas.js';
import { badRequest } from '../utils/AppError.js';

const extractMultipartJson = (req) => {
  if (typeof req.body?.data === 'string') {
    try {
      return JSON.parse(req.body.data);
    } catch {
      throw badRequest('Invalid JSON in multipart data field.');
    }
  }
  return req.body;
};

const safeExtractSource = (req, res, next) => {
  try {
    req.parsedPayload = extractMultipartJson(req);
    return next();
  } catch (err) {
    return next(err);
  }
};

const router = Router();

router.get('/', optionalAuth, searchListings);
router.get('/recent', optionalAuth, getRecentListings);
router.get('/:id/private', requireAuth, requireObjectIdParam('id'), getListingPrivate);
router.get('/:id/matches', requireAuth, requireObjectIdParam('id'), getListingMatches);
router.get('/:slug', optionalAuth, getListingDetail);

router.post(
  '/',
  requireAuth,
  writeRouteLimiter,
  handleImageUpload('photos', 5),
  safeExtractSource,
  validateBody(createListingSchema, (req) => req.parsedPayload),
  createListing
);

router.patch(
  '/:id',
  requireAuth,
  requireObjectIdParam('id'),
  writeRouteLimiter,
  handleImageUpload('photos', 5),
  safeExtractSource,
  validateBody(updateListingSchema, (req) => req.parsedPayload),
  updateListing
);

router.post('/:id/close', requireAuth, requireObjectIdParam('id'), validateBody(closeListingSchema), closeListing);
router.post('/:id/renew', requireAuth, requireObjectIdParam('id'), renewListing);
router.post('/:id/archive', requireAuth, requireObjectIdParam('id'), archiveListing);
router.post('/:id/unarchive', requireAuth, requireObjectIdParam('id'), unarchiveListing);
router.delete('/:id', requireAuth, requireObjectIdParam('id'), deleteListing);

// Claim & inquiry creation nested under listings
router.post(
  '/:id/claims',
  requireAuth,
  requireObjectIdParam('id'),
  claimCreateLimiter,
  handleImageUpload('evidencePhotos', 3),
  safeExtractSource,
  validateBody(createClaimSchema, (req) => req.parsedPayload),
  createClaim
);

router.post(
  '/:id/inquiries',
  requireAuth,
  requireObjectIdParam('id'),
  inquiryCreateLimiter,
  validateBody(sendMessageSchema),
  startInquiry
);

export const matchRouter = Router();
matchRouter.post('/:id/dismiss', requireAuth, requireObjectIdParam('id'), dismissMatch);
matchRouter.post('/:id/invite', requireAuth, requireObjectIdParam('id'), inviteToClaim);

export default router;
