const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const ClinicSettings = require('../models/ClinicSettings');
const ProductInventoryHistory = require('../models/ProductInventoryHistory');
const { computeProductStockInfo } = require('../utils/inventoryHelpers');
const bcrypt = require('bcryptjs');
const {
  isEmailConfigured,
  verifySmtpConnection,
  sendEmail,
  retryEmailLog,
  getEmailLogs
} = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

// @desc    Get doctors list (all or filtered by status)
// @route   GET /admin/doctors
// @access  Private (Admin only)
const getDoctors = async (req, res) => {
  try {
    const { status } = req.query;
    const query = { role: 'doctor' };
    if (status) query.status = status;

    const doctors = await User.find(query).select('-password').sort({ createdAt: -1 });
    res.json(doctors);
  } catch (error) {
    console.error('Admin Get Doctors Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving doctors list' });
  }
};

// @desc    Approve or deactivate doctor accounts
// @route   PUT /admin/doctors/:id/status
// @access  Private (Admin only)
const updateDoctorStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const doctorId = req.params.id;

    if (!['active', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    doctor.status = status;
    doctor.isApproved = (status === 'active');
    await doctor.save();

    // Create system notification for the doctor
    await Notification.create({
      userId: doctorId,
      title: status === 'active' ? 'Account Approved! 👤' : 'Account Suspended ⚠️',
      message: status === 'active' 
        ? 'Congratulations, your practitioner credentials have been approved. You can now access your dashboard.' 
        : 'Your doctor profile has been suspended. Please contact the administrative support.',
      type: 'Notice'
    });

    res.json({ message: `Doctor status updated to ${status}`, doctorId });
  } catch (error) {
    console.error('Admin Update Doctor Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating doctor status' });
  }
};

// @desc    Get all patients
// @route   GET /admin/users
// @access  Private (Admin only)
const getPatients = async (req, res) => {
  try {
    const patients = await User.find({ role: 'patient' }).select('-password').sort({ createdAt: -1 });
    res.json(patients);
  } catch (error) {
    console.error('Admin Get Patients Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving patients list' });
  }
};

// @desc    Suspend or unsuspend user accounts
// @route   PUT /admin/users/:id
// @access  Private (Admin only)
const updatePatientStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const patientId = req.params.id;

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const patient = await User.findOne({ _id: patientId, role: 'patient' });
    if (!patient) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    patient.status = status;
    await patient.save();

    res.json({ message: `Patient status updated to ${status}`, patientId });
  } catch (error) {
    console.error('Admin Update Patient Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating user status' });
  }
};

// @desc    Broadcast a system announcement to all users
// @route   POST /admin/broadcast
// @access  Private (Admin only)
const broadcastNotice = async (req, res) => {
  try {
    const { title, message, type } = req.body;

    if (!title || !message) {
      return res.status(400).json({ message: 'Broadcast title and description are required' });
    }

    const notification = await Notification.create({
      userId: null, // Broadcast to everyone
      title,
      message,
      type: type || 'Announcement'
    });

    res.status(201).json(notification);
  } catch (error) {
    console.error('Admin Broadcast Error:', error.message);
    res.status(500).json({ message: 'Server error publishing broadcast notice' });
  }
};

// @desc    Get admin statistics
// @route   GET /admin/stats
// @access  Private (Admin only)
const getAdminStats = async (req, res) => {
  try {
    const patientsCount = await User.countDocuments({ role: 'patient' });
    const activeDoctorsCount = await User.countDocuments({ role: 'doctor', status: 'active' });
    const pendingDoctorsCount = await User.countDocuments({ role: 'doctor', status: 'pending' });
    const appointmentsCount = await Appointment.countDocuments({ status: { $ne: 'cancelled' } });
    const catalogUsers = await User.find({ role: { $in: ['receptionist', 'doctor', 'developer'] } }).select('_id');
    const catalogUserIds = catalogUsers.map(u => u._id);
    const productsCount = await Product.countDocuments({ userId: { $in: catalogUserIds } });

    res.json({
      patients: patientsCount,
      activeDoctors: activeDoctorsCount,
      pendingDoctors: pendingDoctorsCount,
      appointments: appointmentsCount,
      products: productsCount
    });
  } catch (error) {
    console.error('Admin Get Stats Error:', error.message);
    res.status(500).json({ message: 'Server error assembling admin statistics' });
  }
};

