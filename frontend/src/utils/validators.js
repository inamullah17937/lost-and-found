import { z } from 'zod';
import { CONTROLLED_COLORS } from './constants';

export const passwordPolicySchema = z
  .string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128, 'Password must be at most 128 characters.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/\d/, 'Include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Include at least one symbol.');

export const getPasswordChecklist = (password = '') => [
  { label: 'At least 10 characters (max 128)', met: password.length >= 10 && password.length <= 128 },
  { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(password) },
  { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
  { label: 'One number (0-9)', met: /\d/.test(password) },
  { label: 'One special character (e.g. !@#$%)', met: /[^A-Za-z0-9]/.test(password) },
];

export const getPasswordStrength = (password = '') => {
  let score = 0;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length >= 14) score += 1;

  if (!password) return { score: 0, label: 'Enter a password', color: 'bg-neutral-200' };
  if (score <= 2) return { score, label: 'Weak', color: 'bg-danger-500' };
  if (score === 3) return { score, label: 'Fair', color: 'bg-warning-500' };
  if (score === 4) return { score, label: 'Good', color: 'bg-primary-500' };
  return { score, label: 'Strong', color: 'bg-success-500' };
};

export const registerFormSchema = z
  .object({
    displayName: z
      .string()
      .transform((v) => v.replace(/<[^>]*>?/gm, '').trim())
      .pipe(
        z
          .string()
          .min(2, 'Display name must be 2 to 50 characters.')
          .max(50, 'Display name must be 2 to 50 characters.')
      ),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z
      .boolean()
      .refine((v) => v === true, 'You must accept the Terms of Service and Privacy Policy.'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })
  .refine(
    (d) =>
      d.password.toLowerCase() !== d.email.trim().toLowerCase() &&
      d.password.toLowerCase() !== d.displayName.trim().toLowerCase(),
    {
      path: ['password'],
      message: 'Password cannot be identical to your email or display name.',
    }
  );

export const loginFormSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Name is required (min 2 chars).').max(80),
  email: z.string().trim().email('Valid email is required.').max(254),
  subject: z.string().trim().min(3, 'Subject is required (min 3 chars).').max(150),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(2000),
});

export const listingStep1Schema = z.object({
  title: z.string().trim().min(5, 'Title must be 5 to 100 characters.').max(100),
  category: z.string().min(1, 'Please select a category.'),
  description: z.string().trim().min(20, 'Description must be 20 to 2000 characters.').max(2000),
  brand: z.string().trim().max(50).optional().default(''),
  colors: z.array(z.enum(CONTROLLED_COLORS)).max(3, 'Select up to 3 colours.').optional().default([]),
  distinguishingFeatures: z.string().trim().max(500).optional().default(''),
  eventDate: z
    .string()
    .min(1, 'Date is required.')
    .refine((val) => {
      const d = new Date(val);
      const tomorrow = new Date();
      tomorrow.setUTCHours(23, 59, 59, 999);
      return !Number.isNaN(d.getTime()) && d <= tomorrow;
    }, 'Event date cannot be in the future.')
    .refine((val) => {
      const d = new Date(val);
      const oldest = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000);
      return d >= oldest;
    }, 'Event date cannot be older than 365 days.'),
  city: z.string().trim().min(2, 'City is required.').max(100),
  area: z.string().trim().max(100).optional().default(''),
});

export const detectPossibleContactInText = (text = '') => {
  const emailRx = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phoneRx = /(?:\+?\d[\s\-().]*){7,15}/;
  return emailRx.test(text) || phoneRx.test(text);
};
