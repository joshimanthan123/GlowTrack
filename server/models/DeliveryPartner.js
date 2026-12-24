const mongoose = require('mongoose');

const deliveryPartnerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Partner name is required'],
    trim: true
  },
  contactNumber: {
    type: String,
    required: [true, 'Contact number is required'],
    trim: true
  },
  vehicleNumber: {
    type: String,
    default: '',
    trim: true
  },
  hubLocation: {
    type: String,
    default: 'Central Skincare Hub',
    trim: true
  },
  status: {
    type: String,
    enum: ['Available', 'On Delivery', 'Inactive'],
    default: 'Available'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);
