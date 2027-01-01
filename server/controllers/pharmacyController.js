const mongoose = require('mongoose');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const StockMovement = require('../models/StockMovement');
const PharmacyDispense = require('../models/PharmacyDispense');
const PharmacyAuditLog = require('../models/PharmacyAuditLog');
const Prescription = require('../models/Prescription');
const User = require('../models/User');
const {
  notifyPatientReadyForCollection,
  notifyPatientPartialDispense,
  notifyMedicineUnavailable,
  notifyPharmacyPaymentConfirmed,
  notifyMedicineCollectionCompleted,
  notifyDoctorSubstitutionRequested
} = require('../services/pharmacyNotifier');

const generateCodes = () => {
  const ts = String(Date.now()).slice(-6);
  const rand = Math.floor(10 + Math.random() * 90);
  return {
    dispenseCode: `RX-DISP-${ts}${rand}`,
    billNumber: `PHARM-INV-${ts}${rand}`
  };
};

// Helper: execute callback inside a MongoDB transaction if supported, or fall back on standalone MongoDB
const runWithTransactionFallback = async (workFn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await workFn(session);
      });
      return result;
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('Transaction numbers are only allowed') || err?.code === 20) {
        return await workFn(null);
      }
      throw err;
    }
  } finally {
    await session.endSession();
  }
};

// ==================== MEDICINE CATALOGUE ====================

// @desc    List medicines with aggregated non-expired stock & alerts
// @route   GET /pharmacy/medicines
// @access  Private (Doctor, Pharmacist, Admin)
const getMedicines = async (req, res) => {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const filter = includeArchived ? {} : { isArchived: false };
    const medicines = await Medicine.find(filter).sort({ name: 1 }).lean();

    const now = new Date();
    const soonThreshold = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const batches = await MedicineBatch.find({ isArchived: false }).sort({ expiryDate: 1 }).lean();

    const enriched = medicines.map((med) => {
      const medBatches = batches.filter((b) => b.medicineId.toString() === med._id.toString());
      const validBatches = medBatches.filter((b) => new Date(b.expiryDate) > now && b.quantity > 0);
      const expiredBatches = medBatches.filter((b) => new Date(b.expiryDate) <= now && b.quantity > 0);
      const expiringSoonBatches = validBatches.filter((b) => new Date(b.expiryDate) <= soonThreshold);

      const availableStock = validBatches.reduce((sum, b) => sum + b.quantity, 0);
      const earliestExpiry = validBatches.length ? validBatches[0].expiryDate : null;
      const isLowStock = availableStock <= (med.lowStockThreshold ?? 10);

      return {
        ...med,
        availableStock,
        earliestExpiry,
        isLowStock,
        expiringSoonCount: expiringSoonBatches.length,
        expiredCount: expiredBatches.length,
        batches: validBatches
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Get Medicines Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving medicine catalogue' });
  }
};

// @desc    Add a medicine to the catalogue
// @route   POST /pharmacy/medicines
// @access  Private (Pharmacist, Admin)
const createMedicine = async (req, res) => {
  try {
    const {
      name,
      genericName = '',
      brand = '',
      category = 'Other',
      dosageForm = 'Cream',
      strength = '',
      unitPrice,
      taxRate = 5,
      requiresPrescription = true,
      lowStockThreshold = 10,
      manufacturer = '',
      description = ''
    } = req.body;

    if (!name || unitPrice === undefined || !Number.isFinite(Number(unitPrice)) || Number(unitPrice) < 0) {
      return res.status(400).json({ message: 'Medicine name and a valid unit price are required' });
    }

    const escapedName = String(name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const dupQuery = {
      name: { $regex: new RegExp(`^${escapedName}$`, 'i') },
      dosageForm,
      isArchived: false
    };
    if (String(strength || '').trim()) {
      const escapedStr = String(strength).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      dupQuery.strength = { $regex: new RegExp(`^${escapedStr}$`, 'i') };
    }
    const existingMed = await Medicine.findOne(dupQuery);
    if (existingMed) {
      return res.status(400).json({ message: 'A medicine with this name, strength, and dosage form already exists in the catalogue' });
    }

    const med = await Medicine.create({
      name: String(name).trim(),
      genericName: String(genericName).trim(),
      brand: String(brand).trim(),
      category,
      dosageForm,
      strength: String(strength).trim(),
      unitPrice: Number(unitPrice),
      taxRate: Number(taxRate),
      requiresPrescription: Boolean(requiresPrescription),
      lowStockThreshold: Number(lowStockThreshold),
      manufacturer: String(manufacturer).trim(),
      description: String(description).trim(),
      createdBy: req.user.id
    });

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'MEDICINE_CREATED',
      entityType: 'Medicine',
      entityId: med._id.toString(),
      details: { name: med.name }
    });

    res.status(201).json(med);
  } catch (error) {
    console.error('Create Medicine Error:', error.message);
    res.status(500).json({ message: error.message || 'Server error creating medicine' });
  }
};

// @desc    Update a medicine
// @route   PUT /pharmacy/medicines/:id
// @access  Private (Pharmacist, Admin)
const updateMedicine = async (req, res) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) return res.status(404).json({ message: 'Medicine not found' });

    const fields = [
      'name',
      'genericName',
      'brand',
      'category',
      'dosageForm',
      'strength',
      'manufacturer',
      'description'
    ];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) med[f] = String(req.body[f]).trim();
    });
    if (req.body.unitPrice !== undefined) med.unitPrice = Math.max(0, Number(req.body.unitPrice));
    if (req.body.taxRate !== undefined) med.taxRate = Math.max(0, Number(req.body.taxRate));
    if (req.body.lowStockThreshold !== undefined) med.lowStockThreshold = Math.max(0, Number(req.body.lowStockThreshold));
    if (req.body.requiresPrescription !== undefined) med.requiresPrescription = Boolean(req.body.requiresPrescription);

    await med.save();
    res.json(med);
  } catch (error) {
    console.error('Update Medicine Error:', error.message);
    res.status(500).json({ message: 'Server error updating medicine' });
  }
};

