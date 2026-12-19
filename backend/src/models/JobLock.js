import mongoose from 'mongoose';

const jobLockSchema = new mongoose.Schema(
  {
    jobName: { type: String, required: true, unique: true },
    lockedUntil: { type: Date, required: true },
    lockedBy: { type: String, required: true },
  },
  { versionKey: false }
);

export default mongoose.model('JobLock', jobLockSchema);
