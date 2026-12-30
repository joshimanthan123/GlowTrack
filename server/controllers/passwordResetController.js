const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { sendEmail, isEmailConfigured } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

const expiresInMinutes = 10;
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const digestCode = (email, code) => crypto.createHmac('sha256', process.env.JWT_SECRET)
  .update('password-reset:' + email + ':' + code).digest('hex');

async function deliverCode(user, code, digest) {
  try {
    const result = await sendEmail({
      ...emailTemplates.passwordReset({ code, expiresInMinutes }),
      to: user.email,
      bypassSettings: true,
      maxRetries: 1
    });
    if (result.sent) return;
  } catch {
    console.error('Password reset email delivery failed.');
  }
  // A late SMTP failure must not cancel a newer request.
  await User.updateOne({ _id: user._id, 'passwordReset.digest': digest }, {
    $unset: { passwordReset: 1 }
  });
}

async function forgotPassword(req, res, next) {
  try {
    if (!isEmailConfigured()) {
      return res.status(503).json({ message: 'Email delivery is unavailable. Contact your clinic for help signing in.' });
    }
    const email = normalizeEmail(req.body.email);
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    const code = crypto.randomInt(100000, 1000000).toString();
    const digest = digestCode(email, code);
    const now = Date.now();
    const user = await User.findOneAndUpdate({
      email,
      status: 'active',
      $or: [
        { 'passwordReset.resendAt': { $exists: false } },
        { 'passwordReset.resendAt': { $lte: new Date(now) } }
      ]
    }, {
      $set: { passwordReset: {
        digest,
        attemptsLeft: 5,
        expiresAt: new Date(now + expiresInMinutes * 60000),
        resendAt: new Date(now + 60000)
      } }
    }).select('_id email');

    // Keep the public response independent of account existence and SMTP latency.
    if (user) {
      deliverCode(user, code, digest).catch(() => console.error('Failed to clear undelivered reset code.'));
    }
    res.status(202).json({
      message: 'If this email is registered, check your inbox for a six-digit code. It expires in 10 minutes.'
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const { code, password } = req.body;
    const invalid = () => res.status(400).json({ message: 'Invalid or expired code. Check the latest email or request a new code.' });
    if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) return invalid();
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Use at least 8 characters and at most 72 bytes for the new password.' });
    }
    const digest = digestCode(email, code);
    const active = {
      email,
      status: 'active',
      'passwordReset.expiresAt': { $gt: new Date() },
      'passwordReset.attemptsLeft': { $gt: 0 }
    };
    const match = { ...active, 'passwordReset.digest': digest };
    if (!await User.exists(match)) {
      await User.updateOne({ ...active, 'passwordReset.digest': { $ne: digest } }, {
        $inc: { 'passwordReset.attemptsLeft': -1 }
      });
      return invalid();
    }

    const hash = await bcrypt.hash(password, 10);
    // Consume the code and replace the password atomically, even for concurrent submissions.
    const updated = await User.updateOne({ ...match, 'passwordReset.expiresAt': { $gt: new Date() } }, {
      $set: { password: hash, mustChangePassword: false },
      $inc: { sessionVersion: 1 },
      $unset: { passwordReset: 1 }
    });
    if (!updated.modifiedCount) return invalid();
    res.json({ message: 'Password updated. Sign in with your new password.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { forgotPassword, resetPassword };
