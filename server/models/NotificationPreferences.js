const mongoose = require('mongoose');

const VALID_ALARM_TONES = [
  'gentle_piano',
  'soft_bell',
  'nature_sound',
  'morning_birds',
  'digital_alarm'
];

const notificationPreferencesSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  inAppEnabled: {
    type: Boolean,
    default: true
  },
  browserPushEnabled: {
    type: Boolean,
    default: true
  },
  emailEnabled: {
    type: Boolean,
    default: false
  },
  missedDoseAlertEnabled: {
    type: Boolean,
    default: true
  },
  missedGraceMinutes: {
    type: Number,
    default: 30,
    min: 5,
    max: 180
  },
  snoozeDefaultMinutes: {
    type: Number,
    default: 15,
    min: 5,
    max: 120
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  quietHoursEnabled: {
    type: Boolean,
    default: false
  },
  quietHoursStart: {
    type: String,
    default: '22:00'
  },
  quietHoursEnd: {
    type: String,
    default: '07:00'
  },
  soundEnabled: {
    type: Boolean,
    default: true
  },
  soundVolume: {
    type: Number,
    default: 0.7,
    min: 0,
    max: 1
  },
  defaultSound: {
    type: String,
    enum: VALID_ALARM_TONES,
    default: 'soft_bell'
  },
  periodSounds: {
    morning: { type: String, enum: VALID_ALARM_TONES, default: 'morning_birds' },
    afternoon: { type: String, enum: VALID_ALARM_TONES, default: 'soft_bell' },
    evening: { type: String, enum: VALID_ALARM_TONES, default: 'gentle_piano' },
    night: { type: String, enum: VALID_ALARM_TONES, default: 'nature_sound' }
  }
}, {
  timestamps: true
});

notificationPreferencesSchema.statics.VALID_ALARM_TONES = VALID_ALARM_TONES;

module.exports = mongoose.model('NotificationPreferences', notificationPreferencesSchema);
