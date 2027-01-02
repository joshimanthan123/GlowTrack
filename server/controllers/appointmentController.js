const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const AppointmentTransaction = require('../models/AppointmentTransaction');
const ClinicSettings = require('../models/ClinicSettings');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendEmailNotification, sendWhatsAppNotification } = require('../utils/clinicNotifier');
const { queueEmail } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

const ACTIVE_SLOT_STATUSES = ['PENDING', 'APPROVED', 'CONFIRMED'];
const DEFAULT_SLOTS = ['09:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'];
const DEFAULT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CLINIC_TIMEZONE = 'Asia/Kolkata';

const parseSlotTo24Hour = (timeStr) => {
  const raw = String(timeStr || '').trim().toUpperCase();
  const ampmMatch = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const meridiem = ampmMatch[3];
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (meridiem === 'AM' && hour === 12) hour = 0;
    if (meridiem === 'PM' && hour !== 12) hour += 12;
    return { hour, minute, minutesSinceMidnight: hour * 60 + minute };
  }
  const h24Match = raw.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (h24Match) {
    const hour = Number(h24Match[1]);
    const minute = Number(h24Match[2]);
    return { hour, minute, minutesSinceMidnight: hour * 60 + minute };
  }
  return null;
};

const getClinicNowParts = (now = new Date()) => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(now);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute
  };
};

const isValidCalendarDate = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
};

const validateFutureAppointmentDateTime = (dateStr, timeStr, now = new Date()) => {
  if (!isValidCalendarDate(dateStr)) {
    return { valid: false, message: 'Invalid appointment date format. Expected YYYY-MM-DD.' };
  }
  const parsedTime = parseSlotTo24Hour(timeStr);
  if (!parsedTime) {
    return { valid: false, message: 'Invalid appointment time slot format.' };
  }

  const clinicNow = getClinicNowParts(now);
  if (dateStr < clinicNow.dateStr) {
    return { valid: false, message: 'Cannot book an appointment for a past date. Please select today or a future date.' };
  }
  if (dateStr === clinicNow.dateStr && parsedTime.minutesSinceMidnight <= clinicNow.minutesSinceMidnight) {
    return {
      valid: false,
      message: 'Selected time slot has already passed or is too close to the current time. Please choose a future time slot.'
    };
  }
  return { valid: true, clinicNow };
};

const getWeekdayName = (dateStr) => {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dt.getUTCDay()];
};

const getDoctorConsultationFee = (doctor) => {
  if (doctor?.consultationFee !== undefined && doctor?.consultationFee !== null && Number(doctor.consultationFee) > 0) {
    return Number(doctor.consultationFee);
  }
  const nameCode = doctor?.name ? doctor.name.charCodeAt(0) : 65;
  return 40 + (nameCode % 5) * 10;
};

const getPaymentSecret = () => {
  return process.env.RAZORPAY_KEY_SECRET || process.env.JWT_SECRET || 'supersecretglowtracktokenkey123!';
};

const verifyHmacSignature = ({ gatewayOrderId, gatewayPaymentId, signature }) => {
  if (!gatewayOrderId || !gatewayPaymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', getPaymentSecret())
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
};

const normalizeStatus = (status) => {
  if (!status) return status;
  const map = {
    pending: 'PENDING',
    accepted: 'APPROVED',
    approved: 'APPROVED',
    rejected: 'REJECTED',
    confirmed: 'CONFIRMED',
    completed: 'COMPLETED',
    cancelled: 'CANCELLED'
  };
  return map[status.toLowerCase()] || status.toUpperCase();
};

const sendApptNotification = async ({
  userId,
  title,
  message,
  type = 'Appointment',
  link = '/consultation?tab=appointments',
  externalRecipient = null,
  emailTemplate = null,
  eventKey = '',
  metadata = {}
}) => {
  let emailResult = null;
  try {
    await Notification.create({ userId, title, message, type, link });
    if (externalRecipient) {
      if (externalRecipient.email) {
        emailResult = await queueEmail({
          to: externalRecipient.email,
          subject: emailTemplate?.subject || `GlowTrack: ${title}`,
          html: emailTemplate?.html || '',
          text: emailTemplate?.text || message,
          template: emailTemplate?.template || 'appointment_notification',
          eventKey,
          metadata
        }).catch((err) => {
          console.error(`[AppointmentEmail] Queue error (to=${externalRecipient.email}): ${err.message}`);
          return { queued: false, reason: err.message };
        });
        if (emailResult && !emailResult.queued && !emailResult.duplicatePrevented) {
          console.warn(`[AppointmentEmail] Not queued (to=${externalRecipient.email}, template=${emailTemplate?.template || 'unknown'}): ${emailResult.reason || 'skipped'}`);
        }
      } else {
        console.warn(`[AppointmentEmail] Missing recipient email for userId=${userId} (title="${title}")`);
      }
      if (externalRecipient.mobileNumber) {
        sendWhatsAppNotification({
          to: externalRecipient.mobileNumber,
          message: `GlowTrack: ${title}\n${message}`
        }).catch(() => {});
      }
    }
  } catch (err) {
    console.error('Appointment Notification Error:', err.message);
  }
  return emailResult;
};

/**
 * Dispatches a deduplicated appointment confirmation email after status becomes CONFIRMED.
 * Never throws or rolls back the appointment confirmation if email delivery fails.
 */
const sendAppointmentConfirmationEmail = async ({ appointment, amount, receiptNumber } = {}) => {
  try {
    if (!appointment || appointment.confirmationEmailSentAt) {
      return { sent: false, skipped: true, duplicatePrevented: Boolean(appointment?.confirmationEmailSentAt) };
    }

    const patient = appointment.patientId?.email
      ? appointment.patientId
      : await User.findById(appointment.patientId).select('name email mobileNumber').lean();

    if (!patient?.email) {
      console.warn(`[AppointmentEmail] Cannot send confirmation email: patient email missing for appointment=${appointment._id}`);
      return { sent: false, reason: 'missing_patient_email' };
    }

    const doctor = appointment.doctorId?.name
      ? appointment.doctorId
      : await User.findById(appointment.doctorId).select('name email').lean();

    const clinic = await ClinicSettings.getSingleton().catch(() => null);
    const confirmedTpl = emailTemplates.appointmentConfirmed({
      patientName: patient.name || 'Patient',
      doctorName: doctor?.name || 'Your Dermatologist',
      clinicName: clinic?.clinicName || 'GlowTrack Clinical Skincare',
      date: appointment.date,
      time: appointment.time,
      consultationType: appointment.consultationType || 'Consultation',
      amount,
      receiptNumber,
      instructions: appointment.notes || appointment.reason || '',
      clinicEmail: clinic?.email || 'support@glowtrack.clinic',
      clinicPhone: clinic?.phone || ''
    });

    const emailResult = await sendApptNotification({
      userId: patient._id,
      title: 'Appointment Confirmed',
      message: `Your appointment with Dr. ${doctor?.name || 'Dermatologist'} on ${appointment.date} at ${appointment.time} is CONFIRMED.`,
      type: 'Appointment',
      link: '/consultation?tab=appointments',
      externalRecipient: patient,
      emailTemplate: confirmedTpl,
      eventKey: `appt_confirmed_${appointment._id}`,
      metadata: { appointmentId: appointment._id.toString(), ...(receiptNumber ? { receiptNumber } : {}) }
    });

    if (emailResult?.sent || emailResult?.queued || emailResult?.duplicatePrevented) {
      await Appointment.updateOne(
        { _id: appointment._id, confirmationEmailSentAt: null },
        { $set: { confirmationEmailSentAt: new Date() } }
      ).catch(() => {});
    }

    return emailResult;
  } catch (err) {
    console.error(`[AppointmentEmail] Confirmation email helper error (appt=${appointment?._id}): ${err.message}`);
    return { sent: false, reason: err.message };
  }
};

// @desc    Get doctor availability settings
// @route   GET /appointment/availability
// @access  Private
const getDoctorAvailability = async (req, res) => {
  try {
    const targetId = req.query.doctorId || (req.user.role === 'doctor' ? req.user.id : null);
    if (!targetId) {
      return res.status(400).json({ message: 'doctorId is required' });
    }
    const doctor = await User.findOne({ _id: targetId, role: 'doctor' }).select(
      'name email consultationFee availableDays availableSlots isAcceptingBookings'
    );
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    res.json({
      doctorId: doctor._id,
      name: doctor.name,
      consultationFee: getDoctorConsultationFee(doctor),
      availableDays: doctor.availableDays?.length ? doctor.availableDays : DEFAULT_DAYS,
      availableSlots: doctor.availableSlots?.length ? doctor.availableSlots : DEFAULT_SLOTS,
      isAcceptingBookings: doctor.isAcceptingBookings !== false
    });
  } catch (error) {
    console.error('Get Availability Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving availability' });
  }
};

