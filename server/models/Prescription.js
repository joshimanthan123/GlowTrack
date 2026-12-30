const mongoose = require('mongoose');

const prescriptionItemSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    default: null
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
  duration: {
    type: String,
    default: '',
    trim: true
  },
  quantity: {
    type: Number,
    default: 1,
    min: 1
  },
  dispensedQuantity: {
    type: Number,
    default: 0,
    min: 0
  },
  instructions: {
    type: String,
    default: '',
    trim: true
  },
  administrationPeriods: {
    type: [String],
    enum: ['morning', 'afternoon', 'evening', 'night'],
    default: []
  },
  durationDays: {
    type: Number,
    default: 7,
    min: 1
  },
  substitutionApproved: {
    type: Boolean,
    default: false
  },
  substituteMedicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    default: null
  },
  substituteMedicineName: {
    type: String,
    default: ''
  }
}, { _id: true });

const prescriptionVersionSchema = new mongoose.Schema({
  version: { type: Number, required: true },
  updatedAt: { type: Date, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reason: { type: String, default: '' },
  diagnosis: { type: String, default: '' },
  treatment: { type: String, default: '' },
  medicines: { type: String, default: '' },
  items: { type: [prescriptionItemSchema], default: [] }
}, { _id: false });

const prescriptionSchema = new mongoose.Schema({
  prescriptionCode: {
    type: String,
    unique: true,
    sparse: true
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
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    default: null
  },
  diagnosis: {
    type: String,
    required: [true, 'Please add a diagnosis description']
  },
  treatment: {
    type: String,
    default: ''
  },
  notes: {
    type: String,
    default: ''
  },
  medicines: {
    type: String,
    default: ''
  },
  items: {
    type: [prescriptionItemSchema],
    default: []
  },
  generalAdvice: {
    type: String,
    default: ''
  },
  morningRoutine: {
    type: [String],
    default: [] // Array of products/instructions to add to morning routine
  },
  eveningRoutine: {
    type: [String],
    default: [] // Array of products/instructions to add to evening routine
  },
  status: {
    type: String,
    enum: ['DRAFT', 'FINALIZED', 'CANCELLED'],
    default: 'FINALIZED'
  },
  pharmacyStatus: {
    type: String,
    enum: [
      'NOT_SENT',
      'PENDING',
      'RECEIVED_BY_PHARMACY',
      'PREPARING',
      'PARTIALLY_DISPENSED',
      'READY_FOR_COLLECTION',
      'DISPENSED',
      'UNAVAILABLE',
      'CANCELLED'
    ],
    default: 'PENDING'
  },
  version: {
    type: Number,
    default: 1
  },
  versions: {
    type: [prescriptionVersionSchema],
    default: []
  },
  substitutionRequest: {
    requested: { type: Boolean, default: false },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requestedAt: { type: Date },
    reason: { type: String, default: '' },
    targetItemId: { type: String, default: '' },
    suggestedMedicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
    suggestedMedicineName: { type: String, default: '' },
    status: { type: String, enum: ['NONE', 'PENDING', 'APPROVED', 'REJECTED'], default: 'NONE' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date }
  },
  finalizedAt: {
    type: Date
  },
  cancelledAt: {
    type: Date
  },
  cancellationReason: {
    type: String,
    default: ''
  },
  timingStatus: {
    type: String,
    enum: [
      'NOT_REQUESTED',
      'AWAITING_PATIENT',
      'AWAITING_DOCTOR_APPROVAL',
      'APPROVED',
      'REJECTED',
      'COMPLETED',
      'CANCELLED'
    ],
    default: 'NOT_REQUESTED'
  },
  timingRequestedAt: {
    type: Date,
    default: null
  },
  timingApprovedAt: {
    type: Date,
    default: null
  },
  startDate: {
    type: Date,
    default: null
  },
  endDate: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
