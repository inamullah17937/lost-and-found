import { z } from 'zod';
import {
  CLOSE_REASONS,
  CONTROLLED_COLORS,
  LISTING_TYPES,
  REJECTION_REASONS,
  REPORT_REASONS,
  REPORT_TARGET_TYPES,
  ROLES,
} from '../config/constants.js';
import { stripHtml } from '../utils/sanitize.js';

const cleanText = (maxLen) =>
  z
    .string()
    .transform((v) => stripHtml(v))
    .pipe(z.string().max(maxLen));

/**
 * Password policy (FR-AUTH-02):
 * 10-128 chars, >=1 lowercase, >=1 uppercase, >=1 digit, >=1 symbol
 */
export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128, 'Password must be at most 128 characters.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/\d/, 'Password must contain at least one digit.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one symbol.');

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(2, 'Display name must be 2 to 50 characters.').max(50)),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z
      .boolean()
      .refine((v) => v === true, 'You must accept the Terms of Service and Privacy Policy.'),
  })
  .strict()
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })
  .refine(
    (d) =>
      d.password.toLowerCase() !== d.email.toLowerCase() &&
      d.password.toLowerCase() !== d.displayName.toLowerCase(),
    {
      path: ['password'],
      message: 'Password cannot be identical to your email or display name.',
    }
  );

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Valid email is required.').max(254),
    password: z.string().min(1, 'Password is required.').max(128),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: passwordSchema,
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Invalid reset token.'),
    newPassword: passwordSchema,
  })
  .strict();

export const deactivateAccountSchema = z
  .object({
    password: z.string().min(1, 'Password confirmation is required.'),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    displayName: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(2).max(50))
      .optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    currentPassword: z.string().optional(),
    bio: cleanText(280).optional(),
    city: cleanText(100).optional(),
    phone: cleanText(30).optional(),
    privacy: z
      .object({
        showDisplayName: z.boolean().optional(),
        allowMessages: z.boolean().optional(),
        notify: z
          .object({
            claims: z.boolean().optional(),
            messages: z.boolean().optional(),
            matches: z.boolean().optional(),
            listings: z.boolean().optional(),
            emailAlerts: z.boolean().optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .strict();

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const eventDateSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid event date is required.')
  .refine((val) => {
    const d = new Date(val);
    const tomorrow = new Date();
    tomorrow.setUTCHours(23, 59, 59, 999);
    return d <= tomorrow;
  }, 'Event date cannot be in the future.')
  .refine((val) => {
    const d = new Date(val);
    const oldest = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000);
    return d >= oldest;
  }, 'Event date cannot be older than 365 days.');

export const createListingSchema = z
  .object({
    type: z.enum(LISTING_TYPES),
    title: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(5, 'Title must be 5 to 100 characters.').max(100)),
    category: z.string().regex(objectIdRegex, 'Valid category is required.'),
    description: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(20, 'Description must be 20 to 2000 characters.').max(2000)),
    brand: cleanText(50).optional().default(''),
    colors: z
      .array(z.enum(CONTROLLED_COLORS))
      .max(3, 'Select up to 3 colours.')
      .optional()
      .default([]),
    distinguishingFeatures: cleanText(500).optional().default(''),
    privateClues: z
      .array(
        z
          .string()
          .transform((v) => stripHtml(v))
          .pipe(z.string().min(2).max(200))
      )
      .max(5, 'Maximum 5 private clues allowed.')
      .optional()
      .default([]),
    eventDate: eventDateSchema,
    location: z.object({
      city: z
        .string()
        .transform((v) => stripHtml(v))
        .pipe(z.string().min(2, 'City is required.').max(100)),
      area: cleanText(100).optional().default(''),
    }),
    exactLocationNote: cleanText(300).optional().default(''),
    photoAlts: z.array(cleanText(140)).max(5).optional().default([]),
  })
  .strict()
  .refine((d) => d.type !== 'found' || d.privateClues.length >= 1, {
    path: ['privateClues'],
    message: 'Found item listings require at least one private verification clue.',
  });

export const updateListingSchema = z
  .object({
    title: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(5).max(100))
      .optional(),
    category: z.string().regex(objectIdRegex).optional(),
    description: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(20).max(2000))
      .optional(),
    brand: cleanText(50).optional(),
    colors: z.array(z.enum(CONTROLLED_COLORS)).max(3).optional(),
    distinguishingFeatures: cleanText(500).optional(),
    privateClues: z
      .array(
        z
          .string()
          .transform((v) => stripHtml(v))
          .pipe(z.string().min(2).max(200))
      )
      .max(5)
      .optional(),
    eventDate: eventDateSchema.optional(),
    location: z
      .object({
        city: z
          .string()
          .transform((v) => stripHtml(v))
          .pipe(z.string().min(2).max(100)),
        area: cleanText(100).optional().default(''),
      })
      .optional(),
    exactLocationNote: cleanText(300).optional(),
    removePhotoKeys: z.array(z.string()).optional(),
    photoOrder: z.array(z.string()).optional(),
    photoAlts: z.array(cleanText(140)).optional(),
  })
  .strict();

