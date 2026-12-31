const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from server/.env regardless of CWD (no-op on Render)
// Must run before requiring app, db, or services that read process.env on module load
dotenv.config({ path: path.resolve(__dirname, '.env') });

const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { verifySmtpConnection } = require('./services/emailService');
const { processDueReminders } = require('./services/medicineReminderService');

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET) {
    console.error('Fatal Startup Error: JWT_SECRET must be set in production.');
    process.exit(1);
  }
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.warn('[Startup] Cloudinary credentials are incomplete; uploads will fall back to ephemeral local disk.');
  }
}

// Connect to Database
connectDB();

const PORT = process.env.PORT || 5000;
let reminderInterval = null;
let isProcessingReminders = false;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  if (process.env.NODE_ENV !== 'production') {
    verifySmtpConnection().catch(() => {});
  }
  if (process.env.NODE_ENV !== 'test') {
    reminderInterval = setInterval(async () => {
      if (isProcessingReminders) return;
      isProcessingReminders = true;
      try {
        await processDueReminders();
      } catch (err) {
        console.error('Reminder Scheduler Error:', err.message);
      } finally {
        isProcessingReminders = false;
      }
    }, 30 * 1000);
  }
});

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (reminderInterval) {
    clearInterval(reminderInterval);
  }
  server.close(() => {
    mongoose.connection.close(false).then(() => {
      process.exit(0);
    }).catch(() => process.exit(0));
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
