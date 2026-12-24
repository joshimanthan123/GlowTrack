const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema({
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
  returnRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReturnRequest',
    default: null
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  paymentMethod: {
    type: String,
    enum: ['COD', 'ONLINE', 'WALLET'],
    required: true
  },
  refundMethod: {
    type: String,
    enum: ['Original Payment Method', 'Bank Transfer / UPI', 'GlowTrack Wallet'],
    default: 'Original Payment Method'
  },
  refundDetails: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['Pending', 'Initiated', 'Processing', 'Completed', 'Failed'],
    default: 'Initiated'
  },
  gatewayRefundId: {
    type: String,
    default: ''
  },
  confirmedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  confirmedAt: {
    type: Date
  },
  notes: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Refund', refundSchema);
