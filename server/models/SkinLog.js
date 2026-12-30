const mongoose = require('mongoose');

const skinLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: String, // Format: YYYY-MM-DD
    required: true
  },
  acne: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  oiliness: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  dryness: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  pigmentation: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  redness: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  irritation: {
    type: Number,
    min: 1,
    max: 5,
    default: 1
  },
  skinCondition: {
    type: String,
    enum: ['Normal', 'Clear', 'Mild Breakout', 'Acne Flare', 'Dry / Flaky', 'Oily / Congested', 'Sensitive / Irritated', 'Recovering'],
    default: 'Normal'
  },
  severity: {
    type: String,
    enum: ['Mild', 'Moderate', 'Severe'],
    default: 'Mild'
  },
  notes: {
    type: String,
    default: ''
  },
  photos: {
    type: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
        uploadedAt: { type: Date, default: Date.now }
      }
    ],
    default: []
  },
  imageUrl: {
    type: String,
    default: ''
  },
  imagePublicId: {
    type: String,
    default: ''
  },
  doctorObservations: {
    type: [
      {
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        doctorName: { type: String, default: 'Doctor' },
        note: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    default: []
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// A user can only log one journal entry per calendar date
skinLogSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('SkinLog', skinLogSchema);
