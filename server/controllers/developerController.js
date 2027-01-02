const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const AppointmentTransaction = require('../models/AppointmentTransaction');
const Prescription = require('../models/Prescription');
const Product = require('../models/Product');
const ClinicSettings = require('../models/ClinicSettings');
const AuditLog = require('../models/AuditLog');
const EmailLog = require('../models/EmailLog');
const PharmacyDispense = require('../models/PharmacyDispense');
const { recordAuditLog } = require('../utils/systemInit');
const {
  isEmailConfigured,
  getSmtpDiagnosticStatus,
  verifySmtpConnection,
  sendEmail,
  retryEmailLog
} = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

const VALID_ROLES = ['patient', 'doctor', 'receptionist', 'pharmacist', 'developer'];
const VALID_STATUSES = ['active', 'suspended', 'pending'];

// @desc    Developer Dashboard Overview
// @route   GET /developer/dashboard
// @access  Private (Developer only)
const getDeveloperDashboard = async (req, res) => {
  try {
    const [
      patients,
      doctors,
      activeDoctors,
      pendingDoctors,
      receptionists,
      pharmacists,
      developers,
      appointments,
      prescriptions,
      products,
      recentActivity,
      paidApptRevenueAgg,
      pharmacySalesAgg
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      User.countDocuments({ role: 'doctor' }),
      User.countDocuments({ role: 'doctor', status: 'active' }),
      User.countDocuments({ role: 'doctor', status: 'pending' }),
      User.countDocuments({ role: 'receptionist' }),
      User.countDocuments({ role: 'pharmacist' }),
      User.countDocuments({ role: 'developer' }),
      Appointment.countDocuments({}),
      Prescription.countDocuments({}),
      Product.countDocuments({}),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(15).lean(),
      AppointmentTransaction.aggregate([
        { $match: { status: 'SUCCESS' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      PharmacyDispense.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]).catch(() => [])
    ]);

    const clinicRevenue = paidApptRevenueAgg?.[0]?.total || 0;
    const pharmacyRevenue = pharmacySalesAgg?.[0]?.total || 0;
    const mem = process.memoryUsage();

    res.json({
      counts: {
        patients,
        doctors,
        activeDoctors,
        pendingDoctors,
        receptionists,
        pharmacists,
        developers,
        appointments,
        prescriptions,
        products
      },
      revenue: {
        clinicRevenue,
        pharmacyRevenue,
        totalRevenue: clinicRevenue + pharmacyRevenue
      },
      recentActivity,
      systemHealth: {
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMB: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMB: Math.round(mem.heapUsed / (1024 * 1024)),
        nodeVersion: process.version,
        emailConfigured: isEmailConfigured(),
        environment: process.env.NODE_ENV || 'development'
      }
    });
  } catch (error) {
    console.error('Developer Dashboard Error:', error.message);
    res.status(500).json({ message: 'Server error loading developer dashboard' });
  }
};

// @desc    Get all users with optional role/status/search filters
// @route   GET /developer/users
// @access  Private (Developer only)
const getAllUsers = async (req, res) => {
  try {
    const { role, status, search } = req.query;
    const query = {};
    if (role && role !== 'all') query.role = role;
    if (status && status !== 'all') query.status = status;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }, { mobileNumber: regex }];
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    console.error('Developer Get Users Error:', error.message);
    res.status(500).json({ message: 'Server error fetching users' });
  }
};

