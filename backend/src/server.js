import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { startScheduler } from './jobs/scheduler.js';
import { logger } from './utils/logger.js';

let server;
let cronTasks = [];

const shutdown = async (signal) => {
  logger.info('graceful_shutdown_start', { signal });
  for (const task of cronTasks) {
    task.stop?.();
  }
  if (server) {
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      logger.info('graceful_shutdown_complete');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('unhandled_rejection', { message: String(reason) });
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.error('uncaught_exception', { message: err.message, stack: err.stack });
  shutdown('uncaughtException');
});

const start = async () => {
  try {
    await connectDB(env.mongodbUri);
    logger.info('mongodb_connected');
  } catch (err) {
    logger.error('mongodb_initial_connect_failed', { message: err.message });
    // Keep process alive or exit cleanly; Mongoose auto-reconnects if DB comes up
  }

  cronTasks = startScheduler();
  server = app.listen(env.port, () => {
    logger.info('server_listening', { port: env.port, env: env.nodeEnv });
    console.log(`Lost & Found API listening on http://localhost:${env.port}`);
  });
};

start();
