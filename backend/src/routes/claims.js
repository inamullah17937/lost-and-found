import { Router } from 'express';
import {
  acceptClaim,
  confirmHandover,
  disputeClaim,
  escalateClaim,
  getClaimDetail,
  listClaims,
  rejectClaim,
  requestInfo,
  respondInfo,
  withdrawClaim,
} from '../controllers/claimController.js';
import { requireAuth } from '../middleware/auth.js';
import { claimActionLimiter } from '../middleware/rateLimit.js';
import { requireObjectIdParam, validateBody } from '../middleware/validate.js';
import {
  acceptClaimSchema,
  disputeClaimSchema,
  rejectClaimSchema,
  requestInfoSchema,
  respondInfoSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);
router.get('/', listClaims);
router.get('/:id', requireObjectIdParam('id'), getClaimDetail);
router.post('/:id/request-info', requireObjectIdParam('id'), claimActionLimiter, validateBody(requestInfoSchema), requestInfo);
router.post('/:id/respond-info', requireObjectIdParam('id'), claimActionLimiter, validateBody(respondInfoSchema), respondInfo);
router.post('/:id/accept', requireObjectIdParam('id'), claimActionLimiter, validateBody(acceptClaimSchema), acceptClaim);
router.post('/:id/reject', requireObjectIdParam('id'), claimActionLimiter, validateBody(rejectClaimSchema), rejectClaim);
router.post('/:id/dispute', requireObjectIdParam('id'), claimActionLimiter, validateBody(disputeClaimSchema), disputeClaim);
router.post('/:id/escalate', requireObjectIdParam('id'), claimActionLimiter, validateBody(disputeClaimSchema), escalateClaim);
router.post('/:id/withdraw', requireObjectIdParam('id'), claimActionLimiter, withdrawClaim);
router.post('/:id/confirm-handover', requireObjectIdParam('id'), claimActionLimiter, confirmHandover);

export default router;