// @desc    Archive or restore a medicine
// @route   PATCH /pharmacy/medicines/:id/archive
// @access  Private (Pharmacist, Admin)
const toggleArchiveMedicine = async (req, res) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) return res.status(404).json({ message: 'Medicine not found' });
    med.isArchived = req.body.isArchived !== undefined ? Boolean(req.body.isArchived) : !med.isArchived;
    await med.save();
    res.json({ message: `Medicine ${med.isArchived ? 'archived' : 'restored'}`, medicine: med });
  } catch (error) {
    console.error('Archive Medicine Error:', error.message);
    res.status(500).json({ message: 'Server error archiving medicine' });
  }
};

// ==================== BATCH & EXPIRY INVENTORY ====================

// @desc    Get all batches
// @route   GET /pharmacy/batches
// @access  Private (Pharmacist, Admin)
const getBatches = async (req, res) => {
  try {
    const batches = await MedicineBatch.find({ isArchived: false })
      .populate('medicineId', 'name genericName strength dosageForm unitPrice lowStockThreshold')
      .sort({ expiryDate: 1 })
      .lean();
    res.json(batches);
  } catch (error) {
    console.error('Get Batches Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving batches' });
  }
};

// @desc    Add a new stock batch
// @route   POST /pharmacy/batches
// @access  Private (Pharmacist, Admin)
const addBatch = async (req, res) => {
  try {
    const { medicineId, batchNumber, manufacturingDate = null, expiryDate, quantity, costPrice = 0, sellingPrice = 0, supplier = '' } = req.body;
    if (!medicineId || !batchNumber || !expiryDate || Number(quantity) <= 0) {
      return res.status(400).json({ message: 'Medicine, batch number, expiry date, and positive quantity are required' });
    }

    const med = await Medicine.findById(medicineId);
    if (!med) return res.status(404).json({ message: 'Medicine not found' });

    const exp = new Date(expiryDate);
    if (Number.isNaN(exp.getTime())) {
      return res.status(400).json({ message: 'Invalid expiry date' });
    }
    if (exp <= new Date()) {
      return res.status(400).json({ message: 'Cannot add an already-expired batch to active stock' });
    }

    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Quantity must be a positive number' });
    }
    const batch = await MedicineBatch.create({
      medicineId,
      batchNumber: String(batchNumber).trim(),
      manufacturingDate: manufacturingDate ? new Date(manufacturingDate) : null,
      expiryDate: exp,
      quantity: qty,
      initialQuantity: qty,
      costPrice: Number(costPrice || 0),
      sellingPrice: Number(sellingPrice || med.unitPrice || 0),
      supplier: String(supplier).trim()
    });

    await StockMovement.create({
      medicineId,
      batchId: batch._id,
      type: 'RESTOCK',
      quantityDelta: qty,
      balanceAfter: qty,
      referenceType: 'Batch',
      referenceId: batch.batchNumber,
      reason: `Batch ${batch.batchNumber} received`,
      performedBy: req.user.id
    });

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'BATCH_ADDED',
      entityType: 'MedicineBatch',
      entityId: batch._id.toString(),
      details: { medicineName: med.name, batchNumber: batch.batchNumber, quantity: qty }
    });

    const populated = await MedicineBatch.findById(batch._id).populate('medicineId', 'name strength dosageForm');
    res.status(201).json(populated);
  } catch (error) {
    console.error('Add Batch Error:', error.message);
    if (error.code === 11000) {
      return res.status(400).json({ message: 'This batch number already exists for the selected medicine' });
    }
    res.status(500).json({ message: 'Server error adding batch' });
  }
};

