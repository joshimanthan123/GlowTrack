const nodemailer = require('nodemailer');
const EmailLog = require('../models/EmailLog');
const ClinicSettings = require('../models/ClinicSettings');
const User = require('../models/User');

const isValidEmailAddress = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

const isDev = () => process.env.NODE_ENV !== 'production';

let cachedTransporter = null;
let cachedCredentialsKey = '';
let activePortOverride = null;
let activeSecureOverride = null;

const getEmailCredentials = () => {
  const user = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const hasExplicitPort = Boolean(process.env.SMTP_PORT);
  const port = activePortOverride ?? Number(process.env.SMTP_PORT || 465);
  const secureEnv = process.env.SMTP_SECURE;
  const secure = activeSecureOverride !== null
    ? activeSecureOverride
    : (secureEnv !== undefined ? String(secureEnv).toLowerCase() === 'true' : port === 465);
  // For Gmail SMTP, keep From/Reply-To aligned with the authenticated EMAIL_USER
  const configuredFrom = (process.env.EMAIL_FROM || '').trim();
  const fromAddress = configuredFrom && configuredFrom.toLowerCase() === user.toLowerCase()
    ? configuredFrom
    : user;
  return { user, pass, host, port, secure, hasExplicitPort, fromAddress };
};

const getHttpsEmailProvider = () => {
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) return { provider: 'brevo', apiKey: brevoKey };
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) return { provider: 'resend', apiKey: resendKey };
  return null;
};

const isEmailConfigured = () => {
  const { user, pass } = getEmailCredentials();
  return Boolean((user && pass) || getHttpsEmailProvider());
};

