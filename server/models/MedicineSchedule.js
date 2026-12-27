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
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('MedicineSchedule', medicineScheduleSchema);