// @desc    Adjust batch stock quantity with mandatory reason (prevents negative stock)
// @route   POST /pharmacy/batches/:id/adjust
// @access  Private (Pharmacist, Admin)
const adjustBatchStock = async (req, res) => {
  try {
    const { quantityDelta, type = 'ADJUSTMENT', reason } = req.body;
    const delta = Number(quantityDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      return res.status(400).json({ message: 'A non-zero quantity adjustment is required' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: 'A reason is required for stock adjustments' });
    }
    if (!['ADJUSTMENT', 'EXPIRED_WRITE_OFF', 'RETURN'].includes(type)) {
      return res.status(400).json({ message: 'Invalid adjustment type' });
    }

    const batch = await MedicineBatch.findById(req.params.id);
    if (!batch || batch.isArchived) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    const nextQty = batch.quantity + delta;
    if (nextQty < 0) {
      return res.status(400).json({ message: `Adjustment would result in negative stock (current: ${batch.quantity})` });
    }

    batch.quantity = nextQty;
    await batch.save();

    await StockMovement.create({
      medicineId: batch.medicineId,
      batchId: batch._id,
      type,
      quantityDelta: delta,
      balanceAfter: batch.quantity,
      referenceType: 'Adjustment',
      referenceId: batch.batchNumber,
      reason: String(reason).trim(),
      performedBy: req.user.id
    });

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: `STOCK_${type}`,
      entityType: 'MedicineBatch',
      entityId: batch._id.toString(),
      details: { batchNumber: batch.batchNumber, quantityDelta: delta, balanceAfter: batch.quantity, reason: String(reason).trim() }
    });

    const populated = await MedicineBatch.findById(batch._id).populate('medicineId', 'name strength dosageForm');
    res.json({ message: 'Stock adjusted successfully', batch: populated });
  } catch (error) {
    console.error('Adjust Batch Error:', error.message);
    res.status(500).json({ message: 'Server error adjusting batch stock' });
  }
};

// @desc    Get stock movement history
// @route   GET /pharmacy/stock-movements
// @access  Private (Pharmacist, Admin)
const getStockMovements = async (req, res) => {
  try {
    const movements = await StockMovement.find()
      .populate('medicineId', 'name strength')
      .populate('batchId', 'batchNumber expiryDate')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(movements);
  } catch (error) {
    console.error('Get Stock Movements Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving stock movements' });
  }
};

// ==================== PRESCRIPTION PROCESSING & DISPENSING ====================

