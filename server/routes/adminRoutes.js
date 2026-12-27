const express = require('express');
const router = express.Router();
const { 
  getDoctors, 
  updateDoctorStatus, 
  getPatients, 
  updatePatientStatus, 
  broadcastNotice, 
  getAdminStats,
  deleteUser,
  editUserProfile,
  getAllAppointments,
  getClinicSettings,
  updateClinicSettings,
  getEmailStatus,
  getAdminEmailLogs,
  sendTestEmail,
  retryFailedEmail,
  getReceptionists,
  createReceptionist,
  updateReceptionist,
  updateReceptionistStatus,
  resetReceptionistPassword,
  getPharmacists,
  createPharmacist,
  updatePharmacist,
  updatePharmacistStatus,
  resetPharmacistPassword,
  getAdminInventory,
  getInventoryHistory
} = require('../controllers/adminController');
const { protect, isAdmin } = require('../middleware/authMiddleware');
const { avatarUpload } = require('../middleware/uploadMiddleware');
const { adminUpdateUserPhoto, adminDeleteUserPhoto } = require('../controllers/authController');

// Group under /admin inside server.js mounting
router.use(protect, isAdmin);

router.get('/doctors', getDoctors);
router.put('/doctors/:id/status', updateDoctorStatus);
router.get('/users', getPatients);
router.put('/users/:id', updatePatientStatus);
router.delete('/users/:id', deleteUser);
router.put('/users/:id/edit', editUserProfile);
router.put('/users/:id/photo', avatarUpload.single('photo'), adminUpdateUserPhoto);
router.delete('/users/:id/photo', adminDeleteUserPhoto);
router.get('/appointments', getAllAppointments);
router.get('/clinic-settings', getClinicSettings);
router.put('/clinic-settings', updateClinicSettings);
router.post('/broadcast', broadcastNotice);
router.get('/stats', getAdminStats);

// Email diagnostics & testing (Admin only)
router.get('/email/status', getEmailStatus);
router.get('/email/logs', getAdminEmailLogs);
router.post('/email/test', sendTestEmail);
router.post('/email/retry/:logId', retryFailedEmail);

// Receptionist Management (Admin only)
router.get('/receptionists', getReceptionists);
router.post('/receptionists', createReceptionist);
router.put('/receptionists/:id', updateReceptionist);
router.put('/receptionists/:id/status', updateReceptionistStatus);
router.put('/receptionists/:id/reset-password', resetReceptionistPassword);

// Pharmacist Management (Admin only)
router.get('/pharmacists', getPharmacists);
router.post('/pharmacists', createPharmacist);
router.put('/pharmacists/:id', updatePharmacist);
router.put('/pharmacists/:id/status', updatePharmacistStatus);
router.put('/pharmacists/:id/reset-password', resetPharmacistPassword);

// Product Inventory & History (Admin only)
router.get('/inventory', getAdminInventory);
router.get('/inventory/history', getInventoryHistory);

module.exports = router;
