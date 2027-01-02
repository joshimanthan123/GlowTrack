const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from server/.env regardless of CWD (no-op on Render)
dotenv.config({ path: path.resolve(__dirname, '.env') });

const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { verifySmtpConnection, processPendingEmails } = require('./services/emailService');
const { processDueReminders } = require('./services/medicineReminderService');

const PORT = process.env.PORT || 5000;
let server = null;
let reminderInterval = null;
let isProcessingReminders = false;
let isShuttingDown = false;

const exitWithError = (message) => {
  console.error(message);
  setTimeout(() => process.exit(1), 150);
};

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET) {
    exitWithError('Fatal Startup Error: JWT_SECRET must be set in production.');
    return;
  }
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.warn('[Startup] Cloudinary credentials are incomplete; uploads will fall back to ephemeral local disk.');
  }
}

const startServer = async () => {
  console.log('[Startup] Initializing GlowTrack server...', {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: PORT,
    hasMongoUri: Boolean(process.env.MONGODB_URI),
    hasJwtSecret: Boolean(process.env.JWT_SECRET)
  });
  // Do not accept requests until MongoDB and startup initialization are complete.
  await connectDB();

  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);

    if (process.env.NODE_ENV !== 'test') {
      verifySmtpConnection()
        .then(() => processPendingEmails({ limit: 15 }))
        .catch(() => {});
    }

    if (process.env.NODE_ENV !== 'test') {
      reminderInterval = setInterval(async () => {
        if (isProcessingReminders || isShuttingDown) return;
        isProcessingReminders = true;
        try {
          await processDueReminders();
          await processPendingEmails({ limit: 15 });
        } catch (err) {
          console.error('Background Scheduler Error:', err.message);
        } finally {
          isProcessingReminders = false;
        }
      }, 30 * 1000);
    }
  });

  server.on('error', (err) => {
    console.error('HTTP Server Error:', err);
    process.exit(1);
  });
};

const shutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  if (reminderInterval) {
    clearInterval(reminderInterval);
    reminderInterval = null;
  }

  const closeDatabase = () => {
    mongoose.connection.close(false)
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('MongoDB shutdown error:', err.message);
        process.exit(0);
      });
  };

  if (server) {
    server.close(closeDatabase);
  } else {
    closeDatabase();
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer().catch((err) => {
  console.error('Fatal Startup Error:', err.message);
  process.exit(1);
});
