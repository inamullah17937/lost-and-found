import mongoose from 'mongoose';
import { REPORT_TARGET_TYPES, REPORT_REASONS, REPORT_STATUSES } from '../config/constants.js';

const internalNoteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: REPORT_TARGET_TYPES, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    snapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    internalNotes: { type: [internalNoteSchema], default: [] },
    action: {
      type: { type: String, default: null },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      at: { type: Date, default: null },
      note: { type: String, default: '' },
    },
  },
  { timestamps: true, versionKey: false }
);

reportSchema.index({ status: 1, createdAt: 1 });
reportSchema.index(
  { reporter: 1, targetType: 1, target: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } }
);

export default mongoose.model('Report', reportSchema);
