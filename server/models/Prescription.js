const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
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
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