// @desc    Update doctor availability & consultation fee
// @route   PUT /appointment/availability
// @access  Private (Doctor own or Admin)
const updateDoctorAvailability = async (req, res) => {
  try {
    if (!['doctor', 'receptionist', 'developer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only doctors, receptionists, or developers can update availability' });
    }

    const targetId = ['receptionist', 'developer'].includes(req.user.role) && req.body.doctorId ? req.body.doctorId : req.user.id;
    const doctor = await User.findOne({ _id: targetId, role: 'doctor' });
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const validDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    if (Array.isArray(req.body.availableDays)) {
      doctor.availableDays = req.body.availableDays.filter((d) => validDays.includes(d));
    }
    if (Array.isArray(req.body.availableSlots)) {
      const cleaned = req.body.availableSlots.map((s) => String(s).trim()).filter(Boolean);
      if (cleaned.length === 0) {
        return res.status(400).json({ message: 'At least one time slot is required' });
      }
      doctor.availableSlots = cleaned;
    }
    if (req.body.consultationFee !== undefined) {
      const fee = Number(req.body.consultationFee);
      if (isNaN(fee) || fee < 0) {
        return res.status(400).json({ message: 'Consultation fee must be a non-negative number' });
      }
      doctor.consultationFee = fee;
    }
    if (req.body.isAcceptingBookings !== undefined) {
      doctor.isAcceptingBookings = Boolean(req.body.isAcceptingBookings);
    }

    await doctor.save();
    res.json({
      message: 'Availability updated successfully',
      availability: {
        doctorId: doctor._id,
        consultationFee: getDoctorConsultationFee(doctor),
        availableDays: doctor.availableDays,
        availableSlots: doctor.availableSlots,
        isAcceptingBookings: doctor.isAcceptingBookings
      }
    });
  } catch (error) {
    console.error('Update Availability Error:', error.message);
    res.status(500).json({ message: 'Server error updating availability' });
  }
};

// @desc    Get booked & open slots for a doctor on a given date
// @route   GET /appointment/slots?doctorId=...&date=...
// @access  Private
const getBookedSlots = async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) {
      return res.status(400).json({ message: 'doctorId and date are required' });
    }

    const doctor = await User.findOne({ _id: doctorId, role: 'doctor', status: { $ne: 'suspended' } }).select(
      'name consultationFee availableDays availableSlots isAcceptingBookings'
    );
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const weekday = getWeekdayName(date);
    const allowedDays = doctor.availableDays?.length ? doctor.availableDays : DEFAULT_DAYS;
    const doctorSlots = doctor.availableSlots?.length ? doctor.availableSlots : DEFAULT_SLOTS;
    const isAvailableOnDate = doctor.isAcceptingBookings !== false && allowedDays.includes(weekday);

    const active = await Appointment.find({
      doctorId,
      date,
      status: { $in: ACTIVE_SLOT_STATUSES }
    }).select('time');

    const bookedSlots = active.map((a) => a.time);
    const clinicNow = getClinicNowParts();
    const isPastDate = date < clinicNow.dateStr;
    const pastSlots = isPastDate
      ? [...doctorSlots]
      : date === clinicNow.dateStr
        ? doctorSlots.filter((s) => {
            const parsed = parseSlotTo24Hour(s);
            return parsed ? parsed.minutesSinceMidnight <= clinicNow.minutesSinceMidnight : false;
          })
        : [];

    const openSlots = (isAvailableOnDate && !isPastDate)
      ? doctorSlots.filter((s) => !bookedSlots.includes(s) && !pastSlots.includes(s))
      : [];

    res.json({
      isAvailableOnDate: isAvailableOnDate && !isPastDate,
      isPastDate,
      clinicToday: clinicNow.dateStr,
      timezone: CLINIC_TIMEZONE,
      weekday,
      availableSlots: doctorSlots,
      bookedSlots,
      pastSlots,
      openSlots,
      consultationFee: getDoctorConsultationFee(doctor)
    });
  } catch (error) {
    console.error('Get Booked Slots Error:', error.message);
    res.status(500).json({ message: 'Server error checking slot availability' });
  }
};

