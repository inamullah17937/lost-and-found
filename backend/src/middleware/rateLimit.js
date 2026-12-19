import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const makeLimiter = ({ windowMs, max, message, keyGenerator }) =>
  rateLimit({
    windowMs,
    max: () => (env.isTest && !process.env.ENFORCE_RATE_LIMITS_IN_TEST ? 10000 : max),
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    handler: (req, res) => {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  });

const ipOrUserKey = (req) => (req.user ? `u:${req.user._id}` : `ip:${ipKeyGenerator(req.ip)}`);

export const globalLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: env.isProd ? 300 : 1200,
  message: 'Too many requests from this IP. Please try again shortly.',
});

export const authRouteLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30, // Per-IP general auth cap; strict 5-fail login lockout handled in authService
  message: 'Too many authentication attempts. Please wait 15 minutes.',
});

export const writeRouteLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: ipOrUserKey,
  message: 'Too many write requests. Please slow down.',
});

export const contactLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Contact form limit reached (5 per hour). Please try again later.',
});

export const claimCreateLimiter = makeLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  max: 5,
  keyGenerator: ipOrUserKey,
  message: 'Daily claim limit reached (5 per day).',
});

export const claimActionLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: ipOrUserKey,
  message: 'Too many claim actions this hour. Please try again later.',
});

export const messageSendLimiter = makeLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  keyGenerator: ipOrUserKey,
  message: 'Message rate limit reached (30 messages per 10 minutes).',
});

export const inquiryCreateLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyGenerator: ipOrUserKey,
  message: 'New conversation limit reached (3 per hour).',
});

export const reportCreateLimiter = makeLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  max: 10,
  keyGenerator: ipOrUserKey,
  message: 'Daily report limit reached (10 per day).',
});