// @desc    Get incoming finalized prescriptions with real-time stock availability
// @route   GET /pharmacy/prescriptions
// @access  Private (Pharmacist, Admin)
const getIncomingPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ status: { $in: ['FINALIZED', 'CANCELLED'] } })
      .populate('patientId', 'name email mobileNumber age gender')
      .populate('doctorId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const now = new Date();
    const batches = await MedicineBatch.find({ isArchived: false, quantity: { $gt: 0 }, expiryDate: { $gt: now } })
      .sort({ expiryDate: 1 })
      .lean();
    const meds = await Medicine.find({ isArchived: false }).lean();

    const enriched = prescriptions.map((rx) => {
      const itemsWithStock = (rx.items || []).map((item) => {
        const targetMedId = item.substitutionApproved && item.substituteMedicineId
          ? item.substituteMedicineId.toString()
          : item.medicineId?.toString();

        const medDoc = meds.find((m) => m._id.toString() === targetMedId);
        const matchingBatches = batches.filter((b) => b.medicineId.toString() === targetMedId);
        const availableStock = matchingBatches.reduce((sum, b) => sum + b.quantity, 0);
        const remainingQty = Math.max(0, (item.quantity || 1) - (item.dispensedQuantity || 0));

        return {
          ...item,
          unitPrice: medDoc?.unitPrice || 0,
          taxRate: medDoc?.taxRate ?? 5,
          availableStock,
          remainingQty,
          batches: matchingBatches
        };
      });

      return { ...rx, items: itemsWithStock };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Get Incoming Prescriptions Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving pharmacy prescriptions' });
  }
};

// @desc    Get single prescription details for pharmacy
// @route   GET /pharmacy/prescriptions/:id
// @access  Private (Pharmacist, Doctor, Patient owner, Admin)
const getPrescriptionDetails = async (req, res) => {
  try {
    const rx = await Prescription.findById(req.params.id)
      .populate('patientId', 'name email mobileNumber age gender')
      .populate('doctorId', 'name email')
      .lean();

    if (!rx) return res.status(404).json({ message: 'Prescription not found' });

    if (req.user.role === 'patient' && rx.patientId?._id?.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.user.role === 'doctor' && rx.doctorId?._id?.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (req.user.role === 'receptionist') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const now = new Date();
    const batches = await MedicineBatch.find({ isArchived: false, quantity: { $gt: 0 }, expiryDate: { $gt: now } })
      .sort({ expiryDate: 1 })
      .lean();
    const meds = await Medicine.find({ isArchived: false }).lean();

    const itemsWithStock = (rx.items || []).map((item) => {
      const targetMedId = item.substitutionApproved && item.substituteMedicineId
        ? item.substituteMedicineId.toString()
        : item.medicineId?.toString();
      const medDoc = meds.find((m) => m._id.toString() === targetMedId);
      const matchingBatches = batches.filter((b) => b.medicineId.toString() === targetMedId);
      return {
        ...item,
        unitPrice: medDoc?.unitPrice || 0,
        taxRate: medDoc?.taxRate ?? 5,
        availableStock: matchingBatches.reduce((sum, b) => sum + b.quantity, 0),
        remainingQty: Math.max(0, (item.quantity || 1) - (item.dispensedQuantity || 0)),
        batches: req.user.role === 'patient' ? [] : matchingBatches
      };
    });

    const dispenses = await PharmacyDispense.find({ prescriptionId: rx._id })
      .populate('pharmacistId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ prescription: { ...rx, items: itemsWithStock }, dispenses });
  } catch (error) {
    console.error('Get Prescription Details Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving prescription details' });
  }
};

// @desc    Dispense prescription items (supports partial dispensing, prevents expired/insufficient/duplicate)
// @route   POST /pharmacy/prescriptions/:id/dispense
// @access  Private (Pharmacist only)
const dispensePrescription = async (req, res) => {
  try {
    const { items = [], notes = '', discount = 0, markReady = true } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one item with quantity is required to dispense' });
    }

    const result = await runWithTransactionFallback(async (session) => {
      const rxQuery = Prescription.findById(req.params.id);
      if (session) rxQuery.session(session);
      const rx = await rxQuery;

      if (!rx) throw Object.assign(new Error('Prescription not found'), { status: 404 });
      if (rx.status !== 'FINALIZED') {
        throw Object.assign(new Error(`Only FINALIZED prescriptions can be dispensed (current: ${rx.status})`), { status: 400 });
      }
      if (rx.pharmacyStatus === 'DISPENSED') {
        throw Object.assign(new Error('Prescription has already been fully dispensed'), { status: 400 });
      }

      const now = new Date();
      const dispenseLines = [];
      let subtotal = 0;
      let taxAmount = 0;

      for (const reqLine of items) {
        const qty = Number(reqLine.quantity || 0);
        if (!Number.isFinite(qty) || qty <= 0) continue;

        const rxItem = rx.items.id(reqLine.prescriptionItemId);
        if (!rxItem) {
          throw Object.assign(new Error('Invalid prescription item reference'), { status: 400 });
        }

        const remaining = rxItem.quantity - (rxItem.dispensedQuantity || 0);
        if (qty > remaining) {
          throw Object.assign(
            new Error(`Cannot dispense ${qty} of ${rxItem.medicineName}; only ${remaining} remaining`),
            { status: 400 }
          );
        }

        const effectiveMedId = rxItem.substitutionApproved && rxItem.substituteMedicineId
          ? rxItem.substituteMedicineId
          : rxItem.medicineId;

        if (!effectiveMedId) {
          throw Object.assign(new Error(`${rxItem.medicineName} is not linked to a catalogue medicine`), { status: 400 });
        }

        const medQuery = Medicine.findById(effectiveMedId);
        if (session) medQuery.session(session);
        const med = await medQuery;
        if (!med || med.isArchived) {
          throw Object.assign(new Error(`Medicine ${rxItem.medicineName} is archived or missing`), { status: 400 });
        }

        // Select specified batch or FEFO (First-Expired, First-Out) non-expired batch
        let batch;
        if (reqLine.batchId) {
          const bQuery = MedicineBatch.findOneAndUpdate(
            {
              _id: reqLine.batchId,
              medicineId: effectiveMedId,
              isArchived: false,
              expiryDate: { $gt: now },
              quantity: { $gte: qty }
            },
            { $inc: { quantity: -qty } },
            { new: true, ...(session ? { session } : {}) }
          );
          batch = await bQuery;
        } else {
          // Find earliest-expiring valid batch with enough stock
          const candidateQuery = MedicineBatch.findOne({
            medicineId: effectiveMedId,
            isArchived: false,
            expiryDate: { $gt: now },
            quantity: { $gte: qty }
          }).sort({ expiryDate: 1 });
          if (session) candidateQuery.session(session);
          const candidate = await candidateQuery;
          if (candidate) {
            batch = await MedicineBatch.findOneAndUpdate(
              { _id: candidate._id, quantity: { $gte: qty }, expiryDate: { $gt: now } },
              { $inc: { quantity: -qty } },
              { new: true, ...(session ? { session } : {}) }
            );
          }
        }

        if (!batch) {
          throw Object.assign(
            new Error(`Insufficient non-expired stock for ${med.name} (requested: ${qty})`),
            { status: 400 }
          );
        }

        rxItem.dispensedQuantity = (rxItem.dispensedQuantity || 0) + qty;

        const unitPrice = Number(med.unitPrice || batch.sellingPrice || 0);
        const taxRate = Number(med.taxRate ?? 5);
        const lineSub = Math.round(unitPrice * qty * 100) / 100;
        const lineTax = Math.round(lineSub * (taxRate / 100) * 100) / 100;
        subtotal += lineSub;
        taxAmount += lineTax;

        dispenseLines.push({
          medicineId: med._id,
          medicineName: med.name,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          prescribedQty: rxItem.quantity,
          dispensedQty: qty,
          unitPrice,
          taxRate,
          lineTotal: lineSub
        });

        await StockMovement.create(
          [
            {
              medicineId: med._id,
              batchId: batch._id,
              type: 'DISPENSE',
              quantityDelta: -qty,
              balanceAfter: batch.quantity,
              referenceType: 'Prescription',
              referenceId: rx.prescriptionCode || rx._id.toString(),
              reason: `Dispensed for ${rx.prescriptionCode || rx._id}`,
              performedBy: req.user.id
            }
          ],
          session ? { session } : undefined
        );
      }

      if (dispenseLines.length === 0) {
        throw Object.assign(new Error('No valid positive quantities provided'), { status: 400 });
      }

      const allItemsFulfilled = rx.items.every((i) => (i.dispensedQuantity || 0) >= (i.quantity || 1));
      rx.pharmacyStatus = allItemsFulfilled
        ? markReady
          ? 'READY_FOR_COLLECTION'
          : 'DISPENSED'
        : 'PARTIALLY_DISPENSED';
      await rx.save(session ? { session } : undefined);

      subtotal = Math.round(subtotal * 100) / 100;
      taxAmount = Math.round(taxAmount * 100) / 100;
      const safeDiscount = Math.max(0, Math.min(subtotal, Number(discount || 0)));
      const totalAmount = Math.round((subtotal + taxAmount - safeDiscount) * 100) / 100;
      const { dispenseCode, billNumber } = generateCodes();

      const [bill] = await PharmacyDispense.create(
        [
          {
            dispenseCode,
            billNumber,
            prescriptionId: rx._id,
            patientId: rx.patientId,
            doctorId: rx.doctorId,
            pharmacistId: req.user.id,
            items: dispenseLines,
            subtotal,
            taxAmount,
            discount: safeDiscount,
            totalAmount,
            dispenseStatus: allItemsFulfilled ? 'DISPENSED' : 'PARTIAL',
            paymentMethod: 'PENDING',
            paymentStatus: 'PENDING',
            notes: String(notes).trim()
          }
        ],
        session ? { session } : undefined
      );

      await PharmacyAuditLog.create(
        [
          {
            actorId: req.user.id,
            actorRole: req.user.role,
            action: allItemsFulfilled ? 'DISPENSE_COMPLETED' : 'DISPENSE_PARTIAL',
            entityType: 'PharmacyDispense',
            entityId: bill._id.toString(),
            details: { prescriptionId: rx._id.toString(), billNumber, totalAmount }
          }
        ],
        session ? { session } : undefined
      );

      return { rx, bill, allItemsFulfilled, dispenseLines };
    });

    const patient = await User.findById(result.rx.patientId).select('name email').lean();
    if (patient) {
      if (result.allItemsFulfilled) {
        await notifyPatientReadyForCollection({
          patient,
          prescription: result.rx,
          bill: result.bill
        });
      } else {
        const dispensedSummary = result.dispenseLines.map((l) => `${l.medicineName} (${l.dispensedQty})`).join(', ');
        const pendingSummary = result.rx.items
          .filter((i) => i.quantity > (i.dispensedQuantity || 0))
          .map((i) => `${i.medicineName} (${i.quantity - (i.dispensedQuantity || 0)})`)
          .join(', ');
        await notifyPatientPartialDispense({
          patient,
          prescription: result.rx,
          dispensedSummary,
          pendingSummary,
          billId: result.bill._id
        });
      }
    }

    res.status(201).json({
      message: result.allItemsFulfilled ? 'Prescription dispensed & bill generated' : 'Partial dispense recorded',
      prescription: result.rx,
      bill: result.bill
    });
  } catch (error) {
    console.error('Dispense Error:', error.message);
    res.status(error.status || 500).json({ message: error.message || 'Server error dispensing prescription' });
  }
};

// @desc    Mark medicine unavailable and notify patient & doctor
// @route   POST /pharmacy/prescriptions/:id/unavailable
// @access  Private (Pharmacist only)
const markMedicineUnavailable = async (req, res) => {
  try {
    const { medicineName, reason = '' } = req.body;
    const rx = await Prescription.findById(req.params.id);
    if (!rx) return res.status(404).json({ message: 'Prescription not found' });
    if (rx.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Only finalized prescriptions can be marked as collected' });
    }

    rx.pharmacyStatus = 'UNAVAILABLE';
    await rx.save();

    const [patient, doctor] = await Promise.all([
      User.findById(rx.patientId).select('name email').lean(),
      User.findById(rx.doctorId).select('name email').lean()
    ]);

    await notifyMedicineUnavailable({
      patient,
      doctor,
      prescription: rx,
      medicineName: medicineName || rx.items?.[0]?.medicineName || 'Prescribed medicine',
      reason
    });

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'MEDICINE_UNAVAILABLE_FLAGGED',
      entityType: 'Prescription',
      entityId: rx._id.toString(),
      details: { medicineName, reason }
    });

    res.json({ message: 'Marked unavailable and notified doctor & patient', prescription: rx });
  } catch (error) {
    console.error('Mark Unavailable Error:', error.message);
    res.status(500).json({ message: 'Server error flagging unavailable medicine' });
  }
};