// @desc    Book a new appointment (Status = PENDING, Payment = NOT_INITIATED)
// @route   POST /appointment
// @access  Private (Patient only)
const bookAppointment = async (req, res) => {
  const startMs = Date.now();
  try {
    if (!['patient', 'receptionist'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only patients or front-desk receptionists can book appointments' });
    }

    const { doctorId, date, time, consultationType, reason, notes, patientId: bodyPatientId } = req.body;
    const targetPatientId = req.user.role === 'receptionist' ? bodyPatientId : req.user.id;
    if (!targetPatientId) {
      return res.status(400).json({ message: 'patientId is required when booking from front desk' });
    }
    const reasonText = (reason || notes || '').trim();

    if (!doctorId || !date || !time || !reasonText) {
      return res.status(400).json({ message: 'Doctor, date, time slot, and consultation reason are required' });
    }

    const futureCheck = validateFutureAppointmentDateTime(date, time);
    if (!futureCheck.valid) {
      return res.status(400).json({ message: futureCheck.message });
    }

    const [doctor, patient, conflict] = await Promise.all([
      User.findOne({ _id: doctorId, role: 'doctor', status: { $ne: 'suspended' } })
        .select('name email skinType consultationFee availableDays availableSlots isAcceptingBookings')
        .lean(),
      User.findById(targetPatientId)
        .select('name email age gender skinType')
        .lean(),
      Appointment.exists({
        doctorId,
        date,
        time,
        status: { $in: ACTIVE_SLOT_STATUSES }
      })
    ]);

    if (!doctor) {
      return res.status(404).json({ message: 'Selected doctor not found or not active' });
    }

    // Validate doctor availability
    if (doctor.isAcceptingBookings === false) {
      return res.status(400).json({ message: `Dr. ${doctor.name} is currently not accepting new bookings` });
    }
    const weekday = getWeekdayName(date);
    const allowedDays = doctor.availableDays?.length ? doctor.availableDays : DEFAULT_DAYS;
    if (!allowedDays.includes(weekday)) {
      return res.status(400).json({ message: `Dr. ${doctor.name} is not available on ${weekday}s` });
    }
    const allowedSlots = doctor.availableSlots?.length ? doctor.availableSlots : DEFAULT_SLOTS;
    if (!allowedSlots.includes(time)) {
      return res.status(400).json({ message: `Selected time slot (${time}) is not in Dr. ${doctor.name}'s schedule` });
    }

    if (conflict) {
      return res.status(409).json({ message: 'This time slot is already booked. Please choose another slot.' });
    }

    const fee = getDoctorConsultationFee(doctor);
    const validTypes = ['Video Consultation', 'In-Clinic Visit', 'Audio / Chat Consultation'];

    const appointment = await Appointment.create({
      patientId: targetPatientId,
      doctorId,
      date,
      time,
      consultationType: validTypes.includes(consultationType) ? consultationType : 'Video Consultation',
      reason: reasonText,
      notes: reasonText,
      consultationFee: fee,
      status: 'PENDING',
      paymentStatus: 'NOT_INITIATED'
    });

    const patientInfo = patient || { _id: targetPatientId, name: req.user.name, email: req.user.email };
    const doctorInfo = { _id: doctor._id, name: doctor.name, email: doctor.email, skinType: doctor.skinType };
    const populated = {
      ...appointment.toObject(),
      patientId: patientInfo,
      doctorId: doctorInfo
    };

    const reqEmailTpl = emailTemplates.appointmentRequestReceived({
      patientName: patientInfo.name || req.user.name,
      doctorName: doctor.name,
      date,
      time,
      consultationType: appointment.consultationType,
      fee
    });
    const docEmailTpl = emailTemplates.doctorNewAppointmentRequest({
      doctorName: doctor.name,
      patientName: patientInfo.name || req.user.name,
      date,
      time,
      consultationType: appointment.consultationType,
      reason: reasonText
    });

    await Promise.all([
      Notification.insertMany([
        {
          userId: targetPatientId,
          title: 'Appointment Request Submitted',
          message: `Your ${appointment.consultationType} request with Dr. ${doctor.name} on ${date} at ${time} is awaiting doctor approval.`,
          type: 'Appointment',
          link: '/consultation?tab=appointments'
        },
        {
          userId: doctor._id,
          title: 'New Appointment Request',
          message: `${patientInfo.name || req.user.name} requested a ${appointment.consultationType} on ${date} at ${time}.`,
          type: 'Appointment',
          link: '/doctor/appointments'
        }
      ]).catch((err) => console.error('Appointment Notification Insert Error:', err.message)),
      patientInfo.email
        ? queueEmail({
            to: patientInfo.email,
            subject: reqEmailTpl.subject,
            html: reqEmailTpl.html,
            text: reqEmailTpl.text,
            template: reqEmailTpl.template,
            eventKey: `appt_request_${appointment._id}`,
            metadata: { appointmentId: appointment._id.toString() }
          }).catch((err) => console.error('Queue Patient Email Error:', err.message))
        : Promise.resolve(),
      doctor.email
        ? queueEmail({
            to: doctor.email,
            subject: docEmailTpl.subject,
            html: docEmailTpl.html,
            text: docEmailTpl.text,
            template: docEmailTpl.template,
            eventKey: `appt_doc_request_${appointment._id}`,
            metadata: { appointmentId: appointment._id.toString() }
          }).catch((err) => console.error('Queue Doctor Email Error:', err.message))
        : Promise.resolve()
    ]);

    console.log(`[Perf] bookAppointment completed in ${Date.now() - startMs}ms (appt=${appointment._id})`);
    res.status(201).json(populated);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: 'This time slot was just booked by another patient. Please choose another available slot.'
      });
    }
    console.error('Book Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error booking appointment' });
  }
};

// @desc    Get user's appointments
// @route   GET /appointment
// @access  Private
const getAppointments = async (req, res) => {
  try {
    let appointments = [];
    if (req.user.role === 'patient') {
      appointments = await Appointment.find({ patientId: req.user.id })
        .populate('doctorId', 'name email skinType profileImage')
        .sort({ date: 1, time: 1 });
    } else if (req.user.role === 'doctor') {
      appointments = await Appointment.find({ doctorId: req.user.id })
        .populate('patientId', 'name email age gender skinType skinConcerns allergies profileImage')
        .sort({ date: 1, time: 1 });
    } else if (['receptionist', 'developer'].includes(req.user.role)) {
      appointments = await Appointment.find()
        .populate('patientId', 'name email mobileNumber profileImage')
        .populate('doctorId', 'name email profileImage')
        .sort({ date: 1, time: 1 });
    }
    res.json(appointments);
  } catch (error) {
    console.error('Get Appointments Error:', error.message);
    res.status(500).json({ message: 'Server error fetching appointments' });
  }
};

