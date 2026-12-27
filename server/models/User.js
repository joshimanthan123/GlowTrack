const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name']
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    trim: true,
    lowercase: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: function() { return this.provider === 'local'; },
    minlength: 6
  },
  mobileNumber: {
    type: String,
    default: ''
  },
  role: {
    type: String,
    enum: ['patient', 'doctor', 'admin', 'receptionist', 'pharmacist'],
    default: 'patient'
  },
  provider: {
    type: String,
    enum: ['local', 'google'],
    default: 'local'
  },
  profileImage: {
    type: String,
    default: ''
  },
  profileImagePublicId: {
    type: String,
    default: ''
  },
  isApproved: {
    type: Boolean,
    default: function() { return this.role !== 'doctor'; }
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  mustChangePassword: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['active', 'suspended', 'pending'],
    default: function() { return this.role === 'doctor' ? 'pending' : 'active'; }
  },
  age: {
    type: Number
  },
  gender: {
    type: String
  },
  skinType: {
    type: String,
    enum: ['Oily', 'Dry', 'Combination', 'Normal', 'Sensitive'],
    default: 'Normal'
  },
  skinGoals: {
    type: [String],
    default: []
  },
  skinConcerns: {
    type: [String],
    default: [] // e.g. Acne, Pigmentation, Wrinkles, Dark Spots
  },
  allergies: {
    type: [String],
    default: [] // Allergies to ingredients e.g. Retinol, Fragrance
  },
  googleId: {
    type: String,
    default: ''
  },
  walletBalance: {
    type: Number,
    default: 100.00
  },
  wishlist: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  // Single-clinic Doctor availability & fee configuration
  consultationFee: {
    type: Number,
    default: 50,
    min: 0
  },
  availableDays: {
    type: [String],
    default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  },
  availableSlots: {
    type: [String],
    default: ['09:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM']
  },
  isAcceptingBookings: {
    type: Boolean,
    default: true
  },
  emailPreferences: {
    enabled: { type: Boolean, default: true },
    appointments: { type: Boolean, default: true },
    orders: { type: Boolean, default: true },
    prescriptions: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
