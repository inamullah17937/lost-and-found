import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseInt(process.env.PORT || '5000', 10),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lostfound',
  jwtSecret: process.env.JWT_SECRET || 'test_jwt_secret_key_minimum_32_bytes_length_12345',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'lf_session',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  bcryptCost: parseInt(process.env.BCRYPT_COST || (process.env.NODE_ENV === 'test' ? '6' : '12'), 10),
  uploadDir: process.env.VERCEL
    ? process.env.UPLOAD_DIR && process.env.UPLOAD_DIR.startsWith('/tmp')
      ? process.env.UPLOAD_DIR
      : '/tmp/uploads'
    : path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || './uploads'),
  maxUploadMb: parseInt(process.env.MAX_UPLOAD_MB || '5', 10),
  listingExpiryDays: parseInt(process.env.LISTING_EXPIRY_DAYS || '90', 10),
  matchMinScore: parseInt(process.env.MATCH_MIN_SCORE || '55', 10),
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'noreply@lostfound.local',
  },
  adminSeedEmail: process.env.ADMIN_SEED_EMAIL || 'admin@lostfound.local',
  adminSeedPassword: process.env.ADMIN_SEED_PASSWORD || 'Admin@123456',
};