// @desc    Create user account (doctor, receptionist, pharmacist, patient, developer)
// @route   POST /developer/users
// @access  Private (Developer only)
const createUserAccount = async (req, res) => {
  try {
    const { name, email, password, mobileNumber = '', role = 'receptionist', status = 'active', age, gender } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status specified' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'A user with this email already exists' });
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(String(password), salt);

    const created = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      mobileNumber: String(mobileNumber).trim(),
      role,
      status,
      isApproved: role === 'doctor' ? status === 'active' : true,
      isVerified: true,
      mustChangePassword: role !== 'developer',
      age: age ? Number(age) : undefined,
      gender: gender || undefined
    });

    await recordAuditLog({
      req,
      action: 'USER_CREATED',
      targetType: 'User',
      targetId: created._id.toString(),
      details: `Created ${role} account for ${created.email} (${status}).`,
      metadata: { role, status }
    });

    const safeUser = created.toObject();
    delete safeUser.password;
    res.status(201).json(safeUser);
  } catch (error) {
    console.error('Developer Create User Error:', error.message);
    res.status(500).json({ message: 'Server error creating user account' });
  }
};

// @desc    Edit user information & optionally role/status
// @route   PUT /developer/users/:id
// @access  Private (Developer only)
const updateUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { name, email, mobileNumber, age, gender, role, status } = req.body;
    const isSelf = user._id.toString() === req.user._id.toString();

    if (role && role !== user.role) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({ message: 'Invalid role specified' });
      }
      if (isSelf) {
        return res.status(400).json({ message: 'You cannot change your own role' });
      }
      if (user.role === 'developer' && role !== 'developer') {
        const devCount = await User.countDocuments({ role: 'developer', status: 'active' });
        if (devCount <= 1) {
          return res.status(400).json({ message: 'Cannot demote the last active Developer account' });
        }
      }
      user.role = role;
    }

    if (status && status !== user.status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid status specified' });
      }
      if (isSelf && status !== 'active') {
        return res.status(400).json({ message: 'You cannot deactivate your own account' });
      }
      if (user.role === 'developer' && status !== 'active') {
        const devCount = await User.countDocuments({ role: 'developer', status: 'active' });
        if (devCount <= 1) {
          return res.status(400).json({ message: 'Cannot deactivate the last active Developer account' });
        }
      }
      user.status = status;
      if (user.role === 'doctor') {
        user.isApproved = status === 'active';
      }
    }

    if (name !== undefined) user.name = String(name).trim();
    if (email !== undefined) {
      const normalized = String(email).trim().toLowerCase();
      if (normalized !== user.email) {
        const dup = await User.findOne({ email: normalized, _id: { $ne: user._id } });
        if (dup) return res.status(400).json({ message: 'Email is already in use by another account' });
        user.email = normalized;
      }
    }
    if (mobileNumber !== undefined) user.mobileNumber = String(mobileNumber).trim();
    if (age !== undefined) user.age = age === '' ? undefined : Number(age);
    if (gender !== undefined) user.gender = gender;

    await user.save();

    await recordAuditLog({
      req,
      action: 'USER_UPDATED',
      targetType: 'User',
      targetId: user._id.toString(),
      details: `Updated user ${user.email} (role: ${user.role}, status: ${user.status}).`
    });

    const safeUser = user.toObject();
    delete safeUser.password;
    res.json(safeUser);
  } catch (error) {
    console.error('Developer Update User Error:', error.message);
    res.status(500).json({ message: 'Server error updating user' });
  }
};

// @desc    Update user active/suspended/pending status
// @route   PUT /developer/users/:id/status
// @access  Private (Developer only)
const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isSelf = user._id.toString() === req.user._id.toString();
    if (isSelf && status !== 'active') {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    if (user.role === 'developer' && status !== 'active') {
      const devCount = await User.countDocuments({ role: 'developer', status: 'active' });
      if (devCount <= 1) {
        return res.status(400).json({ message: 'Cannot deactivate the last active Developer account' });
      }
    }

    user.status = status;
    if (user.role === 'doctor') user.isApproved = status === 'active';
    await user.save();

    await recordAuditLog({
      req,
      action: 'USER_STATUS_CHANGED',
      targetType: 'User',
      targetId: user._id.toString(),
      details: `Changed ${user.email} (${user.role}) status to ${status}.`,
      severity: status === 'suspended' ? 'warning' : 'info'
    });

    res.json({ message: `User status updated to ${status}`, userId: user._id, status });
  } catch (error) {
    console.error('Developer Update Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating user status' });
  }
};

