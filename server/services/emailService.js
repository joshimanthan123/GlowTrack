const nodemailer = require('nodemailer');
const EmailLog = require('../models/EmailLog');
const ClinicSettings = require('../models/ClinicSettings');
const User = require('../models/User');

const isValidEmailAddress = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

const isDev = () => process.env.NODE_ENV !== 'production';

const getEmailCredentials = () => {
  const user = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim().toLowerCase();
  const port = Number(process.env.SMTP_PORT || 465);
  const secret = process.env.EMAIL_PASS || process.env.SMTP_PASS || '';
  // Google displays app passwords in groups of four.
  const pass = host === 'smtp.gmail.com' ? secret.replace(/\s/g, '') : secret;
  // For Gmail SMTP, keep From/Reply-To aligned with the authenticated EMAIL_USER
  const configuredFrom = (process.env.EMAIL_FROM || process.env.SMTP_FROM || '').trim();
  const fromAddress = configuredFrom && configuredFrom.toLowerCase() === user.toLowerCase()
    ? configuredFrom
    : user;
  return { user, pass, fromAddress, host, port };
};

const isEmailConfigured = () => {
  const { user, pass, host, port } = getEmailCredentials();
  if (!user || !pass || !host || !Number.isInteger(port) || port < 1 || port > 65535) return false;
  return host !== 'smtp.gmail.com' || pass.length === 16;
};

const getTransporter = () => {
  const { user, pass, host, port } = getEmailCredentials();
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    auth: { user, pass }
  });
};

/**
 * Verifies Gmail SMTP connectivity during development.
 */
const verifySmtpConnection = async () => {
  const { user } = getEmailCredentials();
  if (!isEmailConfigured()) {
    if (isDev()) {
      console.warn('[EmailService] Gmail SMTP not configured (set EMAIL_USER and a Google App Password in EMAIL_PASS in server/.env). Emails will be skipped.');
    }
    return { ok: false, reason: 'email_not_configured' };
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    if (isDev()) {
      console.log(`[EmailService] Gmail SMTP verified and ready for ${user}`);
    }
    return { ok: true, user };
  } catch (error) {
    console.error(`[EmailService] Gmail SMTP verification failed: ${error.message}`);
    return { ok: false, reason: error.message };
  }
};