// @desc    Pharmacist requests doctor authorization for medicine substitution
// @route   POST /pharmacy/prescriptions/:id/request-substitution
// @access  Private (Pharmacist only)
const requestSubstitution = async (req, res) => {
  try {
    const { targetItemId, suggestedMedicineId, reason = '' } = req.body;
    const rx = await Prescription.findById(req.params.id);
    if (!rx) return res.status(404).json({ message: 'Prescription not found' });
    if (rx.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Only finalized prescriptions can request substitution' });
    }

    const med = await Medicine.findById(suggestedMedicineId);
    if (!med) return res.status(404).json({ message: 'Suggested substitute medicine not found' });

    rx.substitutionRequest = {
      requested: true,
      requestedBy: req.user.id,
      requestedAt: new Date(),
      reason: String(reason).trim(),
      targetItemId: String(targetItemId || ''),
      suggestedMedicineId: med._id,
      suggestedMedicineName: med.name,
      status: 'PENDING'
    };
    await rx.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'SUBSTITUTION_REQUESTED',
      entityType: 'Prescription',
      entityId: rx._id.toString(),
      details: { suggestedMedicineName: med.name, reason }
    });

    const doctor = await User.findById(rx.doctorId).select('name email').lean();
    if (doctor) {
      await notifyDoctorSubstitutionRequested({
        doctor,
        prescription: rx,
        suggestedMedicineName: med.name,
        reason
      });
    }

    res.json({ message: 'Substitution request sent to prescribing doctor', prescription: rx });
  } catch (error) {
    console.error('Request Substitution Error:', error.message);
    res.status(500).json({ message: 'Server error requesting substitution' });
  }
};

