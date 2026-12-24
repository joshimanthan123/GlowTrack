const mongoose = require('mongoose');

const returnRequestSchema = new mongoose.Schema({
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true
  },
  orderId: {
    type: String,
    required: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['Return', 'Replacement'],
    default: 'Return'
  },
  reason: {
    type: String,
    required: [true, 'Return reason is required'],
    trim: true
  },
  comments: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: String,
    enum: ['Requested', 'Approved', 'Rejected', 'Picked Up', 'Completed'],
    default: 'Requested'
  },
  adminNotes: {
    type: String,
    default: ''
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  processedAt: {
    type: Date
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
