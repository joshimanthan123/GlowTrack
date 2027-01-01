const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

/**
 * Safely migrate any existing users with role 'admin' to 'receptionist'.
 * Idempotent: safe to run multiple times without affecting other users.
 */
async function migrateAdminToReceptionist() {
  const result = await User.updateMany(
    { role: 'admin' },
    { $set: { role: 'receptionist' } }
  );

  const migratedCount = result.modifiedCount || 0;
  if (migratedCount > 0) {
    console.log(`[Migration] Migrated ${migratedCount} admin user(s) to receptionist role.`);
    await AuditLog.create({
      actorName: 'System Migration',
      actorRole: 'system',
      action: 'MIGRATION_ADMIN_TO_RECEPTIONIST',
      targetType: 'User',
      details: `Migrated ${migratedCount} existing admin account(s) to receptionist role.`,
      severity: 'info'
    }).catch(() => {});
  }

  return { migratedCount };
}

/**
 * Initialize the private Developer (System Administrator) account from backend
 * environment variables if no Developer account exists yet.
 */
async function ensureDeveloperAccount() {
  const devEmail = (process.env.DEVELOPER_EMAIL || '').trim().toLowerCase();
  const devPassword = process.env.DEVELOPER_PASSWORD || '';
  const devName = (process.env.DEVELOPER_NAME || 'System Developer').trim();

  if (!devEmail || !devPassword) {
    return { created: false, reason: 'DEVELOPER_EMAIL or DEVELOPER_PASSWORD not configured' };
  }

  const existingDev = await User.findOne({ role: 'developer' }).select('_id email');
  if (existingDev) {
    return { created: false, reason: 'Developer account already exists' };
  }

  const existingEmailUser = await User.findOne({ email: devEmail }).select('_id role');
  if (existingEmailUser) {
    return { created: false, reason: 'Configured DEVELOPER_EMAIL is already in use by another account' };
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(devPassword, salt);

  const developer = await User.create({
    name: devName,
    email: devEmail,
    password: hashedPassword,
    role: 'developer',
    provider: 'local',
    isApproved: true,
    isVerified: true,
    status: 'active'
  });

  await AuditLog.create({
    actorId: developer._id,
    actorName: developer.name,
    actorRole: 'developer',
    action: 'DEVELOPER_INITIALIZED',
    targetType: 'User',
    targetId: developer._id.toString(),
    details: 'Initial Developer account created from environment configuration.',
    severity: 'info'
  }).catch(() => {});

  console.log(`[Init] Private Developer account initialized (${devEmail}).`);
  return { created: true, developerId: developer._id.toString() };
}

async function recordAuditLog({
  req = null,
  actor = null,
  action,
  targetType = 'System',
  targetId = '',
  details = '',
  metadata = {},
  severity = 'info'
}) {
  try {
    const actorUser = actor || req?.user || null;
    const ip = req
      ? req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || ''
      : '';

    await AuditLog.create({
      actorId: actorUser?._id || null,
      actorName: actorUser?.name || 'System',
      actorRole: actorUser?.role || 'system',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      metadata,
      ipAddress: ip,
      severity
    });
  } catch (err) {
    console.error('AuditLog write error:', err.message);
  }
}

module.exports = {
  migrateAdminToReceptionist,
  ensureDeveloperAccount,
  recordAuditLog
};
