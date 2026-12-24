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
    enum: ['patient', 'doctor', 'admin'],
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
  isApproved: {
    type: Boolean,
    default: function() { return this.role !== 'doctor'; }
  },
  isVerified: {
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
  }]
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
