import AuditLog from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

/**
 * Record an immutable audit entry (FR-ADM-06, FR-CLM-15, DR-05).
 */
export const recordAudit = async ({
  actor,
  actorRole,
  action,
  targetType,
  targetId = null,
  summary = '',
  reason = '',
  req = null,
  session = null,
}) => {
  try {
    const doc = {
      actor: actor._id || actor,
      actorRole: actorRole || actor.role || 'system',
      action,
      targetType,
      targetId,
      summary: String(summary || '').slice(0, 500),
      reason: String(reason || '').slice(0, 500),
      ip: req?.ip || '',
      userAgent: (req?.get?.('user-agent') || '').slice(0, 200),
    };
    if (session) {
      await AuditLog.create([doc], { session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    logger.error('audit_log_write_failed', { action, message: err.message });
  }
};
