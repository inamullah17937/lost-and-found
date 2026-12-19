import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import * as yaml from 'js-yaml';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env.js';
import { requestContext, notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { rejectNoSqlOperators } from './middleware/validate.js';
import { csrfProtection } from './middleware/csrf.js';
import { globalLimiter } from './middleware/rateLimit.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import listingRoutes, { matchRouter } from './routes/listings.js';
import claimRoutes from './routes/claims.js';
import conversationRoutes from './routes/conversations.js';
import notificationRoutes from './routes/notifications.js';
import reportRoutes from './routes/reports.js';
import adminRoutes from './routes/admin.js';
import utilityRoutes from './routes/utility.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set('trust proxy', 1);
app.set('query parser', 'extended');
app.disable('x-powered-by');

// 1. Request correlation & structured logging
app.use(requestContext);

// 2. Security headers (SEC-11, Section 5.5)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      },
    },
  })
);

// 3. Explicit CORS allow-list + same-origin support (SEC-04, TC-SEC-02)
const allowedOrigins = env.clientOrigin.split(',').map((s) => s.trim()).filter(Boolean);
app.use((req, res, next) => {
  const host = req.get('host');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const sameOrigin = host ? `${proto}://${host}` : null;

  return cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || (sameOrigin && origin === sameOrigin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS policy.');
      err.status = 403;
      err.code = 'FORBIDDEN';
      return callback(err);
    },
    credentials: true,
  })(req, res, next);
});

// 4. Compression (>1KB)
app.use(compression({ threshold: 1024 }));

// 5. Body parsing (JSON capped at 100KB per Section 5.5)
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 6. Cookies
app.use(cookieParser());

// 7. NoSQL operator sanitisation (SEC-06, FR-SRC-10)
app.use(rejectNoSqlOperators);

// 8. Global rate limiter
app.use('/api', globalLimiter);

// 9. OpenAPI docs in non-production (Section 7.12)
if (!env.isProd) {
  const openApiPath = path.resolve(__dirname, '../../docs/openapi.yaml');
  if (fs.existsSync(openApiPath)) {
    try {
      const spec = yaml.load(fs.readFileSync(openApiPath, 'utf8'));
      app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
    } catch {
      // Ignore malformed yaml during early build
    }
  }
}

// 10. CSRF check on state-changing API requests (SEC-04)
app.use('/api/v1', csrfProtection);

// 11. REST API v1 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/listings', listingRoutes);
app.use('/api/v1/matches', matchRouter);
app.use('/api/v1/claims', claimRoutes);
app.use('/api/v1/conversations', conversationRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1', utilityRoutes);

// 12. Serve built React SPA in production if available (OPS-02; Vercel serves static files via CDN)
const clientDist = path.resolve(__dirname, '../../frontend/dist');
if (env.isProd && !process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
