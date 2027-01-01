const Prescription = require('../models/Prescription');
const Product = require('../models/Product');
const User = require('../models/User');
const Medicine = require('../models/Medicine');
const PharmacyAuditLog = require('../models/PharmacyAuditLog');
const { sendEmail } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');
const {
  notifyPharmacistsNewPrescription,
  notifyPrescriptionCancelled
} = require('../services/pharmacyNotifier');
const {
  VALID_PERIODS,
  parseDurationDays,
  createSchedulesForPrescription,
  cancelSchedulesForPrescription
} = require('../services/medicineReminderService');

const generatePrescriptionCode = () => {
  const ts = String(Date.now()).slice(-6);
  const rand = Math.floor(10 + Math.random() * 90);
  return `RX-${ts}${rand}`;
};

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

const normalizeStructuredItems = async (rawItems = []) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const out = [];
  for (const row of rawItems) {
    if (!row) continue;
    let medName = String(row.medicineName || '').trim();
    let medId = row.medicineId || null;
    if (medId) {
      const med = await Medicine.findById(medId).select('name').lean().catch(() => null);
      if (med) {
        medName = med.name;
      } else {
        medId = null;
      }
    }
    if (!medName) continue;
    const rawPeriods = Array.isArray(row.administrationPeriods) ? row.administrationPeriods : [];
    const administrationPeriods = [...new Set(
      rawPeriods.map((p) => String(p).trim().toLowerCase()).filter((p) => VALID_PERIODS.includes(p))
    )];
    const durationStr = String(row.duration || '').trim();
    const durationDays = parseDurationDays(durationStr, row.durationDays);

    out.push({
      medicineId: medId,
      medicineName: medName,
      dosage: String(row.dosage || '').trim(),
      frequency: String(row.frequency || '').trim(),
      duration: durationStr || `${durationDays} days`,
      durationDays,
      quantity: Math.max(1, Number(row.quantity) || 1),
      dispensedQuantity: 0,
      instructions: String(row.instructions || '').trim(),
      administrationPeriods
    });
  }
  return out;
};

const formatMedicinesSummary = (items = [], fallbackText = '') => {
  if (!items.length) return fallbackText;
  return items
    .map((m) => {
      const parts = [m.medicineName];
      if (m.dosage) parts.push(m.dosage);
      if (m.frequency) parts.push(m.frequency);
      if (m.duration) parts.push(`for ${m.duration}`);
      parts.push(`(Qty: ${m.quantity})`);
      if (m.instructions) parts.push(`— ${m.instructions}`);
      return parts.join(' ');
    })
    .join('\n');
};

const syncPatientShelf = async (patientId, morningRoutine = [], eveningRoutine = []) => {
  const routinesToProcess = [
    { items: morningRoutine || [], notes: 'Dr. Recommended (Morning)' },
    { items: eveningRoutine || [], notes: 'Dr. Recommended (Evening)' }
  ];
  for (const routine of routinesToProcess) {
    for (const item of routine.items) {
      if (!item.trim()) continue;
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
};

const dispatchFinalizedNotifications = async ({ prescription, patient, doctorName }) => {
  await syncPatientShelf(patient._id, prescription.morningRoutine, prescription.eveningRoutine);

  if (patient.email) {
    const tpl = emailTemplates.prescriptionAvailable({
      patientName: patient.name,
      doctorName: doctorName || 'Your Dermatologist',
      diagnosis: prescription.diagnosis,
      generalAdvice: prescription.generalAdvice || ''
    });
    sendEmail({
      to: patient.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      template: tpl.template,
      eventKey: `prescription_${prescription._id}_v${prescription.version}`,
      metadata: { prescriptionId: prescription._id.toString(), patientId: patient._id.toString() }
    }).catch((err) => console.error('Prescription email error:', err.message));
  }

  await notifyPharmacistsNewPrescription({
    prescription,
    doctorName: doctorName || 'Doctor',
    patientName: patient.name
  });
};

// @desc    Issue a diagnosis and digital prescription (DRAFT or FINALIZED)
// @route   POST /prescription
// @access  Private (Doctor only)
const createPrescription = async (req, res) => {
  try {
    const {
      patientId,
      appointmentId = null,
      diagnosis,
      treatment = '',
      notes = '',
      medicines = '',
      items = [],
      generalAdvice = '',
      morningRoutine = [],
      eveningRoutine = [],
      status = 'FINALIZED'
    } = req.body;

    if (!patientId || !diagnosis) {
      return res.status(400).json({ message: 'Patient ID and diagnosis are required' });
    }

    const patient = await User.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const rxStatus = ['DRAFT', 'FINALIZED'].includes(String(status).toUpperCase())
      ? String(status).toUpperCase()
      : 'FINALIZED';

    const structuredItems = await normalizeStructuredItems(items);
    for (const item of structuredItems) {
      if (item.administrationPeriods.length > 0 && (!item.dosage || !item.frequency)) {
        return res.status(400).json({
          message: `Dosage and frequency are required for ${item.medicineName} when scheduling reminders`
        });
      }
    }
    const medicinesText = formatMedicinesSummary(structuredItems, medicines);
    const prescriptionCode = generatePrescriptionCode();

    const prescription = await Prescription.create({
      prescriptionCode,
      patientId,
      doctorId: req.user.id,
      appointmentId: appointmentId || null,
      diagnosis: String(diagnosis).trim(),
      treatment: String(treatment).trim(),
      notes: String(notes).trim(),
      medicines: medicinesText,
      items: structuredItems,
      generalAdvice: String(generalAdvice).trim(),
      morningRoutine,
      eveningRoutine,
      status: rxStatus,
      pharmacyStatus: rxStatus === 'FINALIZED' ? 'PENDING' : 'NOT_SENT',
      version: 1,
      finalizedAt: rxStatus === 'FINALIZED' ? new Date() : undefined
    });

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: rxStatus === 'FINALIZED' ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_DRAFT_CREATED',
      entityType: 'Prescription',
      entityId: prescription._id.toString(),
      details: { prescriptionCode, patientId, itemCount: structuredItems.length }
    });

    if (rxStatus === 'FINALIZED') {
      const doctor = await User.findById(req.user.id).select('name').lean();
      await dispatchFinalizedNotifications({
        prescription,
        patient,
        doctorName: doctor?.name || 'Your Dermatologist'
      });
      if (req.body.requestTiming !== false) {
        await createSchedulesForPrescription(prescription, { notifyPatient: true, rawItems: items });
      }
    }

    const populated = await Prescription.findById(prescription._id)
      .populate('patientId', 'name email age gender')
      .populate('doctorId', 'name email');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create Prescription Error:', error.message);
    res.status(500).json({ message: 'Server error saving prescription' });
  }
};

