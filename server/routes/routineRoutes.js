const express = require('express');
const router = express.Router();
const { logRoutine, getRoutineLogs } = require('../controllers/routineController');
const { protect } = require('../middleware/authMiddleware');

router.post('/', protect, logRoutine);
router.get('/', protect, getRoutineLogs);

module.exports = router;
