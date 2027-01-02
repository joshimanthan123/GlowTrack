const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema({
  to: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  subject: {
    type: String,
    required: true
  },
  template: {
    type: String,
    default: 'custom'
  },
  eventKey: {
    type: String,
    default: '',
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'sent', 'failed', 'skipped'],
    default: 'pending',
    index: true
  },
  messageId: {
    type: String,
    default: ''
  },
  error: {
    type: String,
    default: ''
  },
  attempts: {
    type: Number,
    default: 0
  },
  html: {
    type: String,
    default: ''
  },
  text: {
    type: String,
    default: ''
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  sentAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('EmailLog', emailLogSchema);
