const mongoose = require('mongoose');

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
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('NotificationPreferences', notificationPreferencesSchema);
