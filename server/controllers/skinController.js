const mongoose = require('mongoose');
const SkinLog = require('../models/SkinLog');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const { uploadToCloudOrLocal, deleteFromCloudOrLocal } = require('../middleware/uploadMiddleware');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_CONDITIONS = [
  'Normal',
  'Clear',
  'Mild Breakout',
  'Acne Flare',
  'Dry / Flaky',
  'Oily / Congested',
  'Sensitive / Irritated',
  'Recovering'
];
const VALID_SEVERITIES = ['Mild', 'Moderate', 'Severe'];

const clampRating = (val, fallback = 1) => {
  if (val === undefined || val === null || val === '') return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  if (num < 1 || num > 5) return null;
  return Math.round(num);
};

const extractUploadedFiles = (req) => {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    if (Array.isArray(req.files.images)) files.push(...req.files.images);
    if (Array.isArray(req.files.image)) files.push(...req.files.image);
  }
  return files;
};

const syncLegacyImageFields = (log) => {
  if (Array.isArray(log.photos) && log.photos.length > 0) {
    log.imageUrl = log.photos[0].url;
    log.imagePublicId = log.photos[0].publicId || '';
  } else {
    log.imageUrl = '';
    log.imagePublicId = '';
  }
};

const normalizeLogResponse = (doc) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if ((!Array.isArray(obj.photos) || obj.photos.length === 0) && obj.imageUrl) {
    obj.photos = [{ url: obj.imageUrl, publicId: obj.imagePublicId || '', uploadedAt: obj.createdAt }];
  }
  return obj;
};

const isDoctorAssignedToPatient = async (doctorId, patientId) => {
  const [hasAppt, hasRx] = await Promise.all([
    Appointment.exists({ doctorId, patientId }),
    Prescription.exists({ doctorId, patientId })
  ]);
  return Boolean(hasAppt || hasRx);
};

// @desc    Create or update skin journal entry for a date
// @route   POST /skinlog
// @access  Private (Patient)
const logSkin = async (req, res) => {
  try {
    const { date, acne, oiliness, dryness, pigmentation, redness, irritation, skinCondition, severity, notes } = req.body;

    if (!date || !DATE_REGEX.test(String(date).trim())) {
      return res.status(400).json({ message: 'Valid date is required (YYYY-MM-DD)' });
    }

    const parsedAcne = clampRating(acne, 1);
    const parsedOiliness = clampRating(oiliness, 1);
    const parsedDryness = clampRating(dryness, 1);
    const parsedPigmentation = clampRating(pigmentation, 1);
    const parsedRedness = clampRating(redness, 1);
    const parsedIrritation = clampRating(irritation, 1);

    if (
      [parsedAcne, parsedOiliness, parsedDryness, parsedPigmentation, parsedRedness, parsedIrritation].some(
        (v) => v === null
      )
    ) {
      return res.status(400).json({ message: 'Skin ratings must be between 1 and 5' });
    }

    const conditionVal = skinCondition && VALID_CONDITIONS.includes(skinCondition) ? skinCondition : 'Normal';
    const severityVal = severity && VALID_SEVERITIES.includes(severity) ? severity : 'Mild';

    const files = extractUploadedFiles(req);
    const uploadedPhotos = [];
    for (const file of files) {
      const result = await uploadToCloudOrLocal(file, req);
      if (result.url) {
        uploadedPhotos.push({
          url: result.url,
          publicId: result.publicId || '',
          uploadedAt: new Date()
        });
      }
    }

    if (uploadedPhotos.length === 0 && req.body.imageUrl) {
      uploadedPhotos.push({
        url: req.body.imageUrl,
        publicId: req.body.imagePublicId || '',
        uploadedAt: new Date()
      });
    }

    let log = await SkinLog.findOne({ userId: req.user.id, date: String(date).trim() });

    if (log) {
      log.acne = acne !== undefined ? parsedAcne : log.acne;
      log.oiliness = oiliness !== undefined ? parsedOiliness : log.oiliness;
      log.dryness = dryness !== undefined ? parsedDryness : log.dryness;
      log.pigmentation = pigmentation !== undefined ? parsedPigmentation : log.pigmentation;
      log.redness = redness !== undefined ? parsedRedness : log.redness;
      log.irritation = irritation !== undefined ? parsedIrritation : log.irritation;
      if (skinCondition !== undefined) log.skinCondition = conditionVal;
      if (severity !== undefined) log.severity = severityVal;
      if (notes !== undefined) log.notes = String(notes);

      if ((!log.photos || log.photos.length === 0) && log.imageUrl) {
        log.photos = [{ url: log.imageUrl, publicId: log.imagePublicId || '', uploadedAt: log.createdAt }];
      }
      if (uploadedPhotos.length > 0) {
        log.photos.push(...uploadedPhotos);
      }
      syncLegacyImageFields(log);
      log.updatedAt = new Date();

      const updatedLog = await log.save();
      return res.json(normalizeLogResponse(updatedLog));
    }

    const newLog = await SkinLog.create({
      userId: req.user.id,
      date: String(date).trim(),
      acne: parsedAcne,
      oiliness: parsedOiliness,
      dryness: parsedDryness,
      pigmentation: parsedPigmentation,
      redness: parsedRedness,
      irritation: parsedIrritation,
      skinCondition: conditionVal,
      severity: severityVal,
      notes: notes ? String(notes) : '',
      photos: uploadedPhotos,
      imageUrl: uploadedPhotos[0]?.url || '',
      imagePublicId: uploadedPhotos[0]?.publicId || '',
      updatedAt: new Date()
    });

    return res.status(201).json(normalizeLogResponse(newLog));
  } catch (error) {
    console.error('Log Skin Error:', error.message);
    res.status(500).json({ message: 'Server error saving skin log' });
  }
};

