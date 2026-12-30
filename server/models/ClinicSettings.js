const mongoose = require('mongoose');

const clinicSettingsSchema = new mongoose.Schema({
  singletonKey: {
    type: String,
    default: 'default',
    unique: true
  },
  clinicName: {
    type: String,
    default: 'GlowTrack Clinical Skincare',
    trim: true
  },
  tagline: {
    type: String,
    default: 'Single-Clinic AI-Powered Dermatology & Skincare',
    trim: true
  },
  address: {
    type: String,
    default: 'GlowTrack Wellness Center, Suite 402, Mumbai, MH 400001',
    trim: true
  },
  phone: {
    type: String,
    default: '+91 22 4000 1234',
    trim: true
  },
  email: {
    type: String,
    default: 'support@glowtrack.clinic',
    trim: true
  },
  gstin: {
    type: String,
    default: '27AABCG1234F1Z5',
    trim: true
  },
  workingHours: {
    type: String,
    default: 'Mon - Sat, 09:00 AM - 06:00 PM',
    trim: true
  },
  paymentDeadlineHours: {
    type: Number,
    default: 24,
    min: 1,
    max: 168
  },
  cancellationWindowHours: {
    type: Number,
    default: 12,
    min: 0,
    max: 72
  },
  cancellationPolicyText: {
    type: String,
    default: 'Appointments may be cancelled free of charge up to 12 hours before the scheduled slot. Paid online consultations are marked for refund upon cancellation.',
    trim: true
  },
  emailNotificationsEnabled: {
    type: Boolean,
    default: true
  },
  whatsappNotificationsEnabled: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

clinicSettingsSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ singletonKey: 'default' });
  if (!doc) {
    doc = await this.create({ singletonKey: 'default' });
  }
  return doc;
};

module.exports = mongoose.model('ClinicSettings', clinicSettingsSchema);
