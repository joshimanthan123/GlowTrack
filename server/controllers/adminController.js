const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const ClinicSettings = require('../models/ClinicSettings');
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
    const catalogUsers = await User.find({ role: { $in: ['admin', 'doctor'] } }).select('_id');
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
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User account removed successfully', userId: req.params.id });
  } catch (error) {
    console.error('Admin Delete User Error:', error.message);
    res.status(500).json({ message: 'Server error deleting user profile' });
  }
};

// @desc    Edit user account details
// @route   PUT /admin/users/:id/edit
// @access  Private (Admin only)
const editUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;
    user.mobileNumber = req.body.mobileNumber || user.mobileNumber;
    user.age = req.body.age !== undefined ? Number(req.body.age) : user.age;
    user.gender = req.body.gender || user.gender;
    user.role = req.body.role || user.role;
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
  retryFailedEmail
};
