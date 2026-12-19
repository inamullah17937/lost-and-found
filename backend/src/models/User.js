import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, USER_STATUSES } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ROLES,
      default: 'member',
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'active',
    },
    suspension: {
      reason: { type: String, default: '' },
      until: { type: Date, default: null },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      at: { type: Date, default: null },
    },
    emailVerified: { type: Boolean, default: false },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    profile: {
      bio: { type: String, default: '', maxlength: 280 },
      city: { type: String, default: '', maxlength: 100 },
      avatarUrl: { type: String, default: '' },
      avatarKey: { type: String, default: '' },
      phone: { type: String, default: '', maxlength: 30, select: false },
    },
    privacy: {
      showDisplayName: { type: Boolean, default: true },
      allowMessages: { type: Boolean, default: true },
      notify: {
        claims: { type: Boolean, default: true },
        messages: { type: Boolean, default: true },
        matches: { type: Boolean, default: true },
        listings: { type: Boolean, default: true },
        emailAlerts: { type: Boolean, default: false },
      },
    },
    termsAccepted: {
      version: { type: String, default: '1.0' },
      acceptedAt: { type: Date, default: Date.now },
    },
    loginFailures: {
      count: { type: Number, default: 0 },
      lockedUntil: { type: Date, default: null },
    },
    lastLoginAt: { type: Date, default: null },
    deactivatedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ displayName: 'text' });

userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

export default mongoose.model('User', userSchema);
