const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
  period: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'night'],
    required: true
  },
  time: {
    type: String,
    required: true,
    match: /^([01]\d|2[0-3]):([0-5]\d)$/
  }
}, { _id: false });

const scheduleChangeSchema = new mongoose.Schema({
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  changedByRole: {
    type: String,
    enum: ['patient', 'doctor', 'developer'],
    required: true
  },
  changeType: {
    type: String,
    enum: ['CREATED', 'PATIENT_TIME_UPDATE', 'DOCTOR_REVIEW', 'PAUSED', 'RESUMED'],
    required: true
  },
  previousSlots: {
    type: [timeSlotSchema],
    default: []
  },
  newSlots: {
    type: [timeSlotSchema],
    default: []
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  reason: {
    type: String,
    default: ''
  },
  changedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const medicineScheduleSchema = new mongoose.Schema({
  prescriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription',
    required: true,
    index: true
  },
  prescriptionItemId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  medicineName: {
    type: String,
    required: true,
    trim: true
  },
  dosage: {
    type: String,
    default: '',
    trim: true
  },
  frequency: {
    type: String,
    default: '',
    trim: true
  },
  durationDays: {
    type: Number,
    required: true,
    min: 1,
    default: 7
  },
  instructions: {
    type: String,
    default: '',
    trim: true
  },
  prescribedPeriods: {
    type: [String],
    enum: ['morning', 'afternoon', 'evening', 'night'],
    required: true
  },
  proposedSlots: {
    type: [timeSlotSchema],
    default: []
  },
  approvedSlots: {
    type: [timeSlotSchema],
    default: []
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  status: {
    type: String,
    enum: [
      'AWAITING_PATIENT',
      'PENDING_APPROVAL',
      'APPROVED',
      'REJECTED',
      'ACTIVE',
      'COMPLETED',
      'CANCELLED'
    ],
    default: 'AWAITING_PATIENT',
    index: true
  },
  doctorComment: {
    type: String,
    default: ''
  },
  startDate: {
    type: Date,
    default: null
  },
  endDate: {
    type: Date,
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  },
  isPaused: {
    type: Boolean,
    default: false,
    index: true
  },
  pausedAt: {
    type: Date,
    default: null
  },
  changeHistory: {
    type: [scheduleChangeSchema],
    default: []
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('MedicineSchedule', medicineScheduleSchema);
