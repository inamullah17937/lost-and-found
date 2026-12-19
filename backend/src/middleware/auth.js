import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { accountSuspended, forbidden, unauthorized } from '../utils/AppError.js';

export const issueSessionCookie = (res, user) => {
  const token = jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: env.jwtExpiresIn }
  );

  res.cookie(env.cookieName, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return token;
};

export const clearSessionCookie = (res) => {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/',
  });
};

const verifyTokenAndLoadUser = async (token) => {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  const user = await User.findById(payload.sub);
  if (!user) return { error: unauthorized('Session invalid or expired.') };
  if (user.status === 'suspended') {
    return { error: accountSuspended('Your account is suspended. Please contact support.') };
  }
  if (user.status !== 'active') {
    return { error: unauthorized('Account is deactivated.') };
  }
  if ((user.tokenVersion || 0) !== (payload.tokenVersion || 0)) {
    return { error: unauthorized('Session expired. Please log in again.') };
  }
  return { user };
};

export const requireAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[env.cookieName];
    if (!token) {
      return next(unauthorized('Please log in to continue.'));
    }
    const { user, error } = await verifyTokenAndLoadUser(token);
    if (error) {
      if (error.code === 'UNAUTHENTICATED') clearSessionCookie(res);
      return next(error);
    }
    req.user = user;
    return next();
  } catch {
    clearSessionCookie(res);
    return next(unauthorized('Session expired. Please log in again.'));
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[env.cookieName];
    if (token) {
      const { user } = await verifyTokenAndLoadUser(token);
      if (user) req.user = user;
    }
  } catch {
    // Ignore invalid optional cookie
  }
  return next();
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(unauthorized('Please log in to continue.'));
  }
  if (!roles.includes(req.user.role)) {
    return next(forbidden('You do not have permission to access this resource.'));
  }
  return next();
};