// @desc    Update user role with safeguards
// @route   PUT /developer/users/:id/role
// @access  Private (Developer only)
const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot change your own role' });
    }
    if (user.role === 'developer' && role !== 'developer') {
      const devCount = await User.countDocuments({ role: 'developer', status: 'active' });
      if (devCount <= 1) {
        return res.status(400).json({ message: 'Cannot change role of the last active Developer account' });
      }
    }

    const previousRole = user.role;
    user.role = role;
    if (role !== 'doctor') user.isApproved = true;
    await user.save();

    await recordAuditLog({
      req,
      action: 'USER_ROLE_CHANGED',
      targetType: 'User',
      targetId: user._id.toString(),
      details: `Changed role for ${user.email} from ${previousRole} to ${role}.`,
      severity: 'warning'
    });

    res.json({ message: `Role updated to ${role}`, userId: user._id, role });
  } catch (error) {
    console.error('Developer Update Role Error:', error.message);
    res.status(500).json({ message: 'Server error updating user role' });
  }
};

// @desc    Securely reset any user's password
// @route   PUT /developer/users/:id/reset-password
// @access  Private (Developer only)
const resetUserPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(String(newPassword), salt);
    user.mustChangePassword = user.role !== 'developer';
    await user.save();

    await recordAuditLog({
      req,
      action: 'USER_PASSWORD_RESET',
      targetType: 'User',
      targetId: user._id.toString(),
      details: `Password reset for ${user.email} (${user.role}).`,
      severity: 'warning'
    });

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Developer Reset Password Error:', error.message);
    res.status(500).json({ message: 'Server error resetting password' });
  }
};

// @desc    Delete user account with safeguards
// @route   DELETE /developer/users/:id
// @access  Private (Developer only)
const deleteUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    if (user.role === 'developer') {
      const devCount = await User.countDocuments({ role: 'developer' });
      if (devCount <= 1) {
        return res.status(400).json({ message: 'Cannot delete the last Developer account' });
      }
    }

    const deletedEmail = user.email;
    const deletedRole = user.role;
    await User.deleteOne({ _id: user._id });

    await recordAuditLog({
      req,
      action: 'USER_DELETED',
      targetType: 'User',
      targetId: req.params.id,
      details: `Deleted ${deletedRole} account (${deletedEmail}).`,
      severity: 'critical'
    });

    res.json({ message: 'User account deleted successfully', userId: req.params.id });
  } catch (error) {
    console.error('Developer Delete User Error:', error.message);
    res.status(500).json({ message: 'Server error deleting user account' });
  }
};

// @desc    Get application & clinic settings
// @route   GET /developer/settings
// @access  Private (Developer only)
const getSystemSettings = async (req, res) => {
  try {
    const settings = await ClinicSettings.getSingleton();
    res.json(settings);
  } catch (error) {
    console.error('Developer Get Settings Error:', error.message);
    res.status(500).json({ message: 'Server error fetching settings' });
  }
};

// @desc    Update application & clinic settings
// @route   PUT /developer/settings
// @access  Private (Developer only)
const updateSystemSettings = async (req, res) => {
  try {
    const settings = await ClinicSettings.getSingleton();
    const allowedFields = [
      'clinicName',
      'tagline',
      'address',
      'phone',
      'email',
      'gstin',
      'workingHours',
      'paymentDeadlineHours',
      'cancellationWindowHours',
      'cancellationPolicyText',
      'emailNotificationsEnabled',
      'whatsappNotificationsEnabled'
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field];
      }
    });

    if (req.body.systemConfig && typeof req.body.systemConfig === 'object') {
      settings.systemConfig = {
        ...(settings.systemConfig || {}),
        ...req.body.systemConfig
      };
    }

    await settings.save();

    await recordAuditLog({
      req,
      action: 'SETTINGS_UPDATED',
      targetType: 'ClinicSettings',
      targetId: settings._id.toString(),
      details: 'Updated system & clinic configuration settings.'
    });

    res.json(settings);
  } catch (error) {
    console.error('Developer Update Settings Error:', error.message);
    res.status(500).json({ message: 'Server error updating settings' });
  }
};