// @desc    Doctor approves or rejects a pending appointment
// @route   PUT /appointment/:id/review
// @access  Private (Assigned Doctor or Admin)
const reviewAppointment = async (req, res) => {
  try {
    const { action, rejectionReason = '' } = req.body;
    const appointmentId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({ message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(appointmentId)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const isAssignedDoctor = req.user.role === 'doctor' && appointment.doctorId._id.toString() === req.user.id;
    const isStaff = ['receptionist', 'developer'].includes(req.user.role);
    if (!isAssignedDoctor && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to review this appointment' });
    }

    if (appointment.status !== 'PENDING') {
      return res.status(400).json({ message: `Only PENDING appointments can be reviewed (current: ${appointment.status})` });
    }

    const act = (action || '').toUpperCase();
    if (!['APPROVE', 'CONFIRM', 'REJECT'].includes(act)) {
      return res.status(400).json({ message: 'Action must be APPROVE, CONFIRM, or REJECT' });
    }

    if (act === 'REJECT') {
      if (!rejectionReason.trim()) {
        return res.status(400).json({ message: 'Rejection reason is required' });
      }
      appointment.status = 'REJECTED';
      appointment.rejectionReason = rejectionReason.trim();
      appointment.rejectedAt = new Date();
      if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

      const rejectTpl = emailTemplates.appointmentCancelled({
        patientName: appointment.patientId.name,
        doctorName: appointment.doctorId.name,
        date: appointment.date,
        time: appointment.time,
        reason: appointment.rejectionReason,
        refundPending: false,
        isRejected: true
      });

      await sendApptNotification({
        userId: appointment.patientId._id,
        title: 'Doctor Rejected Appointment',
        message: `Dr. ${appointment.doctorId.name} declined your ${appointment.date} (${appointment.time}) request. Reason: ${appointment.rejectionReason}`,
        type: 'Appointment',
        link: '/consultation?tab=appointments',
        externalRecipient: appointment.patientId,
        emailTemplate: rejectTpl,
        eventKey: `appt_rejected_${appointment._id}`,
        metadata: { appointmentId: appointment._id.toString() }
      });

      return res.json({ message: 'Appointment rejected', appointment });
    }

    if (act === 'CONFIRM') {
      appointment.status = 'CONFIRMED';
      appointment.confirmedAt = new Date();
      if (!appointment.approvedAt) appointment.approvedAt = appointment.confirmedAt;
      if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
        appointment.queueStatus = req.body.queueStatus;
        if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
          appointment.checkedInAt = new Date();
          appointment.checkedInBy = req.user.id;
        }
      }
      await appointment.save();
      await sendAppointmentConfirmationEmail({ appointment });
      return res.json({ message: 'Appointment confirmed. Confirmation email triggered.', appointment });
    }

    // APPROVE
    const clinicSettings = await ClinicSettings.getSingleton();
    const deadlineHours = clinicSettings?.paymentDeadlineHours || 24;
    appointment.status = 'APPROVED';
    appointment.approvedAt = new Date();
    appointment.paymentDeadline = new Date(Date.now() + deadlineHours * 60 * 60 * 1000);
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    const approveTpl = emailTemplates.appointmentApproved({
      patientName: appointment.patientId.name,
      doctorName: appointment.doctorId.name,
      date: appointment.date,
      time: appointment.time,
      consultationType: appointment.consultationType,
      fee: appointment.consultationFee
    });

    await sendApptNotification({
      userId: appointment.patientId._id,
      title: 'Doctor Approved Appointment — Payment Selection Required',
      message: `Dr. ${appointment.doctorId.name} approved your appointment on ${appointment.date} at ${appointment.time}. Consultation fee: ₹${appointment.consultationFee.toFixed(2)}. Choose Pay Online or Pay at Clinic to confirm.`,
      type: 'Payment',
      link: '/consultation?tab=appointments',
      externalRecipient: appointment.patientId,
      emailTemplate: approveTpl,
      eventKey: `appt_approved_${appointment._id}`,
      metadata: { appointmentId: appointment._id.toString() }
    });

    res.json({ message: 'Appointment approved. Patient notified to complete payment.', appointment });
  } catch (error) {
    console.error('Review Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error reviewing appointment' });
  }
};

const validateCancellation = (appointment) => {
  const s = normalizeStatus(appointment.status);
  if (s === 'COMPLETED') return 'Completed appointments cannot be cancelled';
  if (s === 'CANCELLED') return 'Appointment is already cancelled';
  if (s === 'REJECTED') return 'Rejected appointments cannot be cancelled';
  return null;
};

