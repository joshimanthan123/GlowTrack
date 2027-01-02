const mongoose = require('mongoose');

const APPOINTMENT_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED'
];

const PAYMENT_STATUSES = [
  'NOT_INITIATED',
  'PENDING',
  'PAID',
  'FAILED',
  'PAID_AT_CLINIC',
  'REFUND_PENDING',
  'REFUNDED'
];

const PAYMENT_METHODS = ['NONE', 'ONLINE', 'PAY_AT_CLINIC'];
const CLINIC_COLLECTION_METHODS = ['NONE', 'CASH', 'UPI', 'CARD'];

const appointmentSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: String, // YYYY-MM-DD
    required: true
  },
  time: {
    type: String, // e.g. "10:30 AM"
    required: true
  },
  consultationType: {
    type: String,
    enum: ['Video Consultation', 'In-Clinic Visit', 'Audio / Chat Consultation'],
    default: 'Video Consultation'
  },
  reason: {
    type: String,
    default: ''
  },
  notes: {
    type: String,
    default: ''
  },
  consultationFee: {
    type: Number,
    default: 50
  },
  status: {
    type: String,
    enum: APPOINTMENT_STATUSES,
    default: 'PENDING'
  },
  paymentStatus: {
    type: String,
    enum: PAYMENT_STATUSES,
    default: 'NOT_INITIATED'
  },
  paymentMethod: {
    type: String,
    enum: PAYMENT_METHODS,
    default: 'NONE'
  },
  clinicCollectionMethod: {
    type: String,
    enum: CLINIC_COLLECTION_METHODS,
    default: 'NONE'
  },
  clinicTransactionRef: {
    type: String,
    default: ''
  },
  collectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  paidAt: {
    type: Date
  },
  paymentDeadline: {
    type: Date
  },
  rejectionReason: {
    type: String,
    default: ''
  },
  cancellationReason: {
    type: String,
    default: ''
  },
  receiptNumber: {
    type: String,
    default: ''
  },
  approvedAt: { type: Date },
  rejectedAt: { type: Date },
  confirmedAt: { type: Date },
  confirmationEmailSentAt: { type: Date, default: null },
  cancelledAt: { type: Date },
  checkedInAt: { type: Date },
  checkedInBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  queueStatus: {
    type: String,
    enum: ['WAITING', 'CHECKED_IN', 'IN_CONSULTATION', 'DONE'],
    default: 'WAITING'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

appointmentSchema.index(
  { doctorId: 1, date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['PENDING', 'APPROVED', 'CONFIRMED'] } }
  }
);

appointmentSchema.statics.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
appointmentSchema.statics.PAYMENT_STATUSES = PAYMENT_STATUSES;
appointmentSchema.statics.PAYMENT_METHODS = PAYMENT_METHODS;

module.exports = mongoose.model('Appointment', appointmentSchema);
