const Notification = require('../models/Notification');

// @desc    Get user notifications and global announcements
// @route   GET /notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const list = await Notification.find({
      $or: [
        { userId: req.user.id },
        { userId: null } // Global broadcasts
      ]
    }).sort({ createdAt: -1 });
    
    res.json(list);
  } catch (error) {
    console.error('Get Notifications Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving notifications' });
  }
};

// @desc    Mark a notification as read
// @route   PUT /notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const notif = await Notification.findById(req.params.id);
    if (!notif) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    // Security: users can only mark their own notifications as read
    if (notif.userId !== null && notif.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    notif.read = true;
    await notif.save();

    res.json({ message: 'Notification marked as read', id: notif._id });
  } catch (error) {
    console.error('Mark Notification Read Error:', error.message);
    res.status(500).json({ message: 'Server error updating notification status' });
  }
};

module.exports = {
  getNotifications,
  markAsRead
};