// @desc    Update appointment details/status (Reschedule, Complete, or Admin/Doctor status)
// @route   PUT /appointment/:id
// @access  Private (Doctor, Admin, or Patient owner)
const updateAppointment = async (req, res) => {
  try {
    const { status, date, time, notes, rejectionReason } = req.body;
    const appointmentId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({ message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const isPatientOwner = req.user.role === 'patient' && appointment.patientId.toString() === req.user.id;
    const isAssignedDoctor = req.user.role === 'doctor' && appointment.doctorId.toString() === req.user.id;
    const isStaff = ['receptionist', 'developer'].includes(req.user.role);

    if (!isPatientOwner && !isAssignedDoctor && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to modify this appointment' });
    }

    const nextStatus = status ? normalizeStatus(status) : appointment.status;

    if (req.user.role === 'patient' && status && !['CANCELLED', 'PENDING'].includes(nextStatus)) {
      return res.status(403).json({ message: 'Patients can only cancel or reschedule their own appointments' });
    }

    if (nextStatus === 'CANCELLED') {
      const cancelError = validateCancellation(appointment);
      if (cancelError) return res.status(400).json({ message: cancelError });
    }

    if (nextStatus === 'COMPLETED') {
      const allowedPay =
        appointment.paymentStatus === 'PAID' ||
        appointment.paymentStatus === 'PAID_AT_CLINIC' ||
        (appointment.paymentMethod === 'PAY_AT_CLINIC' && appointment.paymentStatus === 'PENDING');
      if (!allowedPay) {
        return res.status(400).json({ message: 'Only confirmed appointments (paid online or Pay-at-Clinic) can be marked completed' });
      }
    }

    // Double-booking and past-datetime check if rescheduling
    const targetDate = date || appointment.date;
    const targetTime = time || appointment.time;
    if ((date && date !== appointment.date) || (time && time !== appointment.time)) {
      const futureCheck = validateFutureAppointmentDateTime(targetDate, targetTime);
      if (!futureCheck.valid) {
        return res.status(400).json({ message: futureCheck.message });
      }
      const conflict = await Appointment.findOne({
        _id: { $ne: appointment._id },
        doctorId: appointment.doctorId,
        date: targetDate,
        time: targetTime,
        status: { $in: ACTIVE_SLOT_STATUSES }
      });
      if (conflict) {
        return res.status(409).json({ message: 'Selected reschedule slot is already booked' });
      }
    }

    const prevDate = appointment.date;
    const prevTime = appointment.time;
    const prevStatus = appointment.status;
    const isRescheduled = (date && date !== prevDate) || (time && time !== prevTime);

    appointment.status = nextStatus;
    appointment.date = targetDate;
    appointment.time = targetTime;
    if (notes !== undefined) appointment.notes = notes;
    if (rejectionReason !== undefined) appointment.rejectionReason = rejectionReason;
    if (nextStatus === 'APPROVED' && !appointment.approvedAt) appointment.approvedAt = new Date();
    if (nextStatus === 'CONFIRMED' && !appointment.confirmedAt) appointment.confirmedAt = new Date();
    if (nextStatus === 'REJECTED' && !appointment.rejectedAt) appointment.rejectedAt = new Date();

    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('patientId', 'name email age gender skinType')
      .populate('doctorId', 'name email skinType');

    if (nextStatus === 'CANCELLED' && prevStatus !== 'CANCELLED' && populated?.patientId) {
      const cancelTpl = emailTemplates.appointmentCancelled({
        patientName: populated.patientId.name,
        doctorName: populated.doctorId?.name || 'Your Dermatologist',
        date: populated.date,
        time: populated.time,
        reason: populated.cancellationReason || '',
        refundPending: populated.paymentStatus === 'REFUND_PENDING'
      });
      await sendApptNotification({
        userId: populated.patientId._id,
        title: 'Appointment Cancelled',
        message: `Your appointment with Dr. ${populated.doctorId?.name || 'Dermatologist'} on ${populated.date} at ${populated.time} has been cancelled.`,
        type: 'Appointment',
        link: '/consultation?tab=appointments',
        externalRecipient: populated.patientId,
        emailTemplate: cancelTpl,
        eventKey: `appt_cancelled_${populated._id}`,
        metadata: { appointmentId: populated._id.toString() }
      });
    } else if (nextStatus === 'CONFIRMED' && prevStatus !== 'CONFIRMED' && populated?.patientId) {
      await sendAppointmentConfirmationEmail({ appointment: populated });
    } else if (nextStatus === 'APPROVED' && prevStatus !== 'APPROVED' && populated?.patientId) {
      const approveTpl = emailTemplates.appointmentApproved({
        patientName: populated.patientId.name,
        doctorName: populated.doctorId?.name || 'Your Dermatologist',
        date: populated.date,
        time: populated.time,
        consultationType: populated.consultationType,
        fee: populated.consultationFee
      });
      await sendApptNotification({
        userId: populated.patientId._id,
        title: 'Doctor Approved Appointment — Payment Selection Required',
        message: `Dr. ${populated.doctorId?.name || 'Dermatologist'} approved your appointment on ${populated.date} at ${populated.time}.`,
        type: 'Payment',
        link: '/consultation?tab=appointments',
        externalRecipient: populated.patientId,
        emailTemplate: approveTpl,
        eventKey: `appt_approved_${populated._id}`,
        metadata: { appointmentId: populated._id.toString() }
      });
    } else if (nextStatus === 'REJECTED' && prevStatus !== 'REJECTED' && populated?.patientId) {
      const rejectTpl = emailTemplates.appointmentCancelled({
        patientName: populated.patientId.name,
        doctorName: populated.doctorId?.name || 'Your Dermatologist',
        date: populated.date,
        time: populated.time,
        reason: populated.rejectionReason || '',
        refundPending: false,
        isRejected: true
      });
      await sendApptNotification({
        userId: populated.patientId._id,
        title: 'Doctor Rejected Appointment',
        message: `Dr. ${populated.doctorId?.name || 'Dermatologist'} declined your ${populated.date} (${populated.time}) request.`,
        type: 'Appointment',
        link: '/consultation?tab=appointments',
        externalRecipient: populated.patientId,
        emailTemplate: rejectTpl,
        eventKey: `appt_rejected_${populated._id}`,
        metadata: { appointmentId: populated._id.toString() }
      });
    } else if (isRescheduled && populated?.patientId) {
      const reschedTpl = emailTemplates.appointmentRescheduled({
        patientName: populated.patientId.name,
        doctorName: populated.doctorId?.name || 'Your Dermatologist',
        date: targetDate,
        time: targetTime,
        consultationType: populated.consultationType
      });
      await sendApptNotification({
        userId: populated.patientId._id,
        title: 'Appointment Rescheduled',
        message: `Your appointment with Dr. ${populated.doctorId?.name || 'Dermatologist'} has been rescheduled to ${targetDate} at ${targetTime}.`,
        type: 'Appointment',
        link: '/consultation?tab=appointments',
        externalRecipient: populated.patientId,
        emailTemplate: reschedTpl,
        eventKey: `appt_rescheduled_${populated._id}_${targetDate}_${targetTime}`,
        metadata: { appointmentId: populated._id.toString() }
      });
    }

    res.json(populated);
  } catch (error) {
    console.error('Update Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error updating appointment' });
  }
};

// @desc    Create payment order for an APPROVED appointment
// @route   POST /appointment/:id/payment/create-order
// @access  Private (Patient owner)
const createAppointmentPaymentOrder = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate('doctorId', 'name');
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to pay for this appointment' });
    }
    if (appointment.paymentStatus === 'PAID' || appointment.status === 'CONFIRMED') {
      return res.status(400).json({ message: 'Appointment is already paid and confirmed' });
    }
    if (appointment.status !== 'APPROVED') {
      return res.status(400).json({ message: 'Payment is only allowed after doctor approval' });
    }

    const amount = Number(appointment.consultationFee || 50);
    const amountInSmallestUnit = Math.round(amount * 100);
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    let gateway = 'glowtrack_sandbox';
    let keyId = 'gt_sandbox_key';
    let gatewayOrderId = `apt_ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    let currency = 'INR';

    if (razorpayKeyId && razorpayKeySecret) {
      const auth = Buffer.from(`${razorpayKeyId}:${razorpayKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${auth}`
        },
        body: JSON.stringify({
          amount: amountInSmallestUnit,
          currency: 'INR',
          receipt: `apt_rcpt_${appointment._id.toString().slice(-6)}`
        })
      });
      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        throw new Error(`Payment gateway error: ${errText}`);
      }
      const rzpOrder = await rzpRes.json();
      gateway = 'razorpay';
      keyId = razorpayKeyId;
      gatewayOrderId = rzpOrder.id;
      currency = rzpOrder.currency || 'INR';
    }

    appointment.paymentMethod = 'ONLINE';
    appointment.paymentStatus = 'PENDING';
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    await AppointmentTransaction.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId._id || appointment.doctorId,
      amount,
      currency,
      gateway,
      paymentMethod: 'ONLINE',
      collectionMethod: 'GATEWAY',
      gatewayOrderId,
      status: 'PENDING'
    });

    res.json({
      gateway,
      keyId,
      gatewayOrderId,
      amount,
      currency,
      doctorName: appointment.doctorId?.name || 'Dermatologist'
    });
  } catch (error) {
    console.error('Create Appointment Payment Error:', error.message);
    res.status(500).json({ message: error.message || 'Server error creating payment order' });
  }
};

// @desc    Sign sandbox payment for appointment
// @route   POST /appointment/:id/payment/authorize-sandbox
// @access  Private (Patient owner)
const authorizeAppointmentSandbox = async (req, res) => {
  try {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      return res.status(400).json({ message: 'Sandbox disabled when live Razorpay keys are configured' });
    }
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment || appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const { gatewayOrderId } = req.body;
    if (!gatewayOrderId) {
      return res.status(400).json({ message: 'gatewayOrderId is required' });
    }
    const gatewayPaymentId = `apt_pay_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', getPaymentSecret())
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    res.json({ gatewayOrderId, gatewayPaymentId, signature });
  } catch (error) {
    console.error('Authorize Sandbox Error:', error.message);
    res.status(500).json({ message: 'Sandbox authorization failed' });
  }
};