// @desc    Amend or finalize an existing prescription (Doctor owner only)
// @route   PUT /prescription/:id
// @access  Private (Doctor only)
const updatePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    if (prescription.doctorId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the prescribing doctor can amend this prescription' });
    }
    if (prescription.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Cancelled prescriptions cannot be amended' });
    }
    if (prescription.pharmacyStatus === 'DISPENSED') {
      return res.status(400).json({ message: 'Fully dispensed prescriptions cannot be modified' });
    }

    // Snapshot current version before amending
    prescription.versions.push({
      version: prescription.version,
      updatedAt: new Date(),
      updatedBy: req.user.id,
      reason: req.body.amendReason || 'Updated by doctor',
      diagnosis: prescription.diagnosis,
      treatment: prescription.treatment,
      medicines: prescription.medicines,
      items: prescription.items
    });

    const { diagnosis, treatment, notes, medicines, items, generalAdvice, morningRoutine, eveningRoutine, status } = req.body;
    if (diagnosis !== undefined) prescription.diagnosis = String(diagnosis).trim();
    if (treatment !== undefined) prescription.treatment = String(treatment).trim();
    if (notes !== undefined) prescription.notes = String(notes).trim();
    if (generalAdvice !== undefined) prescription.generalAdvice = String(generalAdvice).trim();
    if (Array.isArray(morningRoutine)) prescription.morningRoutine = morningRoutine;
    if (Array.isArray(eveningRoutine)) prescription.eveningRoutine = eveningRoutine;

    if (Array.isArray(items)) {
      const structuredItems = await normalizeStructuredItems(items);
      for (const item of structuredItems) {
        if (item.administrationPeriods.length > 0 && (!item.dosage || !item.frequency)) {
          return res.status(400).json({
            message: `Dosage and frequency are required for ${item.medicineName} when scheduling reminders`
          });
        }
      }
      prescription.items = structuredItems;
      prescription.medicines = formatMedicinesSummary(structuredItems, medicines || prescription.medicines);
    } else if (medicines !== undefined) {
      prescription.medicines = medicines;
    }

    const wasDraft = prescription.status === 'DRAFT';
    const nextStatus = status ? String(status).toUpperCase() : prescription.status;
    if (['DRAFT', 'FINALIZED'].includes(nextStatus)) {
      prescription.status = nextStatus;
    }
    if (prescription.status === 'FINALIZED') {
      if (!prescription.finalizedAt) prescription.finalizedAt = new Date();
      if (prescription.pharmacyStatus === 'NOT_SENT') prescription.pharmacyStatus = 'PENDING';
    }

    prescription.version += 1;
    await prescription.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: wasDraft && prescription.status === 'FINALIZED' ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_AMENDED',
      entityType: 'Prescription',
      entityId: prescription._id.toString(),
      details: { version: prescription.version, reason: req.body.amendReason || '' }
    });

    if (prescription.status === 'FINALIZED') {
      const [patient, doctor] = await Promise.all([
        User.findById(prescription.patientId),
        User.findById(req.user.id).select('name').lean()
      ]);
      if (patient) {
        await dispatchFinalizedNotifications({
          prescription,
          patient,
          doctorName: doctor?.name || 'Your Dermatologist'
        });
      }
      if (Array.isArray(items) && req.body.requestTiming !== false) {
        await cancelSchedulesForPrescription(prescription._id);
        await createSchedulesForPrescription(prescription, { notifyPatient: true });
      }
    }

    const populated = await Prescription.findById(prescription._id)
      .populate('patientId', 'name email age gender')
      .populate('doctorId', 'name email');

    res.json(populated);
  } catch (error) {
    console.error('Update Prescription Error:', error.message);
    res.status(500).json({ message: 'Server error updating prescription' });
  }
};

