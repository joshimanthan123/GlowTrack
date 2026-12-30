const mongoose = require('mongoose');

const dispenseItemSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    default: null
  },
  medicineName: {
    type: String,
    required: true
  },
  batchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicineBatch',
    default: null
  },
  batchNumber: {
    type: String,
    default: ''
  },
  prescribedQty: {
    type: Number,
    default: 0
  },
  dispensedQty: {
    type: Number,
    required: true,
    min: 1
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0
  },
  taxRate: {
    type: Number,
    default: 5
  },
  lineTotal: {
    type: Number,
    required: true,
    min: 0
  }
}, { _id: false });

const pharmacyDispenseSchema = new mongoose.Schema({
  dispenseCode: {
    type: String,
    required: true,
    unique: true
  },
  billNumber: {
    type: String,
    required: true,
    unique: true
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
    required: true
  },
  pharmacistId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  items: {
    type: [dispenseItemSchema],
    default: []
  },
  subtotal: {
    type: Number,
    required: true,
    min: 0
  },
  taxAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  dispenseStatus: {
    type: String,
    enum: ['PARTIAL', 'DISPENSED'],
    default: 'DISPENSED'
  },
  paymentMethod: {
    type: String,
    enum: ['PENDING', 'CASH', 'UPI', 'ONLINE'],
    default: 'PENDING'
  },
  paymentStatus: {
    type: String,
    enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_PAID'],
    default: 'PENDING'
  },
  paidAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  paymentRef: {
    type: String,
    default: ''
  },
  transactions: {
    type: [
      {
        method: { type: String, enum: ['CASH', 'UPI', 'ONLINE'] },
        amount: { type: Number, min: 0 },
        status: { type: String, enum: ['PAID', 'FAILED', 'REFUNDED'] },
        reference: { type: String, default: '' },
        failureReason: { type: String, default: '' },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        recordedAt: { type: Date, default: Date.now }
      }
    ],
    default: []
  },
  paidAt: {
    type: Date
  },
  collectedAt: {
    type: Date
  },
  notes: {
    type: String,
    default: ''
  },
  dispensedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('PharmacyDispense', pharmacyDispenseSchema);
