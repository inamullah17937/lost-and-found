import mongoose from 'mongoose';
import { env } from './env.js';

let isReplicaSet = false;

/**
 * Connect to MongoDB with pooling and automatic replica-set detection.
 */
export const connectDB = async (uri = env.mongodbUri) => {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
  });
  try {
    const admin = conn.connection.db.admin();
    const status = await admin.command({ hello: 1 });
    isReplicaSet = Boolean(status.setName);
  } catch {
    isReplicaSet = false;
  }
  return conn;
};

export const getDbHealth = () => {
  const states = { 0: 'down', 1: 'up', 2: 'connecting', 3: 'disconnecting' };
  return states[mongoose.connection.readyState] || 'down';
};

export const supportsTransactions = () => isReplicaSet;

/**
 * Run a callback inside a MongoDB transaction when replica set is available,
 * otherwise execute directly without a session (DR-02).
 */
export const runInTransaction = async (fn) => {
  if (!isReplicaSet) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
