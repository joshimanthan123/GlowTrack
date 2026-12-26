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
  retryFailedEmail
} = require('../controllers/adminController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Group under /admin inside server.js mounting
router.use(protect, isAdmin);

router.get('/doctors', getDoctors);
router.put('/doctors/:id/status', updateDoctorStatus);
router.get('/users', getPatients);
router.put('/users/:id', updatePatientStatus);
router.delete('/users/:id', deleteUser);
router.put('/users/:id/edit', editUserProfile);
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

module.exports = router;
