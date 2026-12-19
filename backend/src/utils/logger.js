import crypto from 'crypto';
import { env } from '../config/env.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'passwordHash',
  'token',
  'cookie',
  'authorization',
  'privateClues',
  'privateCluesSnapshot',
  'answers',
  'statement',
  'body',
  'exactLocationNote',
]);

const redactObject = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object') {
      out[k] = redactObject(v);
    } else {
      out[k] = v;
    }
  }
  return out;
};

export const hashUserId = (id) => {
  if (!id) return null;
  return crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 12);
};

export const logger = {
  info(msg, meta = {}) {
    if (env.isTest) return;
    console.log(JSON.stringify({ level: 'info', ts: new Date().toISOString(), msg, ...redactObject(meta) }));
  },
  warn(msg, meta = {}) {
    if (env.isTest) return;
    console.warn(JSON.stringify({ level: 'warn', ts: new Date().toISOString(), msg, ...redactObject(meta) }));
  },
  error(msg, meta = {}) {
    if (env.isTest && !process.env.DEBUG_TESTS) return;
    console.error(JSON.stringify({ level: 'error', ts: new Date().toISOString(), msg, ...redactObject(meta) }));
  },
};
