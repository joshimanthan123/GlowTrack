const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Product = require('../models/Product');
const Notification = require('../models/Notification');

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

module.exports = {
  getDoctors,
  updateDoctorStatus,
  getPatients,
  updatePatientStatus,
  broadcastNotice,
  getAdminStats,
  deleteUser,
  editUserProfile,
  getAllAppointments
};
