import { Router } from 'express';
import {
  actOnReport,
  approveListing,
  changeRole,
  createCategory,
  editListing,
  forceLogout,
  getReportDetail,
  getSettings,
  getStats,
  getTrends,
  getUserDetail,
  hideListing,
  listAuditLogs,
  listCategories,
  listContactMessages,
  listDisputedClaims,
  listListings,
  listReports,
  listUsers,
  markContactHandled,
  reactivateUser,
  resolveDisputedClaim,
  restoreListing,
  suspendUser,
  unhideListing,
  updateCategory,
  updateReport,
  updateSettings,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireObjectIdParam, validateBody } from '../middleware/validate.js';
import {
  createCategorySchema,
  reportActionSchema,
  resolveDisputedClaimSchema,
  updateCategorySchema,
  updateRoleSchema,
  updateSettingsSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth, requireRole('moderator', 'admin'));

// Stats & Trends (M)
router.get('/stats', getStats);
router.get('/stats/trends', getTrends);

// Listings moderation (M)
router.get('/listings', listListings);
router.post('/listings/:id/hide', requireObjectIdParam('id'), hideListing);
router.post('/listings/:id/unhide', requireObjectIdParam('id'), unhideListing);
router.post('/listings/:id/restore', requireObjectIdParam('id'), restoreListing);
router.post('/listings/:id/approve', requireObjectIdParam('id'), approveListing);
router.patch('/listings/:id', requireObjectIdParam('id'), editListing);

// Disputed claims queue (M)
router.get('/claims', listDisputedClaims);
router.post('/claims/:id/resolve', requireObjectIdParam('id'), validateBody(resolveDisputedClaimSchema), resolveDisputedClaim);

// User reports queue (M)
router.get('/reports', listReports);
router.get('/reports/:id', requireObjectIdParam('id'), getReportDetail);
router.patch('/reports/:id', requireObjectIdParam('id'), updateReport);
router.post('/reports/:id/action', requireObjectIdParam('id'), validateBody(reportActionSchema), actOnReport);

// Users moderation (M, role change is AD)
router.get('/users', listUsers);
router.get('/users/:id', requireObjectIdParam('id'), getUserDetail);
router.post('/users/:id/suspend', requireObjectIdParam('id'), suspendUser);
router.post('/users/:id/reactivate', requireObjectIdParam('id'), reactivateUser);
router.post('/users/:id/force-logout', requireObjectIdParam('id'), forceLogout);

// Admin-only routes (AD)
router.patch('/users/:id/role', requireRole('admin'), requireObjectIdParam('id'), validateBody(updateRoleSchema), changeRole);

router.get('/categories', requireRole('admin'), listCategories);
router.post('/categories', requireRole('admin'), validateBody(createCategorySchema), createCategory);
router.patch('/categories/:id', requireRole('admin'), requireObjectIdParam('id'), validateBody(updateCategorySchema), updateCategory);

router.get('/settings', requireRole('admin'), getSettings);
router.patch('/settings', requireRole('admin'), validateBody(updateSettingsSchema), updateSettings);

router.get('/audit-logs', requireRole('admin'), listAuditLogs);

router.get('/contact-messages', requireRole('admin'), listContactMessages);
router.patch('/contact-messages/:id', requireRole('admin'), requireObjectIdParam('id'), markContactHandled);

export default router;