// @desc    Verify payment and confirm appointment
// @route   POST /appointment/:id/payment/verify
// @access  Private (Patient owner)
const verifyAppointmentPayment = async (req, res) => {
  try {
    const { gatewayOrderId, gatewayPaymentId, signature } = req.body;
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (appointment.patientId._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Prevent duplicate payment processing
    if (appointment.paymentStatus === 'PAID' && appointment.status === 'CONFIRMED') {
      return res.status(200).json({
        message: 'Appointment payment already verified',
        appointment,
        duplicatePrevented: true
      });
    }

    if (appointment.status !== 'APPROVED') {
      return res.status(400).json({ message: 'Appointment is not in APPROVED state' });
    }

    const tx = await AppointmentTransaction.findOne({
      appointmentId: appointment._id,
      gatewayOrderId
    });
    if (!tx) {
      return res.status(404).json({ message: 'Payment transaction record not found' });
    }

    const isValid = verifyHmacSignature({ gatewayOrderId, gatewayPaymentId, signature });
    if (!isValid) {
      tx.status = 'FAILED';
      tx.failureReason = 'Invalid payment signature';
      await tx.save();
      appointment.paymentStatus = 'FAILED';
      if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();
      return res.status(400).json({ message: 'Payment signature verification failed' });
    }

    const now = new Date();
    const receiptNumber = `RCPT-APT-${String(Date.now()).slice(-6)}`;

    tx.gatewayPaymentId = gatewayPaymentId;
    tx.signatureVerified = true;
    tx.status = 'PAID';
    tx.receiptNumber = receiptNumber;
    tx.paidAt = now;
    await tx.save();

    appointment.paymentMethod = 'ONLINE';
    appointment.paymentStatus = 'PAID';
    appointment.status = 'CONFIRMED';
    appointment.confirmedAt = now;
    appointment.paidAt = now;
    appointment.receiptNumber = receiptNumber;
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    await sendAppointmentConfirmationEmail({
      appointment,
      amount: tx.amount,
      receiptNumber
    });

    await sendApptNotification({
      userId: appointment.doctorId._id,
      title: 'Patient Completed Payment',
      message: `${appointment.patientId.name} completed payment (₹${tx.amount.toFixed(2)}) for the ${appointment.date} (${appointment.time}) consultation. Slot is now CONFIRMED.`,
      type: 'Payment',
      link: '/doctor/appointments'
    });

    res.json({
      message: 'Payment verified and appointment confirmed',
      appointment,
      transaction: tx
    });
  } catch (error) {
    console.error('Verify Appointment Payment Error:', error.message);
    res.status(500).json({ message: 'Server error verifying payment' });
  }
};

// @desc    Record payment failure (allows retry, keeps appointment APPROVED)
// @route   POST /appointment/:id/payment/fail
// @access  Private (Patient owner)
const recordAppointmentPaymentFailure = async (req, res) => {
  try {
    const { gatewayOrderId, reason = 'Payment declined or cancelled by user' } = req.body;
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (appointment.paymentStatus === 'PAID') {
      return res.status(400).json({ message: 'Payment already completed' });
    }

    if (gatewayOrderId) {
      await AppointmentTransaction.findOneAndUpdate(
        { appointmentId: appointment._id, gatewayOrderId },
        { $set: { status: 'FAILED', failureReason: reason } }
      );
    }

    appointment.paymentStatus = 'FAILED';
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    res.json({ message: 'Payment marked as FAILED. You can retry payment.', appointment });
  } catch (error) {
    console.error('Record Payment Failure Error:', error.message);
    res.status(500).json({ message: 'Server error recording payment failure' });
  }
};

// @desc    Secure payment webhook handler
// @route   POST /appointment/payment/webhook
// @access  Public (Verified via HMAC signature header)
const handlePaymentWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || getPaymentSecret();
    if (!signature) {
      return res.status(400).json({ message: 'Missing webhook signature' });
    }

    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    let sigValid = false;
    try {
      sigValid = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      sigValid = false;
    }

    if (!sigValid) {
      return res.status(401).json({ message: 'Invalid webhook signature' });
    }

    const event = req.body.event;
    const entity = req.body?.payload?.payment?.entity || {};
    const gatewayOrderId = entity.order_id;
    const gatewayPaymentId = entity.id;

    if (!gatewayOrderId) {
      return res.json({ received: true });
    }

    const tx = await AppointmentTransaction.findOne({ gatewayOrderId });
    if (!tx) {
      return res.json({ received: true });
    }

    if (event === 'payment.captured' && tx.status !== 'PAID') {
      const receiptNumber = tx.receiptNumber || `RCPT-APT-${String(Date.now()).slice(-6)}`;
      tx.status = 'PAID';
      tx.gatewayPaymentId = gatewayPaymentId || tx.gatewayPaymentId;
      tx.signatureVerified = true;
      tx.receiptNumber = receiptNumber;
      tx.paidAt = new Date();
      await tx.save();

      const updatedAppt = await Appointment.findByIdAndUpdate(
        tx.appointmentId,
        {
          $set: {
            paymentStatus: 'PAID',
            status: 'CONFIRMED',
            confirmedAt: new Date(),
            receiptNumber
          }
        },
        { new: true }
      )
        .populate('patientId', 'name email mobileNumber')
        .populate('doctorId', 'name email');

      if (updatedAppt?.patientId?.email) {
        const confirmedTpl = emailTemplates.appointmentConfirmed({
          patientName: updatedAppt.patientId.name,
          doctorName: updatedAppt.doctorId?.name || 'Your Dermatologist',
          date: updatedAppt.date,
          time: updatedAppt.time,
          consultationType: updatedAppt.consultationType,
          amount: tx.amount,
          receiptNumber
        });
        await sendApptNotification({
          userId: updatedAppt.patientId._id,
          title: 'Payment Successful — Appointment Confirmed',
          message: `Your payment of ₹${tx.amount.toFixed(2)} (Receipt: ${receiptNumber}) was verified. Your appointment with Dr. ${updatedAppt.doctorId?.name || 'Dermatologist'} on ${updatedAppt.date} at ${updatedAppt.time} is CONFIRMED.`,
          type: 'Payment',
          link: '/consultation?tab=appointments',
          externalRecipient: updatedAppt.patientId,
          emailTemplate: confirmedTpl,
          eventKey: `appt_confirmed_online_${updatedAppt._id}`,
          metadata: { appointmentId: updatedAppt._id.toString(), receiptNumber, source: 'webhook' }
        });
      }
    } else if (event === 'payment.failed' && tx.status !== 'PAID') {
      tx.status = 'FAILED';
      tx.failureReason = entity.error_description || 'Webhook reported payment failure';
      await tx.save();

      await Appointment.findByIdAndUpdate(tx.appointmentId, {
        $set: { paymentStatus: 'FAILED' }
      });
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook Error:', error.message);
    res.status(500).json({ message: 'Webhook processing error' });
  }
};

// @desc    Get payment receipt for a paid appointment
// @route   GET /appointment/:id/receipt
// @access  Private (Owner, Assigned Doctor, or Admin)
const getAppointmentReceipt = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email mobileNumber')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const isOwner = appointment.patientId._id.toString() === req.user.id;
    const isDoctor = appointment.doctorId._id.toString() === req.user.id;
    if (!isOwner && !isDoctor && !['receptionist', 'developer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const tx = await AppointmentTransaction.findOne({
      appointmentId: appointment._id,
      status: { $in: ['PAID', 'PAID_AT_CLINIC', 'REFUND_PENDING', 'REFUNDED'] }
    }).sort({ createdAt: -1 });

    if (!tx) {
      return res.status(404).json({ message: 'No verified payment receipt found for this appointment' });
    }

    res.json({
      receiptNumber: tx.receiptNumber || appointment.receiptNumber,
      appointmentId: appointment._id,
      date: appointment.date,
      time: appointment.time,
      consultationType: appointment.consultationType,
      patient: appointment.patientId,
      doctor: appointment.doctorId,
      amount: tx.amount,
      currency: tx.currency,
      paymentMethod: appointment.paymentMethod,
      collectionMethod: tx.collectionMethod,
      gateway: tx.gateway,
      gatewayPaymentId: tx.gatewayPaymentId,
      paymentStatus: appointment.paymentStatus,
      paidAt: tx.paidAt || appointment.paidAt
    });
  } catch (error) {
    console.error('Get Receipt Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving receipt' });
  }
};

