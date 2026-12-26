const Prescription = require('../models/Prescription');
const Product = require('../models/Product');
const User = require('../models/User');
const { sendEmail } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');

// Helper to guess category from product name
const guessCategory = (name) => {
  const lowercase = name.toLowerCase();
  if (lowercase.includes('cleanse') || lowercase.includes('wash') || lowercase.includes('soap')) return 'Cleanser';
  if (lowercase.includes('tone') || lowercase.includes('astringent')) return 'Toner';
  if (lowercase.includes('moistur') || lowercase.includes('cream') || lowercase.includes('lotion')) return 'Moisturizer';
  if (lowercase.includes('spf') || lowercase.includes('sun') || lowercase.includes('block')) return 'Sunscreen';
  if (lowercase.includes('retin') || lowercase.includes('acid') || lowercase.includes('serum')) return 'Serum';
  if (lowercase.includes('mask') || lowercase.includes('sheet')) return 'Mask';
  return 'Treatment';
};

// @desc    Issue a diagnosis and prescription
// @route   POST /prescription
// @access  Private (Doctor only)
const createPrescription = async (req, res) => {
  try {
    const { patientId, diagnosis, treatment, notes, medicines, generalAdvice, morningRoutine, eveningRoutine } = req.body;

    if (!patientId || !diagnosis) {
      return res.status(400).json({ message: 'Patient ID and diagnosis are required' });
    }

    // Verify patient exists
    const patient = await User.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Create prescription
    const prescription = await Prescription.create({
      patientId,
      doctorId: req.user.id,
      diagnosis,
      treatment,
      notes,
      medicines: medicines || '',
      generalAdvice: generalAdvice || '',
      morningRoutine: morningRoutine || [],
      eveningRoutine: eveningRoutine || []
    });

    // Auto-create active recommended products on the patient's shelf
    const routinesToProcess = [
      { items: morningRoutine || [], notes: 'Dr. Recommended (Morning)' },
      { items: eveningRoutine || [], notes: 'Dr. Recommended (Evening)' }
    ];

    for (const routine of routinesToProcess) {
      for (const item of routine.items) {
        if (!item.trim()) continue;
        
        // Check if patient already has an active product with this name
        const exists = await Product.findOne({
          userId: patientId,
          name: item.trim(),
          status: 'Active'
        });

        if (!exists) {
          await Product.create({
            userId: patientId,
            name: item.trim(),
            brand: 'Doctor Prescribed',
            category: guessCategory(item),
            purchaseDate: new Date(),
            pao: 6,
            notes: routine.notes,
            status: 'Active'
          });
        }
      }
    }

    if (patient.email) {
      const doctor = await User.findById(req.user.id).select('name').lean();
      const tpl = emailTemplates.prescriptionAvailable({
        patientName: patient.name,
        doctorName: doctor?.name || 'Your Dermatologist',
        diagnosis,
        generalAdvice: generalAdvice || ''
      });
      sendEmail({
        to: patient.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `prescription_${prescription._id}`,
        metadata: { prescriptionId: prescription._id.toString(), patientId: patient._id.toString() }
      }).catch((err) => console.error('Prescription email error:', err.message));
    }

    res.status(201).json(prescription);
  } catch (error) {
    console.error('Create Prescription Error:', error.message);
    res.status(500).json({ message: 'Server error saving prescription' });
  }
};

// @desc    Retrieve user's prescriptions
// @route   GET /prescription
// @access  Private
const getPrescriptions = async (req, res) => {
  try {
    if (req.user.role === 'receptionist') {
      return res.status(403).json({ message: 'Access denied: Receptionists cannot access patient prescriptions' });
    }
    let list;

    if (req.user.role === 'patient') {
      list = await Prescription.find({ patientId: req.user.id })
        .populate('doctorId', 'name email')
        .sort({ createdAt: -1 });
    } else if (req.user.role === 'doctor') {
      list = await Prescription.find({ doctorId: req.user.id })
        .populate('patientId', 'name email age gender')
        .sort({ createdAt: -1 });
    } else if (req.user.role === 'admin') {
      list = await Prescription.find()
        .populate('patientId', 'name email')
        .populate('doctorId', 'name email')
        .sort({ createdAt: -1 });
    }

    res.json(list);
  } catch (error) {
    console.error('Get Prescriptions Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving prescriptions' });
  }
};

module.exports = {
  createPrescription,
  getPrescriptions
};