// @desc    Get & Update role-based permissions matrix
// @route   GET /developer/permissions
// @route   PUT /developer/permissions
// @access  Private (Developer only)
const getRolePermissions = async (req, res) => {
  try {
    const settings = await ClinicSettings.getSingleton();
    res.json({ rolePermissions: settings.rolePermissions || {} });
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching role permissions' });
  }
};

const updateRolePermissions = async (req, res) => {
  try {
    const { rolePermissions } = req.body;
    if (!rolePermissions || typeof rolePermissions !== 'object') {
      return res.status(400).json({ message: 'Valid rolePermissions object is required' });
    }
    const settings = await ClinicSettings.getSingleton();
    settings.rolePermissions = rolePermissions;
    settings.markModified('rolePermissions');
    await settings.save();

    await recordAuditLog({
      req,
      action: 'ROLE_PERMISSIONS_UPDATED',
      targetType: 'SystemConfig',
      details: 'Updated role-based permission matrix.',
      severity: 'warning'
    });

    res.json({ rolePermissions: settings.rolePermissions });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating role permissions' });
  }
};

// @desc    Get Audit Logs
// @route   GET /developer/audit-logs
// @access  Private (Developer only)
const getAuditLogs = async (req, res) => {
  try {
    const { severity, action, limit = 50 } = req.query;
    const query = {};
    if (severity && severity !== 'all') query.severity = severity;
    if (action && action.trim()) query.action = new RegExp(action.trim(), 'i');

    const logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 50, 200))
      .lean();
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching audit logs' });
  }
};

