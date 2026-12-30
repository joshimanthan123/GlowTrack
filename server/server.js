const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
if (!process.env.JWT_SECRET) {
  throw new Error('Set JWT_SECRET in server/.env before starting GlowTrack.');
}

const app = require('./app');
const connectDB = require('./config/db');
const { verifySmtpConnection } = require('./services/emailService');
const { processDueReminders } = require('./services/medicineReminderService');

const PORT = process.env.PORT || 5000;

connectDB().then(() => app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  if (process.env.NODE_ENV !== 'production') {
    verifySmtpConnection().catch(() => {});
  }
  if (process.env.NODE_ENV !== 'test') {
    setInterval(() => {
      processDueReminders().catch((err) => {
        console.error('Reminder Scheduler Error:', err.message);
      });
    }, 30 * 1000);
  }
}));