// @desc    Controlled pharmacy status transition (RECEIVED_BY_PHARMACY, PREPARING, READY_FOR_COLLECTION)
// @route   PATCH /pharmacy/prescriptions/:id/status
// @access  Private (Pharmacist only)
const updatePharmacyStatus = async (req, res) => {
  try {
    const nextStatus = String(req.body?.pharmacyStatus || '').toUpperCase();
    const ALLOWED_TRANSITIONS = {
      PENDING: ['RECEIVED_BY_PHARMACY', 'PREPARING', 'READY_FOR_COLLECTION'],
      RECEIVED_BY_PHARMACY: ['PREPARING', 'READY_FOR_COLLECTION'],
      PREPARING: ['READY_FOR_COLLECTION'],
      PARTIALLY_DISPENSED: ['PREPARING', 'READY_FOR_COLLECTION'],
      READY_FOR_COLLECTION: ['DISPENSED']
    };

    const rx = await Prescription.findById(req.params.id);
    if (!rx) return res.status(404).json({ message: 'Prescription not found' });
    if (rx.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Only FINALIZED prescriptions can transition in pharmacy' });
    }

    const allowed = ALLOWED_TRANSITIONS[rx.pharmacyStatus] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        message: `Invalid status transition from ${rx.pharmacyStatus} to ${nextStatus}`
      });
    }

    if (nextStatus === 'READY_FOR_COLLECTION') {
      const hasDispensed = (rx.items || []).some((i) => (i.dispensedQuantity || 0) > 0);
      if (!hasDispensed) {
        return res.status(400).json({ message: 'Dispense at least one item before marking ready for collection' });
      }
    }

    rx.pharmacyStatus = nextStatus;
    await rx.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: `PHARMACY_STATUS_${nextStatus}`,
      entityType: 'Prescription',
      entityId: rx._id.toString(),
      details: { pharmacyStatus: nextStatus }
    });

    res.json({ message: `Status updated to ${nextStatus}`, prescription: rx });
  } catch (error) {
    console.error('Update Pharmacy Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating pharmacy status' });
  }
};

// @desc    Mark ready prescription as collected/dispensed
// @route   PATCH /pharmacy/prescriptions/:id/mark-collected
// @access  Private (Pharmacist only)
const markCollected = async (req, res) => {
  try {
    const rx = await Prescription.findById(req.params.id);
    if (!rx) return res.status(404).json({ message: 'Prescription not found' });
    if (rx.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Only finalized prescriptions can be marked as collected' });
    }
    if (rx.pharmacyStatus !== 'READY_FOR_COLLECTION') {
      return res.status(400).json({ message: 'Only prescriptions ready for collection can be marked as collected' });
    }
    rx.pharmacyStatus = 'DISPENSED';
    await rx.save();
    await PharmacyDispense.updateMany({ prescriptionId: rx._id, collectedAt: null }, { $set: { collectedAt: new Date() } });

    const patient = await User.findById(rx.patientId).select('name email').lean();
    if (patient) {
      await notifyMedicineCollectionCompleted({ patient, prescription: rx });
    }

    res.json({ message: 'Marked as collected', prescription: rx });
  } catch (error) {
    console.error('Mark Collected Error:', error.message);
    res.status(500).json({ message: 'Server error updating collection status' });
  }
};

// ==================== BILLING, SALES & REPORTS ====================

// @desc    Get medicine bills (Pharmacist/Admin: all, Patient: own)
// @route   GET /pharmacy/bills
// @access  Private (Pharmacist, Admin, Patient)
const getBills = async (req, res) => {
  try {
    const query = req.user.role === 'patient' ? { patientId: req.user.id } : {};
    const bills = await PharmacyDispense.find(query)
      .populate('patientId', 'name email mobileNumber')
      .populate('doctorId', 'name')
      .populate('pharmacistId', 'name')
      .populate('prescriptionId', 'prescriptionCode diagnosis')
      .sort({ createdAt: -1 })
      .lean();
    res.json(bills);
  } catch (error) {
    console.error('Get Bills Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving pharmacy bills' });
  }
};

