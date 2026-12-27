const express = require('express');
const router = express.Router();
const {
  createPrescription,
  updatePrescription,
  cancelPrescription,
  reviewSubstitution,
  getPrescriptions
} = require('../controllers/prescriptionController');
const { protect, isDoctor } = require('../middleware/authMiddleware');

router.post('/', protect, isDoctor, createPrescription);
router.put('/:id', protect, isDoctor, updatePrescription);
router.patch('/:id/cancel', protect, isDoctor, cancelPrescription);
router.patch('/:id/substitution-review', protect, isDoctor, reviewSubstitution);
router.get('/', protect, getPrescriptions);

module.exports = router;
