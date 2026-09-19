const RoutineLog = require('../models/RoutineLog');

// @desc    Log or update a skincare routine checklist
// @route   POST /routine
// @access  Private
const logRoutine = async (req, res) => {
  try {
    const { date, morning, evening } = req.body;

    if (!date) {
      return res.status(400).json({ message: 'Date is required (YYYY-MM-DD)' });
    }

    // Attempt to find existing log for this date and user
    let log = await RoutineLog.findOne({ userId: req.user.id, date });

    if (log) {
      // Update existing log
      if (morning !== undefined) {
        log.morning = {
          completed: morning.completed !== undefined ? morning.completed : log.morning.completed,
          products: morning.products !== undefined ? morning.products : log.morning.products
        };
      }
      if (evening !== undefined) {
        log.evening = {
          completed: evening.completed !== undefined ? evening.completed : log.evening.completed,
          products: evening.products !== undefined ? evening.products : log.evening.products
        };
      }
      const updatedLog = await log.save();
      return res.json(updatedLog);
    } else {
      // Create new log
      const newLog = await RoutineLog.create({
        userId: req.user.id,
        date,
        morning: morning || { completed: false, products: [] },
        evening: evening || { completed: false, products: [] }
      });
      return res.status(201).json(newLog);
    }
  } catch (error) {
    console.error('Log Routine Error:', error.message);
    res.status(500).json({ message: 'Server error saving routine log' });
  }
};

// @desc    Get routine logs (last 30 entries by default)
// @route   GET /routine
// @access  Private
const getRoutineLogs = async (req, res) => {
  try {
    const logs = await RoutineLog.find({ userId: req.user.id })
      .sort({ date: -1 })
      .limit(30);
    res.json(logs);
  } catch (error) {
    console.error('Get Routine Logs Error:', error.message);
    res.status(500).json({ message: 'Server error fetching routine logs' });
  }
};

module.exports = {
  logRoutine,
  getRoutineLogs
};
