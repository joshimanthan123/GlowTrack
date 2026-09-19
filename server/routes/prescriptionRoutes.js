const express = require('express');
const router = express.Router();
const { createPrescription, getPrescriptions } = require('../controllers/prescriptionController');
const { protect, isDoctor } = require('../middleware/authMiddleware');

router.post('/', protect, isDoctor, createPrescription);
router.get('/', protect, getPrescriptions);

module.exports = router;
