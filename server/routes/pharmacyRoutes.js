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

// Medicine catalogue (doctors can read to prescribe; pharmacist, receptionist & developer can manage)
router.get('/medicines', authorize('doctor', 'pharmacist', 'receptionist', 'developer'), getMedicines);
router.post('/medicines', authorize('pharmacist', 'receptionist', 'developer'), createMedicine);
router.put('/medicines/:id', authorize('pharmacist', 'receptionist', 'developer'), updateMedicine);
router.patch('/medicines/:id/archive', authorize('pharmacist', 'receptionist', 'developer'), toggleArchiveMedicine);

// Batches & stock movement history
router.get('/batches', authorize('pharmacist', 'receptionist', 'developer'), getBatches);
router.post('/batches', authorize('pharmacist', 'receptionist', 'developer'), addBatch);
router.post('/batches/:id/adjust', authorize('pharmacist', 'receptionist', 'developer'), adjustBatchStock);
router.get('/stock-movements', authorize('pharmacist', 'receptionist', 'developer'), getStockMovements);

// Prescription queue & dispensing
router.get('/prescriptions', authorize('pharmacist', 'receptionist', 'developer'), getIncomingPrescriptions);
router.get('/prescriptions/:id', authorize('pharmacist', 'doctor', 'patient', 'receptionist', 'developer'), getPrescriptionDetails);
router.post('/prescriptions/:id/dispense', authorize('pharmacist'), dispensePrescription);
router.post('/prescriptions/:id/unavailable', authorize('pharmacist'), markMedicineUnavailable);
router.post('/prescriptions/:id/request-substitution', authorize('pharmacist'), requestSubstitution);
router.patch('/prescriptions/:id/status', authorize('pharmacist'), updatePharmacyStatus);
router.patch('/prescriptions/:id/mark-collected', authorize('pharmacist'), markCollected);

// Billing & reports
router.get('/bills', authorize('pharmacist', 'receptionist', 'developer', 'patient'), getBills);
router.post('/bills/:id/pay', authorize('pharmacist'), payBill);
router.post('/bills/:id/refund', authorize('pharmacist'), refundBill);
router.get('/reports', authorize('pharmacist', 'receptionist', 'developer'), getReports);

module.exports = router;