const isTransientSmtpError = (err) => {
  if (!err) return false;
  const code = err.code || '';
  const responseCode = Number(err.responseCode || 0);
  return (
    ['ECONNECTION', 'ETIMEDOUT', 'ECONNRESET', 'ESOCKET', 'EAI_AGAIN'].includes(code) ||
    (responseCode >= 400 && responseCode < 500)
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends an email via Gmail SMTP with deduplication, logging, and safe retry on transient errors.
 */
const sendEmail = async ({
  to,
  subject,
  html = '',
  text = '',
  template = 'custom',
  eventKey = '',
  metadata = {},
  bypassSettings = false,
  maxRetries = 2
}) => {
  const recipient = (to || '').trim().toLowerCase();
  // Reset codes belong only in the outgoing message, never in stored mail or retries.
  const logBody = template === 'password_reset' ? {} : { html, text };
  if (!recipient || !subject) {
    return { sent: false, reason: 'missing_recipient_or_subject' };
  }
  if (!isValidEmailAddress(recipient)) {
    await EmailLog.create({
      to: recipient,
      subject,
      template,
      eventKey,
      status: 'failed',
      error: 'Invalid recipient email address format',
      ...logBody,
      metadata
    }).catch(() => {});
    return { sent: false, reason: 'invalid_recipient_email' };
  }

  // Deduplication check when eventKey is provided
  if (eventKey) {
    const alreadySent = await EmailLog.findOne({ eventKey, status: 'sent' }).select('_id messageId').lean().catch(() => null);
    if (alreadySent) {
      if (isDev()) {
        console.log(`[EmailService] Duplicate email prevented for eventKey="${eventKey}" (to=${recipient})`);
      }
      return { sent: false, skipped: true, duplicatePrevented: true, messageId: alreadySent.messageId };
    }
  }

  // Respect ClinicSettings & per-patient emailPreferences unless explicitly bypassed (e.g. password reset / test email)
  if (!bypassSettings) {
    const settings = await ClinicSettings.getSingleton().catch(() => null);
    if (settings && settings.emailNotificationsEnabled === false) {
      return { sent: false, skipped: true, reason: 'disabled_in_clinic_settings' };
    }

    const userDoc = await User.findOne({ email: recipient }).select('emailPreferences').lean().catch(() => null);
    const prefs = userDoc?.emailPreferences;
    if (prefs) {
      if (prefs.enabled === false) {
        return { sent: false, skipped: true, reason: 'disabled_by_user_preference' };
      }
      const isAppt = template.startsWith('appointment_') || template.includes('clinic');
      const isOrder = template.startsWith('order_');
      const isRx = template === 'prescription_available';
      if ((isAppt && prefs.appointments === false) || (isOrder && prefs.orders === false) || (isRx && prefs.prescriptions === false)) {
        return { sent: false, skipped: true, reason: 'disabled_by_user_category_preference' };
      }
    }
  }

  if (!isEmailConfigured()) {
    await EmailLog.create({
      to: recipient,
      subject,
      template,
      eventKey,
      status: 'skipped',
      error: 'EMAIL_USER or EMAIL_PASS not configured',
      ...logBody,
      metadata
    }).catch(() => {});
    if (isDev()) {
      console.log(`[EmailService] Skipped "${subject}" -> ${recipient} (Gmail SMTP credentials not configured)`);
    }
    return { sent: false, skipped: true, reason: 'email_not_configured' };
  }

  const { fromAddress } = getEmailCredentials();
  const transporter = getTransporter();

  const logDoc = await EmailLog.create({
    to: recipient,
    subject,
    template,
    eventKey,
    status: 'pending',
    ...logBody,
    metadata
  }).catch(() => null);

  let lastError = null;
  let attempts = 0;
  const totalAttempts = Math.max(1, maxRetries + 1);

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    attempts = attempt;
    try {
      const info = await transporter.sendMail({
        from: { name: 'GlowTrack', address: fromAddress },
        replyTo: { name: 'GlowTrack', address: fromAddress },
        to: recipient,
        subject,
        text: text || undefined,
        html: html || undefined
      });

      if (logDoc) {
        logDoc.status = 'sent';
        logDoc.messageId = info.messageId || '';
        logDoc.attempts = attempt;
        logDoc.error = '';
        logDoc.sentAt = new Date();
        await logDoc.save().catch(() => {});
      }

      if (isDev()) {
        console.log(`[EmailService] Sent "${subject}" -> ${recipient} | messageId=${info.messageId} (attempt ${attempt})`);
      }

      return {
        sent: true,
        messageId: info.messageId,
        logId: logDoc?._id,
        attempts: attempt
      };
    } catch (err) {
      lastError = err;
      if (attempt < totalAttempts && isTransientSmtpError(err)) {
        await sleep(500 * attempt);
        continue;
      }
      break;
    }
  }

  const errorMessage = template === 'password_reset'
    ? 'Password reset delivery failed (' + (lastError?.code || 'SMTP') + ')'
    : lastError?.message || 'Unknown SMTP delivery error';
  if (logDoc) {
    logDoc.status = 'failed';
    logDoc.attempts = attempts;
    logDoc.error = errorMessage;
    await logDoc.save().catch(() => {});
  }

  console.error(`[EmailService] Failed "${subject}" -> ${recipient} | error=${errorMessage}`);
  return {
    sent: false,
    reason: errorMessage,
    logId: logDoc?._id
  };
};

/**
 * Safely retries a previously failed EmailLog record without duplicating already-sent events.
 */
const retryEmailLog = async (logId) => {
  const existing = await EmailLog.findById(logId);
  if (!existing) {
    throw new Error('Email log record not found');
  }
  if (existing.template === 'password_reset') {
    return { sent: false, skipped: true, message: 'Request a new code from the sign-in page.' };
  }
  if (existing.status === 'sent') {
    return { sent: false, skipped: true, duplicatePrevented: true, message: 'Email was already sent successfully' };
  }
  if (existing.eventKey) {
    const sentMatch = await EmailLog.findOne({ eventKey: existing.eventKey, status: 'sent' }).lean();
    if (sentMatch) {
      return { sent: false, skipped: true, duplicatePrevented: true, message: 'An email for this event was already delivered' };
    }
  }

  return sendEmail({
    to: existing.to,
    subject: existing.subject,
    html: existing.html,
    text: existing.text,
    template: existing.template,
    eventKey: existing.eventKey,
    metadata: { ...(existing.metadata || {}), retriedFromLogId: existing._id.toString() },
    bypassSettings: true
  });
};

/**
 * Returns recent email delivery logs for admin diagnostics (no credentials exposed).
 */
const getEmailLogs = async ({ status, limit = 50 } = {}) => {
  const query = {};
  if (status && status !== 'all') {
    query.status = status;
  }
  return EmailLog.find(query)
    .select('-html -text')
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Math.max(1, Number(limit) || 50)))
    .lean();
};

module.exports = {
  isEmailConfigured,
  verifySmtpConnection,
  sendEmail,
  retryEmailLog,
  getEmailLogs
};
