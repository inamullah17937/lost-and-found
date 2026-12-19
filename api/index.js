import app from '../backend/src/app.js';
import { connectDB } from '../backend/src/config/db.js';
import { env } from '../backend/src/config/env.js';

export default async function handler(req, res) {
  try {
    await connectDB(env.mongodbUri);
  } catch (err) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection unavailable. Please try again shortly.',
      },
    });
  }
  return app(req, res);
}