// @desc    Get System Health & Database Status
// @route   GET /developer/system-health
// @access  Private (Developer only)
const getSystemHealth = async (req, res) => {
  try {
    const smtp = isEmailConfigured()
      ? await verifySmtpConnection().catch(() => ({ ok: false }))
      : { ok: false, configured: false };
    const mem = process.memoryUsage();

    const [usersCount, appointmentsCount, prescriptionsCount, auditLogsCount] = await Promise.all([
      User.countDocuments({}),
      Appointment.countDocuments({}),
      Prescription.countDocuments({}),
      AuditLog.countDocuments({})
    ]);

    res.json({
      backendStatus: 'online',
      databaseStatus: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      databaseName: mongoose.connection.name || 'glowtrack',
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      memory: {
        rssMB: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMB: Math.round(mem.heapUsed / (1024 * 1024)),
        heapTotalMB: Math.round(mem.heapTotal / (1024 * 1024))
      },
      emailService: {
        configured: isEmailConfigured(),
        smtpReady: Boolean(smtp?.ok)
      },
      collections: {
        users: usersCount,
        appointments: appointmentsCount,
        prescriptions: prescriptionsCount,
        auditLogs: auditLogsCount
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error checking system health' });
  }
};

// @desc    Get Application Errors & Failed Emails
// @route   GET /developer/errors
// @access  Private (Developer only)
const getApplicationErrors = async (req, res) => {
  try {
    const [errorLogs, failedEmails] = await Promise.all([
      AuditLog.find({ severity: { $in: ['error', 'critical'] } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      EmailLog.find({ status: 'failed' })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
        .catch(() => [])
    ]);

    res.json({ errorLogs, failedEmails });
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching application errors' });
  }
};

// @desc    Send diagnostic test email from Developer console (temporary diagnostic endpoint)
// @route   POST /developer/email/test
// @access  Private (Developer only; disable via ENABLE_EMAIL_DIAGNOSTICS=false)
const sendDeveloperTestEmail = async (req, res) => {
  try {
    if (process.env.ENABLE_EMAIL_DIAGNOSTICS === 'false') {
      return res.status(403).json({ message: 'Email diagnostics are disabled in this environment.' });
    }

    const recipient = String(req.body?.to || req.user.email || '').trim();
    const status = getSmtpDiagnosticStatus();
    const smtpVerify = await verifySmtpConnection();

    const tpl = emailTemplates.testEmail({ recipientEmail: recipient });
    const delivery = smtpVerify.ok
      ? await sendEmail({
          to: recipient,
          subject: tpl.subject,
          html: tpl.html,
          text: tpl.text,
          template: tpl.template,
          bypassSettings: true
        })
      : {
          sent: false,
          reason: smtpVerify.reason || 'SMTP verification failed',
          category: smtpVerify.category || 'CONNECTION_FAILED'
        };

    res.json({
      message: delivery.sent
        ? `Test email accepted by SMTP for ${recipient}`
        : `Email not sent (${delivery.category || delivery.reason || 'SMTP check failed'})`,
      result: delivery,
      diagnostics: {
        envPresent: status.envPresent,
        transport: {
          host: status.effectiveHost,
          port: status.effectivePort,
          secure: status.effectiveSecure,
          configured: status.configured
        },
        smtpVerify: {
          ok: Boolean(smtpVerify.ok),
          port: smtpVerify.port || status.effectivePort,
          fallbackUsed: Boolean(smtpVerify.fallbackUsed),
          category: smtpVerify.category || null,
          reason: smtpVerify.reason || null
        },
        delivery: {
          sent: Boolean(delivery.sent),
          messageId: delivery.messageId || null,
          accepted: delivery.accepted || [],
          rejected: delivery.rejected || [],
          errorCode: delivery.errorCode || null,
          category: delivery.category || null,
          reason: delivery.reason || null
        }
      }
    });
  } catch (error) {
    console.error('[DeveloperEmailDiagnostic] Error:', error.message);
    res.status(500).json({ message: 'Failed to run email diagnostics' });
  }
};

// @desc    Retry failed email log
// @route   POST /developer/email/retry/:logId
// @access  Private (Developer only)
const retryDeveloperEmail = async (req, res) => {
  try {
    const result = await retryEmailLog(req.params.logId);
    res.json({ message: 'Email retry processed', result });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to retry email' });
  }
};

// @desc    Clinic Oversight Overview for Developer
// @route   GET /developer/clinic-overview
// @access  Private (Developer only)
const getClinicOverview = async (req, res) => {
  try {
    const [settings, doctors, receptionists, recentAppointments, recentPrescriptions] = await Promise.all([
      ClinicSettings.getSingleton(),
      User.find({ role: 'doctor' }).select('-password').sort({ createdAt: -1 }).lean(),
      User.find({ role: 'receptionist' }).select('-password').sort({ createdAt: -1 }).lean(),
      Appointment.find({})
        .populate('patientId', 'name email')
        .populate('doctorId', 'name email')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Prescription.find({})
        .populate('patientId', 'name email')
        .populate('doctorId', 'name email')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean()
    ]);

    res.json({
      settings,
      doctors,
      receptionists,
      recentAppointments,
      recentPrescriptions
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error loading clinic overview' });
  }
};

module.exports = {
  getDeveloperDashboard,
  getAllUsers,
  createUserAccount,
  updateUserAccount,
  updateUserStatus,
  updateUserRole,
  resetUserPassword,
  deleteUserAccount,
  getSystemSettings,
  updateSystemSettings,
  getRolePermissions,
  updateRolePermissions,
  getAuditLogs,
  getSystemHealth,
  getApplicationErrors,
  sendDeveloperTestEmail,
  retryDeveloperEmail,
  getClinicOverview
};