// @desc    Record payment for a medicine bill (CASH, UPI, ONLINE; supports failed & partial payments)
// @route   POST /pharmacy/bills/:id/pay
// @access  Private (Pharmacist only)
const payBill = async (req, res) => {
  try {
    const { paymentMethod, paymentRef = '', amount, status = 'PAID', failureReason = '' } = req.body;
    if (!['CASH', 'UPI', 'ONLINE'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Payment method must be CASH, UPI, or ONLINE' });
    }

    const bill = await PharmacyDispense.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    if (bill.paymentStatus === 'PAID') {
      return res.status(400).json({ message: 'This bill has already been paid (duplicate billing prevented)' });
    }
    if (bill.paymentStatus === 'REFUNDED') {
      return res.status(400).json({ message: 'Refunded bills cannot accept new payments' });
    }

    const txRef = String(paymentRef).trim() || `${paymentMethod}-${String(Date.now()).slice(-6)}`;
    const remainingDue = Math.max(0, Math.round((bill.totalAmount - (bill.paidAmount || 0)) * 100) / 100);
    if (amount !== undefined && (!Number.isFinite(Number(amount)) || Number(amount) < 0)) {
      return res.status(400).json({ message: 'Payment amount must be a valid non-negative number' });
    }
    const payAmt = amount !== undefined ? Math.max(0, Number(amount)) : remainingDue;

    // Never mark a failed online transaction as paid
    if (String(status).toUpperCase() === 'FAILED') {
      bill.paymentMethod = paymentMethod;
      bill.paymentStatus = (bill.paidAmount || 0) > 0 ? 'PARTIALLY_PAID' : 'FAILED';
      bill.transactions.push({
        method: paymentMethod,
        amount: payAmt,
        status: 'FAILED',
        reference: txRef,
        failureReason: String(failureReason || 'Online transaction failed').trim(),
        recordedBy: req.user.id,
        recordedAt: new Date()
      });
      await bill.save();

      await PharmacyAuditLog.create({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'BILL_PAYMENT_FAILED',
        entityType: 'PharmacyDispense',
        entityId: bill._id.toString(),
        details: { billNumber: bill.billNumber, paymentMethod, amount: payAmt, failureReason }
      });

      return res.status(402).json({
        message: failureReason || 'Online payment failed. Bill was not marked as paid.',
        bill
      });
    }

    if (payAmt <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }

    const newPaidAmount = Math.min(bill.totalAmount, Math.round(((bill.paidAmount || 0) + payAmt) * 100) / 100);
    const isFullyPaid = newPaidAmount >= bill.totalAmount - 0.01;

    bill.paymentMethod = paymentMethod;
    bill.paidAmount = isFullyPaid ? bill.totalAmount : newPaidAmount;
    bill.paymentStatus = isFullyPaid ? 'PAID' : 'PARTIALLY_PAID';
    bill.paymentRef = txRef;
    if (isFullyPaid) bill.paidAt = new Date();
    bill.transactions.push({
      method: paymentMethod,
      amount: payAmt,
      status: 'PAID',
      reference: txRef,
      recordedBy: req.user.id,
      recordedAt: new Date()
    });
    await bill.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: isFullyPaid ? 'BILL_PAID' : 'BILL_PARTIALLY_PAID',
      entityType: 'PharmacyDispense',
      entityId: bill._id.toString(),
      details: { billNumber: bill.billNumber, paymentMethod, paidAmount: bill.paidAmount, totalAmount: bill.totalAmount }
    });

    const populated = await PharmacyDispense.findById(bill._id)
      .populate('patientId', 'name email')
      .populate('doctorId', 'name')
      .populate('prescriptionId', 'prescriptionCode');

    if (isFullyPaid && populated?.patientId) {
      await notifyPharmacyPaymentConfirmed({
        patient: populated.patientId,
        bill: populated,
        prescriptionCode: populated.prescriptionId?.prescriptionCode
      });
    }

    res.json({
      message: isFullyPaid ? 'Payment recorded successfully' : 'Partial payment recorded successfully',
      bill: populated
    });
  } catch (error) {
    console.error('Pay Bill Error:', error.message);
    res.status(500).json({ message: 'Server error recording payment' });
  }
};

// @desc    Refund a paid or partially paid bill
// @route   POST /pharmacy/bills/:id/refund
// @access  Private (Pharmacist only)
const refundBill = async (req, res) => {
  try {
    const { reason = 'Refunded by pharmacy' } = req.body;
    const bill = await PharmacyDispense.findById(req.params.id);
    if (!bill) return res.status(404).json({ message: 'Bill not found' });
    if (!['PAID', 'PARTIALLY_PAID'].includes(bill.paymentStatus)) {
      return res.status(400).json({ message: 'Only paid or partially paid bills can be refunded' });
    }

    const refundedAmount = bill.paidAmount || bill.totalAmount;
    bill.paymentStatus = 'REFUNDED';
    bill.transactions.push({
      method: bill.paymentMethod === 'PENDING' ? 'CASH' : bill.paymentMethod,
      amount: refundedAmount,
      status: 'REFUNDED',
      reference: `REF-${String(Date.now()).slice(-6)}`,
      failureReason: String(reason).trim(),
      recordedBy: req.user.id,
      recordedAt: new Date()
    });
    await bill.save();

    await PharmacyAuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'BILL_REFUNDED',
      entityType: 'PharmacyDispense',
      entityId: bill._id.toString(),
      details: { billNumber: bill.billNumber, refundedAmount, reason }
    });

    res.json({ message: 'Bill refunded successfully', bill });
  } catch (error) {
    console.error('Refund Bill Error:', error.message);
    res.status(500).json({ message: 'Server error refunding bill' });
  }
};