// @desc    Cancel an appointment (handles refund status + slot release + notifications)
// @route   PATCH /appointment/:id/cancel
// @access  Private (Patient owner, Assigned Doctor, or Admin)
const cancelAppointment = async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const { reason = '' } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({ message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(appointmentId)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const isPatientOwner = req.user.role === 'patient' && appointment.patientId._id.toString() === req.user.id;
    const isAssignedDoctor = req.user.role === 'doctor' && appointment.doctorId._id.toString() === req.user.id;
    const isStaff = ['receptionist', 'developer'].includes(req.user.role);

    if (!isPatientOwner && !isAssignedDoctor && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
    }

    const cancelError = validateCancellation(appointment);
    if (cancelError) {
      return res.status(400).json({ message: cancelError });
    }

    appointment.status = 'CANCELLED';
    appointment.cancelledAt = new Date();
    appointment.cancellationReason = reason.trim();

    if (appointment.paymentStatus === 'PAID') {
      appointment.paymentStatus = 'REFUND_PENDING';
      await AppointmentTransaction.updateMany(
        { appointmentId: appointment._id, status: 'PAID' },
        { $set: { status: 'REFUND_PENDING' } }
      );
    }

    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    const cancelTpl = emailTemplates.appointmentCancelled({
      patientName: appointment.patientId.name,
      doctorName: appointment.doctorId.name,
      date: appointment.date,
      time: appointment.time,
      reason: appointment.cancellationReason,
      refundPending: appointment.paymentStatus === 'REFUND_PENDING'
    });

    await sendApptNotification({
      userId: appointment.patientId._id,
      title: 'Appointment Cancelled',
      message: `Your appointment with Dr. ${appointment.doctorId.name} on ${appointment.date} at ${appointment.time} has been cancelled.${appointment.paymentStatus === 'REFUND_PENDING' ? ' Your consultation fee refund is pending.' : ''}`,
      type: 'Appointment',
      link: '/consultation?tab=appointments',
      externalRecipient: appointment.patientId,
      emailTemplate: cancelTpl,
      eventKey: `appt_cancelled_${appointment._id}`,
      metadata: { appointmentId: appointment._id.toString() }
    });

    await sendApptNotification({
      userId: appointment.doctorId._id,
      title: 'Appointment Cancelled',
      message: `Appointment with ${appointment.patientId.name} on ${appointment.date} at ${appointment.time} was cancelled. The slot is now released.`,
      type: 'Appointment',
      link: '/doctor/appointments'
    });

    res.json({
      message: 'Appointment cancelled successfully',
      appointment
    });
  } catch (error) {
    console.error('Cancel Appointment Error:', error.message);
    res.status(500).json({ message: 'Server error cancelling appointment' });
  }
};

// @desc    Patient selects PAY_AT_CLINIC after doctor approval (CONFIRMED, paymentStatus remains PENDING)
// @route   POST /appointment/:id/payment/pay-at-clinic
// @access  Private (Patient owner)
const selectPayAtClinic = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (appointment.patientId._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (appointment.paymentStatus === 'PAID' || appointment.paymentStatus === 'PAID_AT_CLINIC') {
      return res.status(400).json({ message: 'Appointment is already paid' });
    }
    if (appointment.status !== 'APPROVED') {
      return res.status(400).json({ message: 'Pay at Clinic can only be selected for APPROVED appointments' });
    }

    appointment.paymentMethod = 'PAY_AT_CLINIC';
    appointment.paymentStatus = 'PENDING';
    appointment.status = 'CONFIRMED';
    appointment.confirmedAt = new Date();
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    const clinicConfirmTpl = emailTemplates.payAtClinicConfirmation({
      patientName: appointment.patientId.name,
      doctorName: appointment.doctorId.name,
      date: appointment.date,
      time: appointment.time,
      consultationType: appointment.consultationType,
      fee: appointment.consultationFee
    });

    await sendApptNotification({
      userId: appointment.patientId._id,
      title: 'Appointment Confirmed — Clinic Payment Pending',
      message: `Your appointment with Dr. ${appointment.doctorId.name} on ${appointment.date} at ${appointment.time} is CONFIRMED. Please pay ₹${appointment.consultationFee.toFixed(2)} at the clinic reception desk (Cash, UPI, or Card) 15 minutes before your visit.`,
      type: 'Appointment',
      link: '/consultation?tab=appointments',
      externalRecipient: appointment.patientId,
      emailTemplate: clinicConfirmTpl,
      eventKey: `appt_confirmed_clinic_${appointment._id}`,
      metadata: { appointmentId: appointment._id.toString() }
    });

    await sendApptNotification({
      userId: appointment.doctorId._id,
      title: 'Appointment Confirmed (Pay at Clinic)',
      message: `${appointment.patientId.name} confirmed the ${appointment.date} (${appointment.time}) appointment with Pay at Clinic (₹${appointment.consultationFee.toFixed(2)} due at reception).`,
      type: 'Appointment',
      link: '/doctor/appointments'
    });

    res.json({
      message: 'Appointment confirmed with Pay at Clinic. Payment remains PENDING until collected at reception.',
      appointment
    });
  } catch (error) {
    console.error('Pay at Clinic Error:', error.message);
    res.status(500).json({ message: 'Server error selecting Pay at Clinic' });
  }
};

// @desc    Reception / Admin collects payment at clinic
// @route   POST /appointment/:id/payment/collect-clinic
// @access  Private (Admin only)
const collectClinicPayment = async (req, res) => {
  try {
    const { collectionMethod, transactionRef = '', notes = '' } = req.body;
    if (!['CASH', 'UPI', 'CARD'].includes(collectionMethod)) {
      return res.status(400).json({ message: 'Collection method must be CASH, UPI, or CARD' });
    }
    if (['UPI', 'CARD'].includes(collectionMethod) && !transactionRef.trim()) {
      return res.status(400).json({ message: `Transaction reference is required for ${collectionMethod} payments` });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (!['CONFIRMED', 'COMPLETED'].includes(appointment.status)) {
      return res.status(400).json({ message: 'Clinic payment can only be collected for CONFIRMED or COMPLETED appointments' });
    }
    if (['PAID', 'PAID_AT_CLINIC'].includes(appointment.paymentStatus)) {
      return res.status(400).json({ message: 'Payment has already been recorded for this appointment' });
    }

    const now = new Date();
    const receiptNumber = `RCPT-CLN-${String(Date.now()).slice(-6)}`;

    appointment.paymentMethod = 'PAY_AT_CLINIC';
    appointment.paymentStatus = 'PAID_AT_CLINIC';
    appointment.clinicCollectionMethod = collectionMethod;
    appointment.clinicTransactionRef = transactionRef.trim();
    appointment.collectedBy = req.user.id;
    appointment.paidAt = now;
    appointment.receiptNumber = receiptNumber;
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    const tx = await AppointmentTransaction.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId._id,
      doctorId: appointment.doctorId._id,
      amount: appointment.consultationFee || 50,
      currency: 'INR',
      gateway: 'clinic_reception',
      paymentMethod: 'PAY_AT_CLINIC',
      collectionMethod,
      collectedBy: req.user.id,
      gatewayOrderId: `CLN-${appointment._id.toString().slice(-6)}-${Date.now()}`,
      gatewayPaymentId: transactionRef.trim() || `CASH-${String(Date.now()).slice(-6)}`,
      signatureVerified: true,
      status: 'PAID_AT_CLINIC',
      receiptNumber,
      notes: notes.trim(),
      paidAt: now
    });

    const clinicPaidTpl = emailTemplates.clinicPaymentReceived({
      patientName: appointment.patientId.name,
      doctorName: appointment.doctorId.name,
      date: appointment.date,
      time: appointment.time,
      amount: tx.amount,
      collectionMethod,
      receiptNumber
    });

    await sendApptNotification({
      userId: appointment.patientId._id,
      title: 'Clinic Payment Recorded',
      message: `Your clinic payment of ₹${tx.amount.toFixed(2)} via ${collectionMethod} (Receipt: ${receiptNumber}) has been recorded.`,
      type: 'Payment',
      link: '/consultation?tab=appointments',
      externalRecipient: appointment.patientId,
      emailTemplate: clinicPaidTpl,
      eventKey: `appt_clinic_paid_${appointment._id}`,
      metadata: { appointmentId: appointment._id.toString(), receiptNumber }
    });

    res.json({
      message: 'Clinic payment recorded successfully',
      appointment,
      transaction: tx
    });
  } catch (error) {
    console.error('Collect Clinic Payment Error:', error.message);
    res.status(500).json({ message: 'Server error recording clinic payment' });
  }
};

