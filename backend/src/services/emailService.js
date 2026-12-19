import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.smtp.host || !env.smtp.user) return null;
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
  return transporter;
};

/**
 * Optional SMTP email delivery; never fails the primary request (NFR-REL-05, OI-01).
 */
export const emailService = {
  async send({ to, subject, text }) {
    try {
      const tx = getTransporter();
      if (!tx) {
        if (env.nodeEnv === 'development') {
          logger.info('dev_email_stub', { to, subject });
        }
        return false;
      }
      await tx.sendMail({
        from: env.smtp.from,
        to,
        subject,
        text,
      });
      return true;
    } catch (err) {
      logger.warn('email_send_failed', { message: err.message });
      return false;
    }
  },
};
