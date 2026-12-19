import mongoose from 'mongoose';
import { LISTING_TYPES, LISTING_STATUSES, CLOSE_REASONS, CONTROLLED_COLORS } from '../config/constants.js';

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    thumbUrl: { type: String, required: true },
    alt: { type: String, default: '', maxlength: 140 },
    storageKey: { type: String, required: true },
    mime: { type: String, default: 'image/jpeg' },
  },
  { _id: false }
);

const listingSchema = new mongoose.Schema(
  {
    type: { type: String, enum: LISTING_TYPES, required: true, immutable: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 100 },
    slug: { type: String, required: true, unique: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    description: { type: String, required: true, trim: true, minlength: 20, maxlength: 2000 },
    brand: { type: String, default: '', trim: true, maxlength: 50 },
    colors: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 3 && arr.every((c) => CONTROLLED_COLORS.includes(c)),
        message: 'Up to 3 valid colours allowed.',
      },
    },
    distinguishingFeatures: { type: String, default: '', trim: true, maxlength: 500 },
    privateClues: {
      type: [String],
      default: [],
      select: false,
      validate: {
        validator: (arr) => arr.length <= 5 && arr.every((s) => typeof s === 'string' && s.length <= 200),
        message: 'Up to 5 private clues (max 200 chars each) allowed.',
      },
    },
    eventDate: { type: Date, required: true },
    location: {
      city: { type: String, required: true, trim: true, maxlength: 100 },
      area: { type: String, default: '', trim: true, maxlength: 100 },
    },
    exactLocationNote: { type: String, default: '', trim: true, maxlength: 300, select: false },
    photos: {
      type: [photoSchema],
      default: [],
      validate: [(arr) => arr.length <= 5, 'Maximum 5 photos allowed.'],
    },
    status: { type: String, enum: LISTING_STATUSES, default: 'active' },
    closeReason: { type: String, enum: [...CLOSE_REASONS, null], default: null },
    closedAt: { type: Date, default: null },
    isArchived: { type: Boolean, default: false },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resolvedClaim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', default: null },
    resolvedAt: { type: Date, default: null },
    moderation: {
      hiddenReason: { type: String, default: '' },
      hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      hiddenAt: { type: Date, default: null },
      previousStatus: { type: String, default: null },
      hiddenBySuspension: { type: Boolean, default: false },
      flagged: { type: Boolean, default: false },
    },
    expiresAt: { type: Date, required: true },
    expiryReminderSent: { type: Boolean, default: false },
    renewCount: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

// Indexes per SRS Section 6.4
listingSchema.index(
  { title: 'text', description: 'text', brand: 'text', distinguishingFeatures: 'text' },
  { weights: { title: 10, description: 3, brand: 2, distinguishingFeatures: 2 } }
);
listingSchema.index({ status: 1, type: 1, category: 1, createdAt: -1 });
listingSchema.index({ 'location.city': 1, status: 1, eventDate: -1 });
listingSchema.index({ owner: 1, status: 1, createdAt: -1 });
listingSchema.index({ expiresAt: 1, status: 1 });

// Default query middleware excluding soft-deleted records unless explicitly bypassed (DR-06)
const excludeDeleted = function () {
  if (!this.getOptions().includeDeleted && this.getFilter().deletedAt === undefined) {
    this.where({ deletedAt: null });
  }
};
listingSchema.pre('find', excludeDeleted);
listingSchema.pre('findOne', excludeDeleted);
listingSchema.pre('countDocuments', excludeDeleted);

export default mongoose.model('Listing', listingSchema);
