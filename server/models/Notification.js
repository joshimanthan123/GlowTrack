const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // Null indicates a global announcement broadcast to all users
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: [
      'Notice',
      'Tips',
      'Offers',
      'Announcement',
      'Expiry',
      'Order',
      'Delivery',
      'Refund',
      'Appointment',
      'Payment',
      'MedicineReminder',
      'TimingRequest',
      'MissedDose'
    ],
    default: 'Notice'
  },
  orderId: {
    type: String,
    default: ''
  },
  link: {
    type: String,
    default: ''
  },
  read: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Notification', notificationSchema);
