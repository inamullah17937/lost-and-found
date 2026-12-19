import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    context: { type: String, enum: ['listing', 'claim'], required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', default: null },
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: [(arr) => arr.length === 2, 'Conversation must have exactly two participants.'],
    },
    lastMessageAt: { type: Date, default: Date.now },
    lastMessagePreview: { type: String, default: '', maxlength: 140 },
    unread: { type: Map, of: Number, default: {} },
    blockedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isReadOnly: { type: Boolean, default: false },
    readOnlyAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });
conversationSchema.index(
  { context: 1, listing: 1, participants: 1 },
  { unique: true, partialFilterExpression: { context: 'listing' } }
);
conversationSchema.index({ claim: 1 }, { sparse: true });

export default mongoose.model('Conversation', conversationSchema);
