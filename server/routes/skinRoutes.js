const express = require('express');
const router = express.Router();
const { logSkin, getSkinLogs, uploadPhoto, deleteSkinLog } = require('../controllers/skinController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

// Mount on root context since the server maps them directly
router.post('/skinlog', protect, upload.single('image'), logSkin);
router.get('/skinlog', protect, getSkinLogs);
router.delete('/skinlog/:id', protect, deleteSkinLog);
router.post('/photo', protect, upload.single('image'), uploadPhoto);

module.exports = router;