export const closeListingSchema = z
  .object({
    reason: z.enum(CLOSE_REASONS),
  })
  .strict();

export const createClaimSchema = z
  .object({
    statement: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(20, 'Statement must be 20 to 1000 characters.').max(1000)),
    answers: z
      .array(
        z.object({
          prompt: cleanText(200),
          answer: z
            .string()
            .transform((v) => stripHtml(v))
            .pipe(z.string().min(1, 'Answer is required.').max(300)),
        })
      )
      .max(10)
      .optional()
      .default([]),
    lostListingId: z.string().regex(objectIdRegex).optional().nullable(),
  })
  .strict();

export const requestInfoSchema = z
  .object({
    message: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(3, 'Message is required.').max(500)),
  })
  .strict();

export const respondInfoSchema = z
  .object({
    answer: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(1, 'Answer is required.').max(500)),
  })
  .strict();

export const acceptClaimSchema = z
  .object({
    note: cleanText(500).optional().default(''),
  })
  .strict();

export const rejectClaimSchema = z
  .object({
    reasonCategory: z.enum(REJECTION_REASONS),
    note: cleanText(500).optional().default(''),
  })
  .strict();

export const disputeClaimSchema = z
  .object({
    reason: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(10, 'Please explain the reason for disputing (min 10 chars).').max(500)),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    body: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(1, 'Message cannot be empty.').max(1000)),
    confirmContactShare: z.boolean().optional(),
  })
  .strict();

export const createReportSchema = z
  .object({
    targetType: z.enum(REPORT_TARGET_TYPES),
    targetId: z.string().regex(objectIdRegex, 'Valid target ID is required.'),
    reason: z.enum(REPORT_REASONS),
    description: cleanText(500).optional().default(''),
  })
  .strict();

export const resolveDisputedClaimSchema = z
  .object({
    decision: z.enum(['uphold_rejection', 'overturn_to_accepted', 'request_more_info']),
    note: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(5, 'Decision note is required (min 5 chars).').max(500)),
  })
  .strict();

export const reportActionSchema = z
  .object({
    type: z.enum(['dismiss', 'warn', 'hide_content', 'suspend_user', 'escalate']),
    note: cleanText(500).optional().default(''),
    durationDays: z.number().int().min(1).max(365).optional(),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(2).max(40)),
    icon: cleanText(40).optional().default('package'),
    order: z.number().int().min(0).max(999).optional().default(0),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(2).max(40))
      .optional(),
    icon: cleanText(40).optional(),
    order: z.number().int().min(0).max(999).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    listingExpiryDays: z.number().int().min(7).max(365).optional(),
    maxRenewals: z.number().int().min(0).max(10).optional(),
    reminderDays: z.number().int().min(1).max(30).optional(),
    matchMinScore: z.number().int().min(20).max(95).optional(),
    applyToActiveListings: z.boolean().optional(),
  })
  .strict();

export const contactSchema = z
  .object({
    name: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(2, 'Name is required.').max(80)),
    email: z.string().trim().toLowerCase().email('Valid email is required.').max(254),
    subject: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(3, 'Subject is required.').max(150)),
    message: z
      .string()
      .transform((v) => stripHtml(v))
      .pipe(z.string().min(10, 'Message must be at least 10 characters.').max(2000)),
  })
  .strict();

export const updateRoleSchema = z
  .object({
    role: z.enum(ROLES),
  })
  .strict();
