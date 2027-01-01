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
  },
  systemConfig: {
    maintenanceMode: { type: Boolean, default: false },
    allowPatientRegistration: { type: Boolean, default: true },
    allowDoctorRegistration: { type: Boolean, default: true },
    sessionTimeoutDays: { type: Number, default: 30, min: 1, max: 90 },
    auditLoggingEnabled: { type: Boolean, default: true }
  },
  rolePermissions: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({
      patient: ['book_appointments', 'view_own_records', 'routine_tracking', 'skin_journal', 'pharmacy_bills'],
      doctor: ['manage_consultations', 'create_prescriptions', 'view_patient_records', 'manage_availability', 'manage_reminders'],
      receptionist: ['register_patients', 'manage_appointments', 'manage_queue', 'clinic_payments', 'view_doctor_schedules', 'pharmacy_overview'],
      pharmacist: ['dispense_prescriptions', 'manage_medicines', 'manage_batches', 'pharmacy_billing', 'pharmacy_reports'],
      developer: ['all_system_access', 'user_management', 'role_management', 'system_settings', 'audit_logs', 'clinic_oversight']
    })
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