// @desc    Delete user account (patient or doctor)
// @route   DELETE /admin/users/:id
// @access  Private (Admin only)
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (req.user.role === 'receptionist' && user.role !== 'patient') {
      return res.status(403).json({ message: 'Receptionists can only manage patient accounts' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User account removed successfully', userId: req.params.id });
  } catch (error) {
    console.error('Delete User Error:', error.message);
    res.status(500).json({ message: 'Server error deleting user profile' });
  }
};

// @desc    Edit user account details
// @route   PUT /receptionist/users/:id/edit
// @access  Private (Receptionist or Developer)
const editUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (req.user.role === 'receptionist') {
      if (user.role !== 'patient') {
        return res.status(403).json({ message: 'Receptionists can only edit patient profiles' });
      }
      if (req.body.role && req.body.role !== user.role) {
        return res.status(403).json({ message: 'Receptionists cannot change user roles' });
      }
    }

    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;
    user.mobileNumber = req.body.mobileNumber || user.mobileNumber;
    user.age = req.body.age !== undefined ? Number(req.body.age) : user.age;
    user.gender = req.body.gender || user.gender;
    if (req.user.role === 'developer' && req.body.role) {
      user.role = req.body.role;
    }
    user.status = req.body.status || user.status;
    
    // Maintain isApproved sync
    if (user.role === 'doctor') {
      user.isApproved = (user.status === 'active');
    } else {
      user.isApproved = (user.status !== 'suspended');
    }

    await user.save();
    res.json({ message: 'User details updated successfully', user });
  } catch (error) {
    console.error('Admin Edit User Error:', error.message);
    res.status(500).json({ message: 'Server error updating user profile' });
  }
};

// @desc    Get all appointments across platform
// @route   GET /admin/appointments
// @access  Private (Admin only)
const getAllAppointments = async (req, res) => {
  try {
    const list = await Appointment.find()
      .populate('patientId', 'name email mobileNumber age gender')
      .populate('doctorId', 'name email')
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Admin Get Appointments Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving appointments list' });
  }
};

// @desc    Get single-clinic settings
// @route   GET /admin/clinic-settings (also GET /clinic-settings)
// @access  Private
const getClinicSettings = async (req, res) => {
  try {
    const settings = await ClinicSettings.getSingleton();
    res.json(settings);
  } catch (error) {
    console.error('Get Clinic Settings Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving clinic settings' });
  }
};

// @desc    Update single-clinic settings
// @route   PUT /admin/clinic-settings
// @access  Private (Admin only)
const updateClinicSettings = async (req, res) => {
  try {
    const settings = await ClinicSettings.getSingleton();
    const stringFields = [
      'clinicName',
      'tagline',
      'address',
      'phone',
      'email',
      'gstin',
      'workingHours',
      'cancellationPolicyText'
    ];
    stringFields.forEach((f) => {
      if (req.body[f] !== undefined) {
        settings[f] = String(req.body[f]).trim();
      }
    });

    if (req.body.paymentDeadlineHours !== undefined) {
      settings.paymentDeadlineHours = Math.max(1, Math.min(168, Number(req.body.paymentDeadlineHours) || 24));
    }
    if (req.body.cancellationWindowHours !== undefined) {
      settings.cancellationWindowHours = Math.max(0, Math.min(72, Number(req.body.cancellationWindowHours) || 12));
    }
    if (req.body.emailNotificationsEnabled !== undefined) {
      settings.emailNotificationsEnabled = Boolean(req.body.emailNotificationsEnabled);
    }
    if (req.body.whatsappNotificationsEnabled !== undefined) {
      settings.whatsappNotificationsEnabled = Boolean(req.body.whatsappNotificationsEnabled);
    }

    await settings.save();
    res.json({ message: 'Clinic settings updated successfully', settings });
  } catch (error) {
    console.error('Update Clinic Settings Error:', error.message);
    res.status(500).json({ message: 'Server error updating clinic settings' });
  }
};

