const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Please add a product name'],
    trim: true
  },
  brand: {
    type: String,
    required: [true, 'Please add a brand name'],
    trim: true
  },
  category: {
    type: String,
    required: [true, 'Please select a product category'],
    enum: ['Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Treatment', 'Mask', 'Other']
  },
  purchaseDate: {
    type: Date,
    default: Date.now
  },
  expiryDate: {
    type: Date
  },
  pao: {
    type: Number, // Period After Opening in months, e.g. 12
    default: 12
  },
  openedDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['Active', 'Finished', 'Expired', 'Cancelled'],
    default: 'Active'
  },
  notes: {
    type: String,
    default: ''
  },
  price: {
    type: Number,
    default: 0.00
  },
  mrp: {
    type: Number,
    default: 0.00
  },
  discountPercent: {
    type: Number,
    default: 0,
    min: 0,
    max: 95
  },
  stock: {
    type: Number,
    min: 0
  },
  stockQuantity: {
    type: Number,
    min: 0
  },
  lowStockThreshold: {
    type: Number,
    default: 5,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  stockUpdatedAt: {
    type: Date,
    default: null
  },
  description: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Product', productSchema);