// @desc    Pharmacy summary reports, alerts, valuation, and audit logs
// @route   GET /pharmacy/reports
// @access  Private (Pharmacist, Admin)
const getReports = async (req, res) => {
  try {
    const now = new Date();
    const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const { from, to } = req.query;
    const dateFilter = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }
    const billQuery = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
    const rxDateQuery = Object.keys(dateFilter).length ? { finalizedAt: dateFilter } : {};

    const [
      medicines,
      batches,
      bills,
      rxReceivedToday,
      pendingRxCount,
      preparingRxCount,
      readyForCollectionCount,
      completedDispensingCount,
      auditLogs
    ] = await Promise.all([
      Medicine.find({ isArchived: false }).lean(),
      MedicineBatch.find({ isArchived: false }).populate('medicineId', 'name unitPrice').lean(),
      PharmacyDispense.find(billQuery).lean(),
      Prescription.countDocuments({
        status: 'FINALIZED',
        createdAt: { $gte: startOfToday }
      }),
      Prescription.countDocuments({
        status: 'FINALIZED',
        pharmacyStatus: { $in: ['PENDING', 'RECEIVED_BY_PHARMACY', 'PARTIALLY_DISPENSED'] },
        ...rxDateQuery
      }),
      Prescription.countDocuments({ status: 'FINALIZED', pharmacyStatus: 'PREPARING', ...rxDateQuery }),
      Prescription.countDocuments({ status: 'FINALIZED', pharmacyStatus: 'READY_FOR_COLLECTION', ...rxDateQuery }),
      Prescription.countDocuments({ status: 'FINALIZED', pharmacyStatus: 'DISPENSED', ...rxDateQuery }),
      PharmacyAuditLog.find().populate('actorId', 'name role').sort({ createdAt: -1 }).limit(50).lean()
    ]);

    const validBatches = batches.filter((b) => b.quantity > 0 && new Date(b.expiryDate) > now);
    const totalMedicineStock = validBatches.reduce((sum, b) => sum + b.quantity, 0);
    const inventoryCostValue = Math.round(
      validBatches.reduce((sum, b) => sum + b.quantity * Number(b.costPrice || 0), 0) * 100
    ) / 100;
    const inventoryRetailValue = Math.round(
      validBatches.reduce((sum, b) => sum + b.quantity * Number(b.sellingPrice || b.medicineId?.unitPrice || 0), 0) * 100
    ) / 100;

    const lowStockAlerts = medicines
      .map((m) => {
        const stock = validBatches
          .filter((b) => b.medicineId?._id?.toString() === m._id.toString())
          .reduce((s, b) => s + b.quantity, 0);
        return { _id: m._id, name: m.name, stock, threshold: m.lowStockThreshold ?? 10 };
      })
      .filter((m) => m.stock <= m.threshold);

    const expiringSoonAlerts = validBatches.filter((b) => new Date(b.expiryDate) <= soon);
    const expiredBatches = batches.filter((b) => b.quantity > 0 && new Date(b.expiryDate) <= now);

    const paidBills = bills.filter((b) => b.paymentStatus === 'PAID');
    const totalSales = Math.round(paidBills.reduce((s, b) => s + b.totalAmount, 0) * 100) / 100;
    const todaysRevenue = Math.round(
      paidBills
        .filter((b) => new Date(b.paidAt || b.createdAt) >= startOfToday)
        .reduce((s, b) => s + b.totalAmount, 0) * 100
    ) / 100;
    const monthlySales = Math.round(
      paidBills
        .filter((b) => new Date(b.paidAt || b.createdAt) >= startOfMonth)
        .reduce((s, b) => s + b.totalAmount, 0) * 100
    ) / 100;
    const pendingPayments = Math.round(
      bills
        .filter((b) => ['PENDING', 'FAILED', 'PARTIALLY_PAID'].includes(b.paymentStatus))
        .reduce((s, b) => s + Math.max(0, b.totalAmount - (b.paidAmount || 0)), 0) * 100
    ) / 100;

    res.json({
      summary: {
        totalMedicines: medicines.length,
        totalMedicineStock,
        inventoryCostValue,
        inventoryRetailValue,
        rxReceivedToday,
        pendingPrescriptions: pendingRxCount,
        preparingPrescriptions: preparingRxCount,
        readyForCollection: readyForCollectionCount,
        completedDispensing: completedDispensingCount,
        todaysRevenue,
        monthlySales,
        totalBills: bills.length,
        totalSales,
        pendingPayments,
        lowStockCount: lowStockAlerts.length,
        expiringSoonCount: expiringSoonAlerts.length,
        expiredCount: expiredBatches.length
      },
      lowStockAlerts,
      expiringSoonAlerts,
      expiredBatches,
      auditLogs
    });
  } catch (error) {
    console.error('Pharmacy Reports Error:', error.message);
    res.status(500).json({ message: 'Server error generating pharmacy reports' });
  }
};

module.exports = {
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
};
