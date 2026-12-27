const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Medicine name is required'],
    trim: true
  },
  genericName: {
    type: String,
    default: '',
    trim: true
  },
  brand: {
    type: String,
    default: '',
    trim: true
  },
  category: {
    type: String,
    enum: [
      'Topical Retinoid',
      'Cleanser',
      'Antibiotic',
      'Antifungal',
      'Sunscreen',
      'Moisturizer',
      'Serum',
      'Steroid Cream',
      'Oral Medication',
      'Other'
    ],
    default: 'Other'
  },
  dosageForm: {
    type: String,
    enum: ['Cream', 'Gel', 'Ointment', 'Tablet', 'Capsule', 'Lotion', 'Serum', 'Solution', 'Wash', 'Other'],
    default: 'Cream'
  },
  strength: {
    type: String,
    default: '',
    trim: true
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0
  },
  taxRate: {
    type: Number,
    default: 5,
    min: 0,
    max: 28
  },
  requiresPrescription: {
    type: Boolean,
    default: true
  },
  lowStockThreshold: {
    type: Number,
    default: 10,
    min: 0
  },
  manufacturer: {
    type: String,
    default: '',
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  isArchived: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Medicine', medicineSchema);