// @desc    Get Gmail SMTP email configuration status (no secrets)
// @route   GET /admin/email/status
// @access  Private (Admin only)
const getEmailStatus = async (req, res) => {
  try {
    const configured = isEmailConfigured();
    const verification = configured ? await verifySmtpConnection() : { ok: false, reason: 'email_not_configured' };
    const settings = await ClinicSettings.getSingleton().catch(() => null);
    res.json({
      configured,
      smtpVerified: verification.ok,
      smtpUser: process.env.EMAIL_USER || process.env.SMTP_USER || '',
      emailNotificationsEnabled: settings ? settings.emailNotificationsEnabled : true,
      error: verification.ok ? null : verification.reason
    });
  } catch (error) {
    console.error('Get Email Status Error:', error.message);
    res.status(500).json({ message: 'Server error checking email status' });
  }
};

// @desc    Get recent email delivery logs
// @route   GET /admin/email/logs
// @access  Private (Admin only)
const getAdminEmailLogs = async (req, res) => {
  try {
    const { status = 'all', limit = 50 } = req.query;
    const logs = await getEmailLogs({ status, limit });
    res.json(logs);
  } catch (error) {
    console.error('Get Email Logs Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving email logs' });
  }
};

// @desc    Send a test email (Development & Testing only)
// @route   POST /admin/email/test
// @access  Private (Admin only, disabled in production)
const sendTestEmail = async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Test email endpoint is disabled in production' });
    }
    const recipient = (req.body?.to || req.user?.email || process.env.EMAIL_USER || '').trim();
    if (!recipient) {
      return res.status(400).json({ message: 'Recipient email address is required' });
    }

    const tpl = emailTemplates.testEmail({ recipient });
    const result = await sendEmail({
      to: recipient,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      template: tpl.template,
      bypassSettings: true,
      metadata: { triggeredBy: req.user.id }
    });

    if (!result.sent) {
      return res.status(502).json({
        message: 'Failed to send test email',
        result
      });
    }

    res.json({
      message: `Test email sent to ${recipient}`,
      result
    });
  } catch (error) {
    console.error('Send Test Email Error:', error.message);
    res.status(500).json({ message: error.message || 'Server error sending test email' });
  }
};

// @desc    Safely retry a failed email log entry
// @route   POST /admin/email/retry/:logId
// @access  Private (Admin only)
const retryFailedEmail = async (req, res) => {
  try {
    const result = await retryEmailLog(req.params.logId);
    res.json({ message: result.sent ? 'Email resent successfully' : 'Retry processed', result });
  } catch (error) {
    console.error('Retry Failed Email Error:', error.message);
    res.status(400).json({ message: error.message || 'Unable to retry email' });
  }
};

// ==================== RECEPTIONIST MANAGEMENT (ADMIN ONLY) ====================

// @desc    Get all receptionists
// @route   GET /admin/receptionists
// @access  Private (Admin only)
const getReceptionists = async (req, res) => {
  try {
    const list = await User.find({ role: 'receptionist' })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Admin Get Receptionists Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving receptionists' });
  }
};

// @desc    Create a new receptionist account
// @route   POST /admin/receptionists
// @access  Private (Admin only)
const createReceptionist = async (req, res) => {
  try {
    const { name, email, mobileNumber = '', password, profileImage = '', status = 'active' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const safeStatus = ['active', 'suspended'].includes(status) ? status : 'active';
    const receptionist = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      mobileNumber: String(mobileNumber).trim(),
      password: hashedPassword,
      profileImage: String(profileImage).trim(),
      role: 'receptionist',
      status: safeStatus,
      isApproved: true
    });

    const out = receptionist.toObject();
    delete out.password;
    res.status(201).json(out);
  } catch (error) {
    console.error('Admin Create Receptionist Error:', error.message);
    res.status(500).json({ message: error.message || 'Server error creating receptionist' });
  }
};

