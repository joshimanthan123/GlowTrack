const mongoose = require('mongoose');

const appointmentTransactionSchema = new mongoose.Schema({
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    required: true,
    index: true
  },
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
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'INR'
  },
  gateway: {
    type: String,
    default: 'glowtrack_sandbox'
  },
  paymentMethod: {
    type: String,
    enum: ['ONLINE', 'PAY_AT_CLINIC'],
    default: 'ONLINE'
  },
  collectionMethod: {
    type: String,
    enum: ['GATEWAY', 'CASH', 'UPI', 'CARD'],
    default: 'GATEWAY'
  },
  collectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  gatewayOrderId: {
    type: String,
    required: true,
    index: true
  },
  gatewayPaymentId: {
    type: String,
    default: ''
  },
  signatureVerified: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['PENDING', 'PAID', 'FAILED', 'PAID_AT_CLINIC', 'REFUND_PENDING', 'REFUNDED'],
    default: 'PENDING'
  },
  notes: {
    type: String,
    default: ''
  },
  refundedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  refundedAt: {
    type: Date
  },
  failureReason: {
    type: String,
    default: ''
  },
  receiptNumber: {
    type: String,
    default: ''
  },
  refundId: {
    type: String,
    default: ''
  },
  paidAt: {
    type: Date
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('AppointmentTransaction', appointmentTransactionSchema);
