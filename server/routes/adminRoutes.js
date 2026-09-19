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
  getAllAppointments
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
router.post('/broadcast', broadcastNotice);
router.get('/stats', getAdminStats);

module.exports = router;
