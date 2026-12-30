const SkinLog = require('../models/SkinLog');
const RoutineLog = require('../models/RoutineLog');
const Product = require('../models/Product');

// @desc    Get user skincare analytics
// @route   GET /analytics
// @access  Private
const getUserAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Fetch skin logs (sorted chronologically for line charts)
    const skinLogs = await SkinLog.find({ userId })
      .sort({ date: 1 })
      .limit(30);

    // Format skin progress data
    const skinProgress = skinLogs.map(log => ({
      date: log.date,
      acne: log.acne,
      oiliness: log.oiliness,
      dryness: log.dryness,
      pigmentation: log.pigmentation,
      redness: log.redness
    }));

    // 2. Fetch routine logs for completion analytics
    const routineLogs = await RoutineLog.find({ userId })
      .sort({ date: 1 })
      .limit(30);

    // Calculate routine consistency rates
    let morningCompletedCount = 0;
    let eveningCompletedCount = 0;
    const totalLogsCount = routineLogs.length;

    routineLogs.forEach(log => {
      if (log.morning && log.morning.completed) morningCompletedCount++;
      if (log.evening && log.evening.completed) eveningCompletedCount++;
    });

    const routineCompletion = {
      totalDaysTracked: totalLogsCount,
      morningCompleted: morningCompletedCount,
      eveningCompleted: eveningCompletedCount,
      morningCompletionRate: totalLogsCount > 0 ? Math.round((morningCompletedCount / totalLogsCount) * 100) : 0,
      eveningCompletionRate: totalLogsCount > 0 ? Math.round((eveningCompletedCount / totalLogsCount) * 100) : 0,
      history: routineLogs.map(log => ({
        date: log.date,
        morning: log.morning ? log.morning.completed : false,
        evening: log.evening ? log.evening.completed : false
      }))
    };

    // Calculate Consistency Score (percentage of total checklists completed over last 7 tracked entries)
    const last7Logs = routineLogs.slice(-7);
    let completedChecklists = 0;
    last7Logs.forEach(log => {
      if (log.morning && log.morning.completed) completedChecklists++;
      if (log.evening && log.evening.completed) completedChecklists++;
    });
    const maxPossibleChecklists = last7Logs.length * 2;
    const consistencyScore = maxPossibleChecklists > 0 
      ? Math.round((completedChecklists / maxPossibleChecklists) * 100) 
      : 0;

    // 3. Product statistics
    const products = await Product.find({ userId });
    
    // Group by category
    const categoriesCount = {};
    let activeProductsCount = 0;
    let finishedProductsCount = 0;
    let expiringProductsCount = 0;
    const now = new Date();

    products.forEach(prod => {
      // Category count
      categoriesCount[prod.category] = (categoriesCount[prod.category] || 0) + 1;
      
      // Status count
      if (prod.status === 'Active') {
        activeProductsCount++;
        // Expiration check: expiring within 30 days
        if (prod.expiryDate) {
          const expiryTime = new Date(prod.expiryDate).getTime();
          const daysLeft = (expiryTime - now.getTime()) / (1000 * 3600 * 24);
          if (daysLeft > 0 && daysLeft <= 30) {
            expiringProductsCount++;
          }
        }
      } else if (prod.status === 'Finished') {
        finishedProductsCount++;
      }
    });

    const productStats = {
      total: products.length,
      active: activeProductsCount,
      finished: finishedProductsCount,
      expiringSoon: expiringProductsCount,
      categoriesBreakdown: categoriesCount
    };

    res.json({
      consistencyScore,
      skinProgress,
      routineCompletion,
      productStats
    });
  } catch (error) {
    console.error('Get Analytics Error:', error.message);
    res.status(500).json({ message: 'Server error compiling analytics data' });
  }
};

module.exports = {
  getUserAnalytics
};