// @desc    Update an existing skin journal entry by ID
// @route   PUT /skinlog/:id
// @access  Private (Owner only)
const updateSkinLog = async (req, res) => {
  try {
    const logId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(400).json({ message: 'Invalid journal entry ID' });
    }

    const log = await SkinLog.findById(logId);
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    if (log.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to edit this journal entry' });
    }

    const { date, acne, oiliness, dryness, pigmentation, redness, irritation, skinCondition, severity, notes } = req.body;

    if (date !== undefined) {
      const trimmedDate = String(date).trim();
      if (!DATE_REGEX.test(trimmedDate)) {
        return res.status(400).json({ message: 'Valid date is required (YYYY-MM-DD)' });
      }
      if (trimmedDate !== log.date) {
        const duplicate = await SkinLog.findOne({ userId: req.user.id, date: trimmedDate, _id: { $ne: log._id } });
        if (duplicate) {
          return res.status(409).json({ message: `A journal entry already exists for ${trimmedDate}` });
        }
        log.date = trimmedDate;
      }
    }

    const fields = { acne, oiliness, dryness, pigmentation, redness, irritation };
    for (const [key, val] of Object.entries(fields)) {
      if (val !== undefined) {
        const parsed = clampRating(val, null);
        if (parsed === null) {
          return res.status(400).json({ message: `${key} rating must be between 1 and 5` });
        }
        log[key] = parsed;
      }
    }

    if (skinCondition !== undefined && VALID_CONDITIONS.includes(skinCondition)) {
      log.skinCondition = skinCondition;
    }
    if (severity !== undefined && VALID_SEVERITIES.includes(severity)) {
      log.severity = severity;
    }
    if (notes !== undefined) {
      log.notes = String(notes);
    }

    if ((!log.photos || log.photos.length === 0) && log.imageUrl) {
      log.photos = [{ url: log.imageUrl, publicId: log.imagePublicId || '', uploadedAt: log.createdAt }];
    }

    const files = extractUploadedFiles(req);
    for (const file of files) {
      const result = await uploadToCloudOrLocal(file, req);
      if (result.url) {
        log.photos.push({
          url: result.url,
          publicId: result.publicId || '',
          uploadedAt: new Date()
        });
      }
    }

    syncLegacyImageFields(log);
    log.updatedAt = new Date();
    const updated = await log.save();

    res.json(normalizeLogResponse(updated));
  } catch (error) {
    console.error('Update Skin Log Error:', error.message);
    res.status(500).json({ message: 'Server error updating skin log' });
  }
};

// @desc    Get authenticated user's skin logs (supports search & filters)
// @route   GET /skinlog
// @access  Private
const getSkinLogs = async (req, res) => {
  try {
    const { search, severity, condition, startDate, endDate, limit = 60 } = req.query;
    const query = { userId: req.user.id };

    if (severity && severity !== 'ALL') {
      query.severity = severity;
    }
    if (condition && condition !== 'ALL') {
      query.skinCondition = condition;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate && DATE_REGEX.test(startDate)) query.date.$gte = startDate;
      if (endDate && DATE_REGEX.test(endDate)) query.date.$lte = endDate;
      if (Object.keys(query.date).length === 0) delete query.date;
    }
    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { notes: { $regex: term, $options: 'i' } },
        { skinCondition: { $regex: term, $options: 'i' } },
        { date: { $regex: term, $options: 'i' } }
      ];
    }

    const logs = await SkinLog.find(query)
      .sort({ date: -1 })
      .limit(Math.min(200, Math.max(1, parseInt(limit, 10) || 60)));

    res.json(logs.map(normalizeLogResponse));
  } catch (error) {
    console.error('Get Skin Logs Error:', error.message);
    res.status(500).json({ message: 'Server error fetching skin logs' });
  }
};

// @desc    Get single skin log by ID
// @route   GET /skinlog/:id
// @access  Private (Owner only)
const getSkinLogById = async (req, res) => {
  try {
    const logId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(400).json({ message: 'Invalid journal entry ID' });
    }
    const log = await SkinLog.findById(logId);
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    if (log.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to view this journal entry' });
    }
    res.json(normalizeLogResponse(log));
  } catch (error) {
    console.error('Get Skin Log By ID Error:', error.message);
    res.status(500).json({ message: 'Server error fetching skin log' });
  }
};

