const express = require('express');
const router = express.Router();
const {
  logSkin,
  updateSkinLog,
  getSkinLogs,
  getSkinLogById,
  deleteSkinLogPhoto,
  uploadPhoto,
  deleteSkinLog,
  getPatientSkinLogsForDoctor,
  addDoctorObservation
} = require('../controllers/skinController');
const { protect, isDoctor } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

const uploadJournalImages = upload.fields([
  { name: 'images', maxCount: 5 },
  { name: 'image', maxCount: 1 }
]);

// Patient Skin Journal routes
router.post('/skinlog', protect, uploadJournalImages, logSkin);
router.get('/skinlog', protect, getSkinLogs);
router.get('/skinlog/patient/:patientId', protect, isDoctor, getPatientSkinLogsForDoctor);
router.post('/skinlog/:id/observation', protect, isDoctor, addDoctorObservation);
router.get('/skinlog/:id', protect, getSkinLogById);
router.put('/skinlog/:id', protect, uploadJournalImages, updateSkinLog);
router.delete('/skinlog/:id/photos/:photoId', protect, deleteSkinLogPhoto);
router.delete('/skinlog/:id', protect, deleteSkinLog);
router.post('/photo', protect, upload.single('image'), uploadPhoto);

module.exports = router;
