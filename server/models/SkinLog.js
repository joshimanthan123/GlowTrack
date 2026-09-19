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
  notes: {
    type: String,
    default: ''
  },
  imageUrl: {
    type: String,
    default: ''
  },
  imagePublicId: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// A user can only log one journal entry per calendar date
skinLogSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('SkinLog', skinLogSchema);
