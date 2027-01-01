/**
 * Standalone Gmail SMTP test script for GlowTrack development & testing.
 * Usage:
 *   node scripts/testEmail.js [recipient-email@gmail.com]
 */
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../.env');
const envResult = dotenv.config({ path: envPath });
if (envResult.error) {
  console.warn(`Warning: Could not load ${envPath}: ${envResult.error.message}`);
}

const connectDB = require('../config/db');
const mongoose = require('mongoose');
const { verifySmtpConnection, sendEmail, isEmailConfigured } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

const run = async () => {
  const recipient = process.argv[2] || process.env.EMAIL_USER || process.env.SMTP_USER;

  console.log('--- GlowTrack Gmail SMTP Test ---');
  console.log('EMAIL_USER configured:', Boolean(process.env.EMAIL_USER));
  console.log('EMAIL_PASS configured:', Boolean(process.env.EMAIL_PASS));

  if (!isEmailConfigured()) {
    console.error('Error: EMAIL_USER and EMAIL_PASS must be set in server/.env before running this test.');
    process.exit(1);
  }

  if (!recipient) {
    console.error('Error: Provide a recipient email as an argument or set EMAIL_USER.');
    process.exit(1);
  }

  await connectDB();

  console.log(`1. Verifying SMTP connection...`);
  const verifyResult = await verifySmtpConnection();
  if (!verifyResult.ok) {
    console.error('SMTP verification failed:', verifyResult.reason);
    await mongoose.connection.close();
    process.exit(1);
  }

  console.log(`2. Sending HTML test email to ${recipient}...`);
  const tpl = emailTemplates.testEmail({ recipient });
  const sendResult = await sendEmail({
    to: recipient,
    subject: tpl.subject,
    html: tpl.html,
    text: tpl.text,
    template: tpl.template,
    bypassSettings: true
  });

  console.log('3. Result:', sendResult);

  console.log('4. Testing error handling with invalid recipient...');
  const errResult = await sendEmail({
    to: '',
    subject: 'Invalid Test',
    text: 'Should fail cleanly'
  });
  console.log('   Invalid recipient result:', errResult);

  await mongoose.connection.close();
  process.exit(sendResult.sent ? 0 : 1);
};

run().catch(async (err) => {
  console.error('Test script error:', err.message);
  try { await mongoose.connection.close(); } catch {}
  process.exit(1);
});