const sendViaHttpsProvider = async ({ to, subject, html, text, fromAddress }) => {
  const httpsCfg = getHttpsEmailProvider();
  if (!httpsCfg) return null;

  const senderEmail = fromAddress || (process.env.EMAIL_FROM || process.env.EMAIL_USER || 'onboarding@resend.dev').trim();
  if (httpsCfg.provider === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': httpsCfg.apiKey
      },
      body: JSON.stringify({
        sender: { name: 'GlowTrack', email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html || undefined,
        textContent: text || undefined
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(new Error(data.message || `Brevo HTTP ${res.status}`), { code: `HTTP_${res.status}` });
    }
    return { messageId: data.messageId || `brevo-${Date.now()}`, accepted: [to], rejected: [], provider: 'brevo' };
  }

  // Resend
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${httpsCfg.apiKey}`
    },
    body: JSON.stringify({
      from: `GlowTrack <${senderEmail}>`,
      to: [to],
      subject,
      html: html || undefined,
      text: text || undefined
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.message || `Resend HTTP ${res.status}`), { code: `HTTP_${res.status}` });
  }
  return { messageId: data.id || `resend-${Date.now()}`, accepted: [to], rejected: [], provider: 'resend' };
};

/**
 * Lazily creates or returns the cached Nodemailer SMTP transporter with IPv4 + safe timeouts.
 */
const getTransporter = (portOverride = null, secureOverride = null) => {
  const { user, pass, host, port: defaultPort, secure: defaultSecure } = getEmailCredentials();
  if (!user || !pass) {
    return null;
  }

  const port = portOverride ?? defaultPort;
  const secure = secureOverride !== null ? secureOverride : defaultSecure;
  const credKey = `${host}:${port}:${secure}:${user}:${pass.length}`;
  if (cachedTransporter && cachedCredentialsKey === credKey) {
    return cachedTransporter;
  }

  const transportConfig = {
    host,
    port,
    secure,
    requireTLS: !secure,
    family: 4, // Force IPv4 — Render outbound networking does not support IPv6
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  };

  cachedTransporter = nodemailer.createTransport(transportConfig);
  cachedCredentialsKey = credKey;
  return cachedTransporter;
};

const classifySmtpError = (err) => {
  if (!err) return 'UNKNOWN_ERROR';
  const code = err.code || '';
  const msg = String(err.message || '').toLowerCase();
  if (code === 'EAUTH' || err.responseCode === 535 || msg.includes('invalid login') || msg.includes('username and password')) {
    return 'AUTH_FAILED';
  }
  if (['ETIMEDOUT', 'ECONNECTION', 'ECONNREFUSED', 'ESOCKET', 'ENETUNREACH', 'EAI_AGAIN'].includes(code)) {
    return 'CONNECTION_FAILED';
  }
  if (Number(err.responseCode) >= 550) {
    return 'RECIPIENT_OR_POLICY_REJECTED';
  }
  return code || 'SMTP_ERROR';
};

const getSmtpDiagnosticStatus = () => {
  const { host, port, secure } = getEmailCredentials();
  return {
    envPresent: {
      EMAIL_USER: Boolean((process.env.EMAIL_USER || '').trim()),
      EMAIL_PASS: Boolean((process.env.EMAIL_PASS || '').trim()),
      EMAIL_FROM: Boolean((process.env.EMAIL_FROM || '').trim()),
      SMTP_USER: Boolean((process.env.SMTP_USER || '').trim()),
      SMTP_PASS: Boolean((process.env.SMTP_PASS || '').trim()),
      SMTP_HOST: Boolean((process.env.SMTP_HOST || '').trim()),
      SMTP_PORT: Boolean((process.env.SMTP_PORT || '').trim()),
      SMTP_SECURE: process.env.SMTP_SECURE !== undefined,
      BREVO_API_KEY: Boolean((process.env.BREVO_API_KEY || '').trim()),
      RESEND_API_KEY: Boolean((process.env.RESEND_API_KEY || '').trim())
    },
    httpsProvider: getHttpsEmailProvider()?.provider || null,
    effectiveHost: host,
    effectivePort: port,
    effectiveSecure: secure,
    configured: isEmailConfigured()
  };
};

/**
 * Verifies SMTP connectivity at startup in both development and production (Render).
 * Automatically falls back from port 465 to 587 (STARTTLS) if port 465 is unreachable.
 */
const verifySmtpConnection = async () => {
  const httpsCfg = getHttpsEmailProvider();
  if (httpsCfg) {
    console.log(`[EmailService] HTTPS email provider active (${httpsCfg.provider}, port 443) — bypassing Render SMTP port restrictions.`);
    return { ok: true, provider: httpsCfg.provider, transport: 'https-443' };
  }

  const { user, host, port, hasExplicitPort } = getEmailCredentials();
  if (!isEmailConfigured()) {
    console.warn('[EmailService] SMTP not configured (EMAIL_USER/EMAIL_PASS missing). Outgoing emails will be skipped.');
    return { ok: false, reason: 'email_not_configured' };
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log(`[EmailService] SMTP verified and ready (${host}:${port}, user=${user})`);
    return { ok: true, user, host, port };
  } catch (error) {
    const category = classifySmtpError(error);
    console.error(`[EmailService] SMTP verification failed on ${host}:${port} [${category}]: ${error.message}`);

    if (!hasExplicitPort && port === 465 && category === 'CONNECTION_FAILED') {
      try {
        console.log(`[EmailService] Retrying SMTP verification via STARTTLS on ${host}:587...`);
        const fallbackTransporter = getTransporter(587, false);
        await fallbackTransporter.verify();
        activePortOverride = 587;
        activeSecureOverride = false;
        console.log(`[EmailService] SMTP verified via STARTTLS fallback (${host}:587, user=${user})`);
        return { ok: true, user, host, port: 587, fallbackUsed: true };
      } catch (fallbackErr) {
        console.error(`[EmailService] SMTP fallback ${host}:587 also failed [${classifySmtpError(fallbackErr)}]: ${fallbackErr.message}`);
      }
    }
    return { ok: false, reason: error.message, category };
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
      text,
      metadata
    }).catch(() => {});
    return { sent: false, reason: 'invalid_recipient_email' };
  }

  // Deduplication check when eventKey is provided
  if (eventKey) {
    const alreadySent = await EmailLog.findOne({ eventKey, status: 'sent' }).select('_id messageId').lean().catch(() => null);
    if (alreadySent) {
      console.log(`[EmailService] Duplicate email prevented for eventKey="${eventKey}" (to=${recipient})`);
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
      text,
      metadata
    }).catch(() => {});
    console.log(`[EmailService] Skipped "${subject}" -> ${recipient} (EMAIL_USER or EMAIL_PASS not configured)`);
    return { sent: false, skipped: true, reason: 'email_not_configured' };
  }

  const { fromAddress } = getEmailCredentials();
  if (getHttpsEmailProvider()) {
    try {
      const info = await sendViaHttpsProvider({ to: recipient, subject, html, text, fromAddress });
      if (logDoc) {
        logDoc.status = 'sent';
        logDoc.messageId = info.messageId || '';
        logDoc.attempts = 1;
        logDoc.error = '';
        logDoc.sentAt = new Date();
        await logDoc.save().catch(() => {});
      }
      console.log(`[EmailService] Sent via ${info.provider} "${subject}" -> ${recipient} | messageId=${info.messageId}`);
      return { sent: true, messageId: info.messageId, accepted: info.accepted, rejected: info.rejected, logId: logDoc?._id, attempts: 1 };
    } catch (err) {
      if (logDoc) {
        logDoc.status = 'failed';
        logDoc.attempts = 1;
        logDoc.error = err.message;
        await logDoc.save().catch(() => {});
      }
      console.error(`[EmailService] HTTPS provider failed "${subject}" -> ${recipient} | error=${err.message}`);
      return { sent: false, reason: err.message, errorCode: err.code || '', category: 'HTTPS_PROVIDER_ERROR', logId: logDoc?._id };
    }
  }

  let transporter = getTransporter();

  const logDoc = await EmailLog.create({
    to: recipient,
    subject,
    template,
    eventKey,
    status: 'pending',
    html,
    text,
    metadata
  }).catch(() => null);

  let lastError = null;
  const totalAttempts = Math.max(1, maxRetries + 1);

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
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

      console.log(`[EmailService] Sent "${subject}" -> ${recipient} | template=${template} | messageId=${info.messageId} (attempt ${attempt})`);

      return {
        sent: true,
        messageId: info.messageId,
        accepted: info.accepted || [],
        rejected: info.rejected || [],
        logId: logDoc?._id,
        attempts: attempt
      };
    } catch (err) {
      lastError = err;
      const category = classifySmtpError(err);
      const { host, port, hasExplicitPort } = getEmailCredentials();
      if (!hasExplicitPort && port === 465 && category === 'CONNECTION_FAILED') {
        console.warn(`[EmailService] ${host}:465 failed [${category}]; switching transporter to ${host}:587 (STARTTLS)`);
        activePortOverride = 587;
        activeSecureOverride = false;
        cachedTransporter = null;
        transporter = getTransporter(587, false);
        continue;
      }
      if (attempt < totalAttempts && isTransientSmtpError(err)) {
        await sleep(500 * attempt);
        continue;
      }
      break;
    }
  }

  const errorMessage = lastError?.message || 'Unknown SMTP delivery error';
  const errorCode = lastError?.code || '';
  const category = classifySmtpError(lastError);
  if (logDoc) {
    logDoc.status = 'failed';
    logDoc.attempts = totalAttempts;
    logDoc.error = errorMessage;
    await logDoc.save().catch(() => {});
  }

  console.error(`[EmailService] Failed "${subject}" -> ${recipient} [${category}${errorCode ? `/${errorCode}` : ''}] | error=${errorMessage}`);
  return {
    sent: false,
    reason: errorMessage,
    errorCode,
    category,
    responseCode: lastError?.responseCode || null,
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
    .select('-html')
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Math.max(1, Number(limit) || 50)))
    .lean();
};

let isProcessingQueue = false;

/**
 * Persists an email job to MongoDB (EmailLog status='pending') so it survives Render
 * restarts/sleeps, then triggers immediate non-blocking background delivery.
 */
const queueEmail = async ({
  to,
  subject,
  html = '',
  text = '',
  template = 'custom',
  eventKey = '',
  metadata = {},
  bypassSettings = false
}) => {
  const recipient = (to || '').trim().toLowerCase();
  if (!recipient || !subject) {
    return { queued: false, reason: 'missing_recipient_or_subject' };
  }
  if (!isValidEmailAddress(recipient)) {
    return { queued: false, reason: 'invalid_recipient_email' };
  }

  if (eventKey) {
    const existing = await EmailLog.findOne({
      eventKey,
      status: { $in: ['sent', 'pending', 'processing'] }
    })
      .select('_id status')
      .lean()
      .catch(() => null);
    if (existing) {
      return { queued: false, duplicatePrevented: true, logId: existing._id };
    }
  }

  const logDoc = await EmailLog.create({
    to: recipient,
    subject,
    template,
    eventKey,
    status: 'pending',
    html,
    text,
    metadata: { ...metadata, bypassSettings: Boolean(bypassSettings) }
  });

  setImmediate(() => {
    processPendingEmails({ limit: 10 }).catch(() => {});
  });

  return { queued: true, logId: logDoc._id };
};

/**
 * Processes pending EmailLog jobs from MongoDB (also recovers stale 'processing' jobs > 2 mins old).
 */
const processPendingEmails = async ({ limit = 10 } = {}) => {
  if (isProcessingQueue) return { processed: 0, skippedConcurrent: true };
  isProcessingQueue = true;
  let processed = 0;

  try {
    // Recover any jobs left in 'processing' if Render restarted mid-send (> 2 minutes ago)
    const staleCutoff = new Date(Date.now() - 2 * 60 * 1000);
    await EmailLog.updateMany(
      { status: 'processing', createdAt: { $lt: staleCutoff } },
      { $set: { status: 'pending' } }
    ).catch(() => {});

    for (let i = 0; i < limit; i += 1) {
      const job = await EmailLog.findOneAndUpdate(
        { status: 'pending' },
        { $set: { status: 'processing' } },
        { sort: { createdAt: 1 }, new: true }
      );
      if (!job) break;

      processed += 1;
      const bypassSettings = Boolean(job.metadata?.bypassSettings);

      if (!bypassSettings) {
        const settings = await ClinicSettings.getSingleton().catch(() => null);
        if (settings && settings.emailNotificationsEnabled === false) {
          job.status = 'skipped';
          job.error = 'disabled_in_clinic_settings';
          await job.save().catch(() => {});
          continue;
        }
        const userDoc = await User.findOne({ email: job.to }).select('emailPreferences').lean().catch(() => null);
        const prefs = userDoc?.emailPreferences;
        if (prefs && prefs.enabled === false) {
          job.status = 'skipped';
          job.error = 'disabled_by_user_preference';
          await job.save().catch(() => {});
          continue;
        }
      }

      if (!isEmailConfigured()) {
        job.status = 'skipped';
        job.error = 'EMAIL_USER or EMAIL_PASS not configured';
        await job.save().catch(() => {});
        continue;
      }

      const { fromAddress } = getEmailCredentials();
      if (getHttpsEmailProvider()) {
        try {
          const info = await sendViaHttpsProvider({
            to: job.to,
            subject: job.subject,
            html: job.html,
            text: job.text,
            fromAddress
          });
          job.status = 'sent';
          job.messageId = info.messageId || '';
          job.attempts = (job.attempts || 0) + 1;
          job.error = '';
          job.sentAt = new Date();
          await job.save().catch(() => {});
          console.log(`[EmailQueue] Sent via ${info.provider} "${job.subject}" -> ${job.to} | messageId=${info.messageId}`);
        } catch (err) {
          job.status = 'failed';
          job.attempts = (job.attempts || 0) + 1;
          job.error = err.message;
          await job.save().catch(() => {});
          console.error(`[EmailQueue] HTTPS provider failed "${job.subject}" -> ${job.to} | error=${err.message}`);
        }
        continue;
      }

      let transporter = getTransporter();
      let sent = false;
      let lastErr = null;

      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          const info = await transporter.sendMail({
            from: { name: 'GlowTrack', address: fromAddress },
            replyTo: { name: 'GlowTrack', address: fromAddress },
            to: job.to,
            subject: job.subject,
            text: job.text || undefined,
            html: job.html || undefined
          });
          job.status = 'sent';
          job.messageId = info.messageId || '';
          job.attempts = (job.attempts || 0) + attempt;
          job.error = '';
          job.sentAt = new Date();
          await job.save().catch(() => {});
          console.log(`[EmailQueue] Sent "${job.subject}" -> ${job.to} | messageId=${info.messageId}`);
          sent = true;
          break;
        } catch (err) {
          lastErr = err;
          const category = classifySmtpError(err);
          const { host, port, hasExplicitPort } = getEmailCredentials();
          if (!hasExplicitPort && port === 465 && category === 'CONNECTION_FAILED') {
            activePortOverride = 587;
            activeSecureOverride = false;
            cachedTransporter = null;
            transporter = getTransporter(587, false);
            continue;
          }
          if (attempt < 2 && isTransientSmtpError(err)) {
            await sleep(400);
            continue;
          }
          break;
        }
      }

      if (!sent) {
        job.status = 'failed';
        job.attempts = (job.attempts || 0) + 2;
        job.error = lastErr?.message || 'Unknown SMTP delivery error';
        await job.save().catch(() => {});
        console.error(`[EmailQueue] Failed "${job.subject}" -> ${job.to} | error=${job.error}`);
      }
    }

    return { processed };
  } finally {
    isProcessingQueue = false;
  }
};

module.exports = {
  isEmailConfigured,
  getSmtpDiagnosticStatus,
  verifySmtpConnection,
  sendEmail,
  queueEmail,
  processPendingEmails,
  retryEmailLog,
  getEmailLogs
};
