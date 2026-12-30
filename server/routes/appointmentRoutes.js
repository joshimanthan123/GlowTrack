const express = require('express');
const router = express.Router();
const {
  getDoctorAvailability,
  updateDoctorAvailability,
  getBookedSlots,
  bookAppointment,
  getAppointments,
  reviewAppointment,
  updateAppointment,
  createAppointmentPaymentOrder,
  authorizeAppointmentSandbox,
  verifyAppointmentPayment,
  recordAppointmentPaymentFailure,
  handlePaymentWebhook,
  getAppointmentReceipt,
  cancelAppointment,
  selectPayAtClinic,
  collectClinicPayment,
  getAdminAppointmentsAndPayments,
  processAppointmentRefund
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// Webhook uses HMAC signature verification instead of JWT
router.post('/payment/webhook', handlePaymentWebhook);

// Receptionist overview & reception payment collection
router.get('/receptionist/overview', protect, authorize('receptionist', 'developer'), getAdminAppointmentsAndPayments);
router.get('/admin/overview', protect, authorize('receptionist', 'developer'), getAdminAppointmentsAndPayments);

router.get('/availability', protect, getDoctorAvailability);
router.put('/availability', protect, updateDoctorAvailability);
router.get('/slots', protect, getBookedSlots);
router.post('/', protect, bookAppointment);
router.get('/', protect, getAppointments);
router.put('/:id/review', protect, reviewAppointment);
router.put('/:id', protect, updateAppointment);
router.patch('/:id/cancel', protect, cancelAppointment);

router.post('/:id/payment/create-order', protect, createAppointmentPaymentOrder);
router.post('/:id/payment/authorize-sandbox', protect, authorizeAppointmentSandbox);
router.post('/:id/payment/verify', protect, verifyAppointmentPayment);
router.post('/:id/payment/fail', protect, recordAppointmentPaymentFailure);
router.post('/:id/payment/pay-at-clinic', protect, selectPayAtClinic);
router.post('/:id/payment/collect-clinic', protect, authorize('receptionist', 'developer'), collectClinicPayment);
router.post('/:id/payment/refund', protect, authorize('receptionist', 'developer'), processAppointmentRefund);
router.get('/:id/receipt', protect, getAppointmentReceipt);

module.exports = router;
