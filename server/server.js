const path = require('path');
const app = require('./app');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { verifySmtpConnection } = require('./services/emailService');
const { processDueReminders } = require('./services/medicineReminderService');

// Load environment variables from server/.env regardless of CWD
dotenv.config({ path: path.resolve(__dirname, '.env') });

// Connect to Database
connectDB();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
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
});