// @desc    Delete a single photo from a skin log entry
// @route   DELETE /skinlog/:id/photos/:photoId
// @access  Private (Owner only)
const deleteSkinLogPhoto = async (req, res) => {
  try {
    const { id, photoId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid journal entry ID' });
    }

    const log = await SkinLog.findById(id);
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    if (log.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to modify this journal entry' });
    }

    if ((!log.photos || log.photos.length === 0) && log.imageUrl) {
      log.photos = [{ url: log.imageUrl, publicId: log.imagePublicId || '', uploadedAt: log.createdAt }];
    }

    let removedPhoto = null;
    if (photoId === 'legacy' && log.photos.length > 0) {
      removedPhoto = log.photos.shift();
    } else {
      const idx = log.photos.findIndex((p) => String(p._id) === photoId);
      if (idx === -1) {
        return res.status(404).json({ message: 'Photo not found in this journal entry' });
      }
      [removedPhoto] = log.photos.splice(idx, 1);
    }

    if (removedPhoto?.publicId) {
      await deleteFromCloudOrLocal(removedPhoto.publicId);
    }

    syncLegacyImageFields(log);
    log.updatedAt = new Date();
    const updated = await log.save();

    res.json(normalizeLogResponse(updated));
  } catch (error) {
    console.error('Delete Skin Log Photo Error:', error.message);
    res.status(500).json({ message: 'Server error deleting photo' });
  }
};

// @desc    Upload progress photo separately
// @route   POST /photo
// @access  Private
const uploadPhoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload an image file' });
    }

    const uploadResult = await uploadToCloudOrLocal(req.file, req);

    res.status(201).json({
      imageUrl: uploadResult.url,
      imagePublicId: uploadResult.publicId,
      uploadedAt: new Date()
    });
  } catch (error) {
    console.error('Upload Photo Error:', error.message);
    res.status(500).json({ message: 'Server error uploading photo' });
  }
};

// @desc    Delete a skin log entry
// @route   DELETE /skinlog/:id
// @access  Private (Owner only)
const deleteSkinLog = async (req, res) => {
  try {
    const logId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(400).json({ message: 'Invalid journal entry ID' });
    }

    const log = await SkinLog.findById(logId);
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    if (log.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this journal entry' });
    }

    for (const p of log.photos || []) {
      if (p.publicId) await deleteFromCloudOrLocal(p.publicId);
    }
    if (log.imagePublicId) {
      await deleteFromCloudOrLocal(log.imagePublicId);
    }

    await SkinLog.deleteOne({ _id: logId });
    res.json({ message: 'Journal entry removed successfully', id: logId });
  } catch (error) {
    console.error('Delete Skin Log Error:', error.message);
    res.status(500).json({ message: 'Server error deleting skin log' });
  }
};

// @desc    Doctor views assigned patient's Skin Journal (read-only)
// @route   GET /skinlog/patient/:patientId
// @access  Private (Doctor only, assigned patients)
const getPatientSkinLogsForDoctor = async (req, res) => {
  try {
    const { patientId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({ message: 'Invalid patient ID' });
    }

    const assigned = await isDoctorAssignedToPatient(req.user.id, patientId);
    if (!assigned) {
      return res.status(403).json({ message: 'Not authorized: patient is not assigned to you' });
    }

    const logs = await SkinLog.find({ userId: patientId })
      .sort({ date: -1 })
      .limit(60);

    res.json(logs.map(normalizeLogResponse));
  } catch (error) {
    console.error('Doctor Get Patient Skin Logs Error:', error.message);
    res.status(500).json({ message: 'Server error fetching patient skin journal' });
  }
};

// @desc    Doctor adds a clinical observation to an assigned patient's SkinLog
// @route   POST /skinlog/:id/observation
// @access  Private (Doctor only, assigned patients)
const addDoctorObservation = async (req, res) => {
  try {
    const logId = req.params.id;
    const { note } = req.body;
    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(400).json({ message: 'Invalid journal entry ID' });
    }
    if (!note || !String(note).trim()) {
      return res.status(400).json({ message: 'Observation note is required' });
    }

    const log = await SkinLog.findById(logId);
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }

    const assigned = await isDoctorAssignedToPatient(req.user.id, log.userId);
    if (!assigned) {
      return res.status(403).json({ message: 'Not authorized: patient is not assigned to you' });
    }

    log.doctorObservations.push({
      doctorId: req.user.id,
      doctorName: req.user.name || 'Doctor',
      note: String(note).trim(),
      createdAt: new Date()
    });
    await log.save();

    res.status(201).json(normalizeLogResponse(log));
  } catch (error) {
    console.error('Add Doctor Observation Error:', error.message);
    res.status(500).json({ message: 'Server error saving doctor observation' });
  }
};

module.exports = {
  logSkin,
  updateSkinLog,
  getSkinLogs,
  getSkinLogById,
  deleteSkinLogPhoto,
  uploadPhoto,
  deleteSkinLog,
  getPatientSkinLogsForDoctor,
  addDoctorObservation
};
