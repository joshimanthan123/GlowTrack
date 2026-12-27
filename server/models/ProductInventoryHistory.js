const mongoose = require('mongoose');

const productInventoryHistorySchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    index: true
  },
  productName: {
    type: String,
    default: ''
  },
  previousQuantity: {
    type: Number,
    default: null
  },
  updatedQuantity: {
    type: Number,
    required: true
  },
  quantityDifference: {
    type: Number,
    required: true
  },
  reason: {
    type: String,
    required: true,
    trim: true
  },
  actionType: {
    type: String,
    enum: [
      'INITIAL_STOCK',
      'RESTOCK',
      'ADJUSTMENT',
      'DEDUCTION',
      'ORDER_PURCHASE',
      'ORDER_CANCEL_RESTORE',
      'LEGACY_SETUP',
      'EDIT'
    ],
    default: 'ADJUSTMENT'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  updatedByRole: {
    type: String,
    default: 'admin'
  },
  referenceId: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

module.exports = mongoose.model('ProductInventoryHistory', productInventoryHistorySchema);
