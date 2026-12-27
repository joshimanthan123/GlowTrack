const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true,
    index: true
  },
  batchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicineBatch',
    default: null
  },
  type: {
    type: String,
    enum: ['RESTOCK', 'DISPENSE', 'ADJUSTMENT', 'EXPIRED_WRITE_OFF', 'RETURN'],
    required: true
  },
  quantityDelta: {
    type: Number,
    required: true
  },
  balanceAfter: {
    type: Number,
    required: true
  },
  referenceType: {
    type: String,
    default: 'Manual'
  },
  referenceId: {
    type: String,
    default: ''
  },
  reason: {
    type: String,
    default: ''
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('StockMovement', stockMovementSchema);
