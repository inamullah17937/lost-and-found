import mongoose from 'mongoose';

const passwordResetTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

// Purge 30 minutes after expiry (SRS 6.5)
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 1800 });

export default mongoose.model('PasswordResetToken', passwordResetTokenSchema);
