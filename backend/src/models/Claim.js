import mongoose from 'mongoose';
import { CLAIM_DIRECTIONS, CLAIM_STATUSES, REJECTION_REASONS } from '../config/constants.js';

const historyEntrySchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    from: { type: String, default: null },
    to: { type: String, required: true },
    note: { type: String, default: '', maxlength: 500 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, maxlength: 200 },
    answer: { type: String, required: true, minlength: 1, maxlength: 300 },
  },
  { _id: false }
);

const evidencePhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    thumbUrl: { type: String, required: true },
    alt: { type: String, default: '', maxlength: 140 },
    storageKey: { type: String, required: true },
    mime: { type: String, default: 'image/jpeg' },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    finder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    direction: { type: String, enum: CLAIM_DIRECTIONS, default: 'claim' },
    lostListing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', default: null },
    statement: { type: String, required: true, trim: true, minlength: 20, maxlength: 1000 },
    answers: { type: [answerSchema], default: [] },
    privateCluesSnapshot: { type: [String], default: [], select: false },
    evidencePhotos: {
      type: [evidencePhotoSchema],
      default: [],
      validate: [(arr) => arr.length <= 3, 'Maximum 3 evidence photos allowed.'],
    },
    status: { type: String, enum: CLAIM_STATUSES, default: 'submitted' },
    rejectionReason: { type: String, enum: [...REJECTION_REASONS, null], default: null },
    decisionNote: { type: String, default: '', maxlength: 500 },
    infoRequestMessage: { type: String, default: '', maxlength: 500 },
    supplementaryAnswer: { type: String, default: '', maxlength: 500 },
    dispute: {
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      escalatedBy: { type: String, enum: ['claimant', 'finder', null], default: null },
      reason: { type: String, default: '', maxlength: 500 },
      at: { type: Date, default: null },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolution: { type: String, default: '' },
      resolvedAt: { type: Date, default: null },
    },
    handover: {
      finderConfirmedAt: { type: Date, default: null },
      claimantConfirmedAt: { type: Date, default: null },
      reminderSentAt: { type: Date, default: null },
    },
    history: { type: [historyEntrySchema], default: [] },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    rejectedAt: { type: Date, default: null },
    reminded7d: { type: Boolean, default: false },
    reminded21d: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

claimSchema.index({ listing: 1, claimant: 1, status: 1 });
claimSchema.index({ finder: 1, status: 1 });
claimSchema.index({ claimant: 1, status: 1 });
claimSchema.index({ status: 1, createdAt: 1 });
claimSchema.index(
  { listing: 1, claimant: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['submitted', 'info_requested', 'under_review', 'accepted', 'disputed'] },
    },
  }
);

export default mongoose.model('Claim', claimSchema);