// @desc    Admin overview of appointments, pending clinic payments, transactions & daily revenue
// @route   GET /appointment/admin/overview
// @access  Private (Admin only)
const getAdminAppointmentsAndPayments = async (req, res) => {
  try {
    const { date, doctorId, patientSearch, paymentMethod, paymentStatus, status } = req.query;

    const apptQuery = {};
    if (date) apptQuery.date = date;
    if (doctorId && doctorId !== 'All') apptQuery.doctorId = doctorId;
    if (paymentMethod && paymentMethod !== 'All') apptQuery.paymentMethod = paymentMethod;
    if (paymentStatus && paymentStatus !== 'All') apptQuery.paymentStatus = paymentStatus;
    if (status && status !== 'All') apptQuery.status = status;

    let appointments = await Appointment.find(apptQuery)
      .populate('patientId', 'name email mobileNumber')
      .populate('doctorId', 'name email')
      .populate('collectedBy', 'name email')
      .sort({ date: -1, createdAt: -1 });

    if (patientSearch && patientSearch.trim()) {
      const q = patientSearch.trim().toLowerCase();
      appointments = appointments.filter(
        (a) =>
          a._id.toString().toLowerCase().includes(q) ||
          (a.patientId?.name || '').toLowerCase().includes(q) ||
          (a.patientId?.email || '').toLowerCase().includes(q)
      );
    }

    const transactions = await AppointmentTransaction.find()
      .populate('patientId', 'name email')
      .populate('doctorId', 'name')
      .populate('collectedBy', 'name')
      .sort({ createdAt: -1 });

    const doctors = await User.find({ role: 'doctor', status: { $ne: 'suspended' } }).select('name email');

    const todayStr = new Date().toISOString().split('T')[0];
    let totalOnlineRevenue = 0;
    let totalClinicRevenue = 0;
    let dailyRevenue = 0;

    transactions.forEach((t) => {
      if (t.status === 'PAID') {
        totalOnlineRevenue += t.amount;
        if (t.paidAt && t.paidAt.toISOString().split('T')[0] === todayStr) {
          dailyRevenue += t.amount;
        }
      } else if (t.status === 'PAID_AT_CLINIC') {
        totalClinicRevenue += t.amount;
        if (t.paidAt && t.paidAt.toISOString().split('T')[0] === todayStr) {
          dailyRevenue += t.amount;
        }
      }
    });

    const pendingClinicCount = await Appointment.countDocuments({
      status: { $in: ['CONFIRMED', 'COMPLETED'] },
      paymentStatus: 'PENDING'
    });
    const refundPendingCount = await Appointment.countDocuments({ paymentStatus: 'REFUND_PENDING' });

    res.json({
      appointments,
      transactions,
      doctors,
      summary: {
        totalOnlineRevenue: Math.round(totalOnlineRevenue * 100) / 100,
        totalClinicRevenue: Math.round(totalClinicRevenue * 100) / 100,
        dailyRevenue: Math.round(dailyRevenue * 100) / 100,
        pendingClinicCount,
        refundPendingCount
      }
    });
  } catch (error) {
    console.error('Admin Appointments Overview Error:', error.message);
    res.status(500).json({ message: 'Server error loading admin appointment & payment overview' });
  }
};

// @desc    Admin processes refund for a cancelled paid appointment
// @route   POST /appointment/:id/payment/refund
// @access  Private (Admin only)
const processAppointmentRefund = async (req, res) => {
  try {
    const { refundId = '', confirmRefund = false } = req.body;
    if (!confirmRefund) {
      return res.status(400).json({ message: 'Explicit refund confirmation is required' });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    if (appointment.paymentStatus !== 'REFUND_PENDING') {
      return res.status(400).json({ message: 'Appointment does not have a pending refund' });
    }

    const now = new Date();
    const finalRefundId = refundId.trim() || `RFND-APT-${String(Date.now()).slice(-6)}`;

    appointment.paymentStatus = 'REFUNDED';
    if (req.body.queueStatus && ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'].includes(req.body.queueStatus)) {
      appointment.queueStatus = req.body.queueStatus;
      if (req.body.queueStatus === 'CHECKED_IN' && !appointment.checkedInAt) {
        appointment.checkedInAt = new Date();
        appointment.checkedInBy = req.user.id;
      }
    }

    await appointment.save();

    await AppointmentTransaction.updateMany(
      { appointmentId: appointment._id, status: 'REFUND_PENDING' },
      {
        $set: {
          status: 'REFUNDED',
          refundId: finalRefundId,
          refundedBy: req.user.id,
          refundedAt: now
        }
      }
    );

    await sendApptNotification({
      userId: appointment.patientId._id,
      title: 'Appointment Refund Completed',
      message: `Your consultation refund of ₹${appointment.consultationFee.toFixed(2)} (Ref: ${finalRefundId}) has been completed.`,
      type: 'Refund',
      link: '/consultation?tab=appointments'
    });

    res.json({ message: 'Refund marked as REFUNDED', appointment, refundId: finalRefundId });
  } catch (error) {
    console.error('Process Appointment Refund Error:', error.message);
    res.status(500).json({ message: 'Server error processing appointment refund' });
  }
};

module.exports = {
  getDoctorAvailability,
  updateDoctorAvailability,
  getBookedSlots,
  bookAppointment,
  getAppointments,
  reviewAppointment,
  updateAppointment,
  createAppointmentPaymentOrder,
  authorizeAppointmentSandbox,
  verifyAppointmentPayment,
  recordAppointmentPaymentFailure,
  handlePaymentWebhook,
  getAppointmentReceipt,
  cancelAppointment,
  selectPayAtClinic,
  collectClinicPayment,
  getAdminAppointmentsAndPayments,
  processAppointmentRefund
};
