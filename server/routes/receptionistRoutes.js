const express = require('express');
const router = express.Router();
const {
  getDoctors,
  getPatients,
  updatePatientStatus,
  broadcastNotice,
  getAdminStats,
  deleteUser,
  editUserProfile,
  getAllAppointments,
  getClinicSettings,
  getAdminInventory,
  getInventoryHistory
} = require('../controllers/adminController');
const { protect, isReceptionist } = require('../middleware/authMiddleware');
const { avatarUpload } = require('../middleware/uploadMiddleware');
const { adminUpdateUserPhoto, adminDeleteUserPhoto } = require('../controllers/authController');

// Receptionist operational routes (also accessible to Developer for clinic oversight)
router.use(protect, isReceptionist);

router.get('/doctors', getDoctors);
router.get('/users', getPatients);
router.put('/users/:id', updatePatientStatus);
router.delete('/users/:id', deleteUser);
router.put('/users/:id/edit', editUserProfile);
router.put('/users/:id/photo', avatarUpload.single('photo'), adminUpdateUserPhoto);
router.delete('/users/:id/photo', adminDeleteUserPhoto);
router.get('/appointments', getAllAppointments);
router.get('/clinic-settings', getClinicSettings);
router.post('/broadcast', broadcastNotice);
router.get('/stats', getAdminStats);

// Product Inventory & History
router.get('/inventory', getAdminInventory);
router.get('/inventory/history', getInventoryHistory);

module.exports = router;