// @desc    Cancel a prescription (Doctor owner only)
// @route   PATCH /prescription/:id/cancel
// @access  Private (Doctor only)
const cancelPrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    if (prescription.doctorId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the prescribing doctor can cancel this prescription' });
    }
    if (prescription.pharmacyStatus === 'DISPENSED') {
      return res.status(400).json({ message: 'Fully dispensed prescriptions cannot be cancelled' });
    }
    if (prescription.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Prescription is already cancelled' });
    }

    const reason = String(req.body?.reason || 'Cancelled by prescribing doctor').trim();
    prescription.status = 'CANCELLED';
    prescription.pharmacyStatus = 'CANCELLED';
    prescription.cancelledAt = new Date();
    prescription.cancellationReason = reason;
    await prescription.save();
    await cancelSchedulesForPrescription(prescription._id);

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'PRESCRIPTION_CANCELLED',
      entityType: 'Prescription',
      entityId: prescription._id.toString(),
      details: { reason }
    });

    const patient = await User.findById(prescription.patientId).select('name email').lean();
    await notifyPrescriptionCancelled({ patient, prescription, reason });

    res.json({ message: 'Prescription cancelled', prescription });
  } catch (error) {
    console.error('Cancel Prescription Error:', error.message);
    res.status(500).json({ message: 'Server error cancelling prescription' });
  }
};

// @desc    Doctor approves or rejects a pharmacist substitution request
// @route   PATCH /prescription/:id/substitution-review
// @access  Private (Doctor only)
const reviewSubstitution = async (req, res) => {
  try {
    const { decision } = req.body;
    if (!['APPROVE', 'REJECT'].includes(String(decision).toUpperCase())) {
      return res.status(400).json({ message: 'Decision must be APPROVE or REJECT' });
    }

    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    if (prescription.doctorId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the prescribing doctor can review substitutions' });
    }
    if (prescription.substitutionRequest?.status !== 'PENDING') {
      return res.status(400).json({ message: 'No pending substitution request on this prescription' });
    }

    const approved = String(decision).toUpperCase() === 'APPROVE';
    prescription.substitutionRequest.status = approved ? 'APPROVED' : 'REJECTED';
    prescription.substitutionRequest.reviewedBy = req.user.id;
    prescription.substitutionRequest.reviewedAt = new Date();

    if (approved && prescription.substitutionRequest.targetItemId) {
      const targetItem = prescription.items.id(prescription.substitutionRequest.targetItemId);
      if (targetItem) {
        targetItem.substitutionApproved = true;
        targetItem.substituteMedicineId = prescription.substitutionRequest.suggestedMedicineId;
        targetItem.substituteMedicineName = prescription.substitutionRequest.suggestedMedicineName;
      }
    }

    await prescription.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: approved ? 'SUBSTITUTION_APPROVED' : 'SUBSTITUTION_REJECTED',
      entityType: 'Prescription',
      entityId: prescription._id.toString(),
      details: {
        suggestedMedicineName: prescription.substitutionRequest.suggestedMedicineName
      }
    });

    res.json({ message: `Substitution ${approved ? 'approved' : 'rejected'}`, prescription });
  } catch (error) {
    console.error('Review Substitution Error:', error.message);
    res.status(500).json({ message: 'Server error reviewing substitution' });
  }
};

// @desc    Retrieve prescriptions (role-scoped)
// @route   GET /prescription
// @access  Private
const getPrescriptions = async (req, res) => {
  try {
    if (req.user.role === 'receptionist') {
      return res.status(403).json({ message: 'Access denied: Receptionists cannot access patient prescriptions' });
    }
    let list = [];

    if (req.user.role === 'patient') {
      list = await Prescription.find({ patientId: req.user.id, status: { $ne: 'DRAFT' } })
        .populate('doctorId', 'name email profileImage')
        .sort({ createdAt: -1 });
    } else if (req.user.role === 'doctor') {
      list = await Prescription.find({ doctorId: req.user.id })
        .populate('patientId', 'name email age gender profileImage')
        .sort({ createdAt: -1 });
    } else if (['pharmacist', 'developer'].includes(req.user.role)) {
      list = await Prescription.find({ status: { $in: ['FINALIZED', 'CANCELLED'] } })
        .populate('patientId', 'name email age gender profileImage')
        .populate('doctorId', 'name email profileImage')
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
  updatePrescription,
  cancelPrescription,
  reviewSubstitution,
  getPrescriptions
};
