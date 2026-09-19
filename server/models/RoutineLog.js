const mongoose = require('mongoose');

const routineLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: String, // Format: YYYY-MM-DD
    required: true
  },
  morning: {
    completed: {
      type: Boolean,
      default: false
    },
    products: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    }]
  },
  evening: {
    completed: {
      type: Boolean,
      default: false
    },
    products: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    }]
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure a user can only have one routine log per calendar date
routineLogSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('RoutineLog', routineLogSchema);
