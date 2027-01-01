const express = require('express');
const router = express.Router();
const {
  getPreferences,
  updatePreferences,
  requestPatientTiming,
  getSchedules,
  submitPatientTimings,
  reviewSchedule,
  getMyReminders,
  recordReminderAction,
  getDoctorMonitoring,
  updateScheduleByPatient,
  getPatientPreferredSchedule,
  triggerProcessDue
} = require('../controllers/medicineReminderController');
const { protect, isDoctor } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);

router.get('/schedules', getSchedules);
router.post('/prescriptions/:prescriptionId/request-timing', isDoctor, requestPatientTiming);
router.post('/prescriptions/:prescriptionId/submit-timings', authorize('patient'), submitPatientTimings);
router.patch('/schedules/:scheduleId/review', isDoctor, reviewSchedule);
router.patch('/schedules/:scheduleId/patient-update', authorize('patient'), updateScheduleByPatient);
router.get('/patient/:patientId/preferred-schedule', isDoctor, getPatientPreferredSchedule);

router.get('/my', authorize('patient'), getMyReminders);
router.post('/:reminderId/action', authorize('patient'), recordReminderAction);

router.get('/doctor/monitoring', isDoctor, getDoctorMonitoring);
router.post('/process-due', authorize('doctor', 'receptionist', 'developer'), triggerProcessDue);

module.exports = router;
