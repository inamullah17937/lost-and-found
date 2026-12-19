import { Router } from 'express';
import {
  changePassword,
  deactivateAccount,
  forgotPassword,
  getMe,
  login,
  logout,
  register,
  resetPassword,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authRouteLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  changePasswordSchema,
  deactivateAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/schemas.js';

const router = Router();

router.post('/register', authRouteLimiter, validateBody(registerSchema), register);
router.post('/login', authRouteLimiter, validateBody(loginSchema), login);
router.post('/logout', requireAuth, logout);
router.get('/me', requireAuth, getMe);
router.post('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword);
router.post('/forgot-password', authRouteLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRouteLimiter, validateBody(resetPasswordSchema), resetPassword);
router.post('/deactivate', requireAuth, validateBody(deactivateAccountSchema), deactivateAccount);

export default router;
