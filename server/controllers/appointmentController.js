const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const User = require('../models/User');

// @desc    Book a new appointment
// @route   POST /appointment
// @access  Private (Patient only)
const bookAppointment = async (req, res) => {
  try {
    const { doctorId, date, time, notes } = req.body;

    if (!doctorId || !date || !time) {
      return res.status(400).json({ message: 'Doctor ID, date, and time slot are required' });
    }

    // Verify doctor exists and is actually a doctor
    const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found or invalid' });
    }

    const appointment = await Appointment.create({
      patientId: req.user.id,
      doctorId,
      date,
      time,
      notes,
      status: 'pending'
    });

    res.status(201).json(appointment);
  } catch (error) {
    console.error('Book Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error booking appointment' });
  }
};

// @desc    Get user's appointments
// @route   GET /appointment
// @access  Private
const getAppointments = async (req, res) => {
  try {
    let appointments;

    if (req.user.role === 'patient') {
      appointments = await Appointment.find({ patientId: req.user.id })
        .populate('doctorId', 'name email skinType')
        .sort({ date: 1, time: 1 });
    } else if (req.user.role === 'doctor') {
      appointments = await Appointment.find({ doctorId: req.user.id })
        .populate('patientId', 'name email age gender skinType skinConcerns allergies')
        .sort({ date: 1, time: 1 });
    } else if (req.user.role === 'admin') {
      appointments = await Appointment.find()
        .populate('patientId', 'name email')
        .populate('doctorId', 'name email')
        .sort({ date: 1, time: 1 });
    }

    res.json(appointments);
  } catch (error) {
    console.error('Get Appointments Error:', error.message);
    res.status(500).json({ message: 'Server error fetching appointments' });
  }
};

const validateCancellation = (appointment) => {
  if (appointment.status === 'completed') {
    return 'Completed appointments cannot be cancelled';
  }
  if (appointment.status === 'cancelled') {
    return 'Appointment is already cancelled';
  }
  if (appointment.status === 'rejected') {
    return 'Rejected appointments cannot be cancelled';
  }
  return null;
};

// @desc    Update appointment details/status
// @route   PUT /appointment/:id
// @access  Private (Doctor, Admin, or Patient owner for reschedule/cancel)
const updateAppointment = async (req, res) => {
  try {
    const { status, date, time, notes } = req.body;
    const appointmentId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({ message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Authorization checks: The patient owner, assigned doctor, or an admin can modify
    const isPatientOwner = req.user.role === 'patient' && appointment.patientId.toString() === req.user.id;
    const isAssignedDoctor = req.user.role === 'doctor' && appointment.doctorId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isPatientOwner && !isAssignedDoctor && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to modify this appointment' });
    }

    if (req.user.role === 'patient' && status && !['cancelled', 'pending'].includes(status)) {
      return res.status(403).json({ message: 'Patients can only cancel or reschedule their own appointments' });
    }

    if (status === 'cancelled') {
      const cancelError = validateCancellation(appointment);
      if (cancelError) {
        return res.status(400).json({ message: cancelError });
      }
    }

    appointment.status = status || appointment.status;
    appointment.date = date || appointment.date;
    appointment.time = time || appointment.time;
    appointment.notes = notes || appointment.notes;

    const updated = await appointment.save();
    
    // Return populated response
    const populated = await Appointment.findById(updated._id)
      .populate('patientId', 'name email age gender skinType')
      .populate('doctorId', 'name email');

    res.json(populated);
  } catch (error) {
    console.error('Update Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error updating appointment' });
  }
};

// @desc    Cancel an appointment (Patient owner only)
// @route   PATCH /appointment/:id/cancel
// @access  Private (Patient owner)
const cancelAppointment = async (req, res) => {
  try {
    const appointmentId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({ message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (req.user.role !== 'patient' || appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
    }

    const cancelError = validateCancellation(appointment);
    if (cancelError) {
      return res.status(400).json({ message: cancelError });
    }

    appointment.status = 'cancelled';
    const updated = await appointment.save();

    const populated = await Appointment.findById(updated._id)
      .populate('patientId', 'name email age gender skinType')
      .populate('doctorId', 'name email skinType');

    res.json({
      message: 'Appointment cancelled successfully',
      appointment: populated
    });
  } catch (error) {
    console.error('Cancel Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error cancelling appointment' });
  }
};

module.exports = {
  bookAppointment,
  getAppointments,
  updateAppointment,
  cancelAppointment
};
