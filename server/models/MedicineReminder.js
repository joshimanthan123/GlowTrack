const mongoose = require('mongoose');

const medicineReminderSchema = new mongoose.Schema({
  scheduleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicineSchedule',
    required: true,
    index: true
  },
  prescriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription',
    required: true,
    index: true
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
    default: ''
  },
  instructions: {
    type: String,
    default: ''
  },
  period: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'night'],
    required: true
  },
  scheduledTimeLabel: {
    type: String,
    required: true
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  scheduledAt: {
    type: Date,
    required: true,
    index: true
  },
  snoozedUntil: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['PENDING', 'NOTIFIED', 'TAKEN', 'SKIPPED', 'SNOOZED', 'MISSED', 'DISMISSED', 'CANCELLED'],
    default: 'PENDING',
    index: true
  },
  notifiedAt: {
    type: Date,
    default: null
  },
  missedNotifiedAt: {
    type: Date,
    default: null
  },
  actionAt: {
    type: Date,
    default: null
  },
  dedupeKey: {
    type: String,
    required: true,
    unique: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('MedicineReminder', medicineReminderSchema);