// @desc    Update receptionist details
// @route   PUT /admin/receptionists/:id
// @access  Private (Admin only)
const updateReceptionist = async (req, res) => {
  try {
    const receptionist = await User.findOne({ _id: req.params.id, role: 'receptionist' });
    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    const { name, email, mobileNumber, profileImage, status } = req.body;
    if (name !== undefined) receptionist.name = String(name).trim();
    if (mobileNumber !== undefined) receptionist.mobileNumber = String(mobileNumber).trim();
    if (profileImage !== undefined) receptionist.profileImage = String(profileImage).trim();
    if (status !== undefined && ['active', 'suspended'].includes(status)) {
      receptionist.status = status;
    }
    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (normalizedEmail !== receptionist.email) {
        const dup = await User.findOne({ email: normalizedEmail, _id: { $ne: receptionist._id } });
        if (dup) return res.status(400).json({ message: 'Email is already in use' });
        receptionist.email = normalizedEmail;
      }
    }

    await receptionist.save();
    const out = receptionist.toObject();
    delete out.password;
    res.json(out);
  } catch (error) {
    console.error('Admin Update Receptionist Error:', error.message);
    res.status(500).json({ message: 'Server error updating receptionist' });
  }
};

// @desc    Activate or deactivate a receptionist account
// @route   PUT /admin/receptionists/:id/status
// @access  Private (Admin only)
const updateReceptionistStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Status must be active or suspended' });
    }

    const receptionist = await User.findOne({ _id: req.params.id, role: 'receptionist' });
    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    receptionist.status = status;
    await receptionist.save();

    res.json({ message: `Receptionist status updated to ${status}`, receptionistId: receptionist._id, status });
  } catch (error) {
    console.error('Admin Update Receptionist Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating receptionist status' });
  }
};

// @desc    Reset receptionist password securely
// @route   PUT /admin/receptionists/:id/reset-password
// @access  Private (Admin only)
const resetReceptionistPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const receptionist = await User.findOne({ _id: req.params.id, role: 'receptionist' });
    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    const salt = await bcrypt.genSalt(10);
    receptionist.password = await bcrypt.hash(String(newPassword), salt);
    await receptionist.save();

    res.json({ message: 'Receptionist password reset successfully' });
  } catch (error) {
    console.error('Admin Reset Receptionist Password Error:', error.message);
    res.status(500).json({ message: 'Server error resetting password' });
  }
};

// ==================== PHARMACIST MANAGEMENT (ADMIN ONLY) ====================

const getPharmacists = async (req, res) => {
  try {
    const list = await User.find({ role: 'pharmacist' }).select('-password').sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Admin Get Pharmacists Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving pharmacists' });
  }
};

const createPharmacist = async (req, res) => {
  try {
    const { name, email, mobileNumber = '', password, profileImage = '', status = 'active' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const pharmacist = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      mobileNumber: String(mobileNumber).trim(),
      password: hashedPassword,
      profileImage: String(profileImage).trim(),
      role: 'pharmacist',
      status: ['active', 'suspended'].includes(status) ? status : 'active',
      isApproved: true,
      mustChangePassword: true
    });
    const out = pharmacist.toObject();
    delete out.password;
    res.status(201).json(out);
  } catch (error) {
    console.error('Admin Create Pharmacist Error:', error.message);
    res.status(500).json({ message: error.message || 'Server error creating pharmacist' });
  }
};

const updatePharmacist = async (req, res) => {
  try {
    const pharmacist = await User.findOne({ _id: req.params.id, role: 'pharmacist' });
    if (!pharmacist) {
      return res.status(404).json({ message: 'Pharmacist not found' });
    }
    const { name, email, mobileNumber, profileImage, status } = req.body;
    if (name !== undefined) pharmacist.name = String(name).trim();
    if (mobileNumber !== undefined) pharmacist.mobileNumber = String(mobileNumber).trim();
    if (profileImage !== undefined) pharmacist.profileImage = String(profileImage).trim();
    if (status !== undefined && ['active', 'suspended'].includes(status)) pharmacist.status = status;
    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (normalizedEmail !== pharmacist.email) {
        const dup = await User.findOne({ email: normalizedEmail, _id: { $ne: pharmacist._id } });
        if (dup) return res.status(400).json({ message: 'Email is already in use' });
        pharmacist.email = normalizedEmail;
      }
    }
    await pharmacist.save();
    const out = pharmacist.toObject();
    delete out.password;
    res.json(out);
  } catch (error) {
    console.error('Admin Update Pharmacist Error:', error.message);
    res.status(500).json({ message: 'Server error updating pharmacist' });
  }
};

const updatePharmacistStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Status must be active or suspended' });
    }
    const pharmacist = await User.findOne({ _id: req.params.id, role: 'pharmacist' });
    if (!pharmacist) {
      return res.status(404).json({ message: 'Pharmacist not found' });
    }
    pharmacist.status = status;
    await pharmacist.save();
    res.json({ message: `Pharmacist status updated to ${status}`, pharmacistId: pharmacist._id, status });
  } catch (error) {
    console.error('Admin Update Pharmacist Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating pharmacist status' });
  }
};

const resetPharmacistPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const pharmacist = await User.findOne({ _id: req.params.id, role: 'pharmacist' });
    if (!pharmacist) {
      return res.status(404).json({ message: 'Pharmacist not found' });
    }
    const salt = await bcrypt.genSalt(10);
    pharmacist.password = await bcrypt.hash(String(newPassword), salt);
    pharmacist.mustChangePassword = true;
    await pharmacist.save();
    res.json({ message: 'Pharmacist password reset successfully' });
  } catch (error) {
    console.error('Admin Reset Pharmacist Password Error:', error.message);
    res.status(500).json({ message: 'Server error resetting password' });
  }
};

// @desc    Get admin product inventory dashboard & filtered list
// @route   GET /admin/inventory  |  GET /api/admin/inventory
// @access  Private (Admin only)
const getAdminInventory = async (req, res) => {
  try {
    const { filter, search } = req.query;
    const catalogUsers = await User.find({ role: { $in: ['receptionist', 'doctor', 'developer'] } }).select('_id');
    const catalogUserIds = catalogUsers.map(u => u._id);

    const products = await Product.find({
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' }
    }).sort({ name: 1 });

    const enriched = products.map(computeProductStockInfo);

    const summary = {
      totalProducts: enriched.length,
      inStockCount: enriched.filter(p => p.stockStatus === 'In Stock').length,
      lowStockCount: enriched.filter(p => p.stockStatus === 'Low Stock').length,
      outOfStockCount: enriched.filter(p => p.stockStatus === 'Out of Stock').length,
      setupRequiredCount: enriched.filter(p => p.inventorySetupRequired).length,
      inactiveCount: enriched.filter(p => !p.isActive).length
    };

    let filtered = enriched;
    if (filter === 'low_stock') {
      filtered = filtered.filter(p => p.stockStatus === 'Low Stock');
    } else if (filter === 'out_of_stock') {
      filtered = filtered.filter(p => p.stockStatus === 'Out of Stock');
    } else if (filter === 'setup_required') {
      filtered = filtered.filter(p => p.inventorySetupRequired);
    } else if (filter === 'in_stock') {
      filtered = filtered.filter(p => p.stockStatus === 'In Stock');
    } else if (filter === 'inactive') {
      filtered = filtered.filter(p => !p.isActive);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    }

    res.json({
      summary,
      products: filtered
    });
  } catch (error) {
    console.error('Admin Get Inventory Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving inventory' });
  }
};

// @desc    Get product inventory update history
// @route   GET /admin/inventory/history  |  GET /api/admin/inventory/history
// @access  Private (Admin only)
const getInventoryHistory = async (req, res) => {
  try {
    const { productId, actionType, limit = 100 } = req.query;
    const query = {};
    if (productId) query.productId = productId;
    if (actionType && actionType !== 'ALL') query.actionType = actionType;

    const history = await ProductInventoryHistory.find(query)
      .populate('productId', 'name brand category')
      .populate('updatedBy', 'name email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Math.max(1, parseInt(limit, 10) || 100)));

    res.json(history);
  } catch (error) {
    console.error('Admin Get Inventory History Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving inventory history' });
  }
};

module.exports = {
  getDoctors,
  updateDoctorStatus,
  getPatients,
  updatePatientStatus,
  broadcastNotice,
  getAdminStats,
  deleteUser,
  editUserProfile,
  getAllAppointments,
  getClinicSettings,
  updateClinicSettings,
  getEmailStatus,
  getAdminEmailLogs,
  sendTestEmail,
  retryFailedEmail,
  getReceptionists,
  createReceptionist,
  updateReceptionist,
  updateReceptionistStatus,
  resetReceptionistPassword,
  getPharmacists,
  createPharmacist,
  updatePharmacist,
  updatePharmacistStatus,
  resetPharmacistPassword,
  getAdminInventory,
  getInventoryHistory
};
