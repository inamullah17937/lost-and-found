import mongoose from 'mongoose';

const matchSuggestionSchema = new mongoose.Schema(
  {
    lostListing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    foundListing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    reasons: { type: [String], default: [] },
    dismissedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: ['active', 'stale'], default: 'active' },
  },
  { timestamps: true, versionKey: false }
);

matchSuggestionSchema.index({ lostListing: 1, foundListing: 1 }, { unique: true });
matchSuggestionSchema.index({ foundListing: 1, score: -1 });
matchSuggestionSchema.index({ lostListing: 1, score: -1 });

export default mongoose.model('MatchSuggestion', matchSuggestionSchema);
