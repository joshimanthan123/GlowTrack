const express = require('express');
const router = express.Router();
const {
  getMedicines,
  createMedicine,
  updateMedicine,
  toggleArchiveMedicine,
  getBatches,
  addBatch,
  adjustBatchStock,
  getStockMovements,
  getIncomingPrescriptions,
  getPrescriptionDetails,
  dispensePrescription,
  markMedicineUnavailable,
  requestSubstitution,
  updatePharmacyStatus,
  markCollected,
  getBills,
  payBill,
  refundBill,
  getReports
} = require('../controllers/pharmacyController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

// Medicine catalogue (doctors can read to prescribe; pharmacist & admin can manage)
router.get('/medicines', authorize('doctor', 'pharmacist', 'admin'), getMedicines);
router.post('/medicines', authorize('pharmacist', 'admin'), createMedicine);
router.put('/medicines/:id', authorize('pharmacist', 'admin'), updateMedicine);
router.patch('/medicines/:id/archive', authorize('pharmacist', 'admin'), toggleArchiveMedicine);

// Batches & stock movement history
router.get('/batches', authorize('pharmacist', 'admin'), getBatches);
router.post('/batches', authorize('pharmacist', 'admin'), addBatch);
router.post('/batches/:id/adjust', authorize('pharmacist', 'admin'), adjustBatchStock);
router.get('/stock-movements', authorize('pharmacist', 'admin'), getStockMovements);

// Prescription queue & dispensing
router.get('/prescriptions', authorize('pharmacist', 'admin'), getIncomingPrescriptions);
router.get('/prescriptions/:id', authorize('pharmacist', 'doctor', 'patient', 'admin'), getPrescriptionDetails);
router.post('/prescriptions/:id/dispense', authorize('pharmacist'), dispensePrescription);
router.post('/prescriptions/:id/unavailable', authorize('pharmacist'), markMedicineUnavailable);
router.post('/prescriptions/:id/request-substitution', authorize('pharmacist'), requestSubstitution);
router.patch('/prescriptions/:id/status', authorize('pharmacist'), updatePharmacyStatus);
router.patch('/prescriptions/:id/mark-collected', authorize('pharmacist'), markCollected);

// Billing & reports
router.get('/bills', authorize('pharmacist', 'admin', 'patient'), getBills);
router.post('/bills/:id/pay', authorize('pharmacist'), payBill);
router.post('/bills/:id/refund', authorize('pharmacist'), refundBill);
router.get('/reports', authorize('pharmacist', 'admin'), getReports);

module.exports = router;
