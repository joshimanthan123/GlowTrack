const SkinLog = require('../models/SkinLog');
const { uploadToCloudOrLocal } = require('../middleware/uploadMiddleware');

// @desc    Log skin metrics and optional progress photo
// @route   POST /skinlog
// @access  Private
const logSkin = async (req, res) => {
  try {
    const { date, acne, oiliness, dryness, pigmentation, redness, notes } = req.body;

    if (!date) {
      return res.status(400).json({ message: 'Date is required (YYYY-MM-DD)' });
    }

    let imageUrl = '';
    let imagePublicId = '';

    // If file was uploaded with the request
    if (req.file) {
      const uploadResult = await uploadToCloudOrLocal(req.file, req);
      imageUrl = uploadResult.url;
      imagePublicId = uploadResult.publicId;
    } else if (req.body.imageUrl) {
      imageUrl = req.body.imageUrl;
      imagePublicId = req.body.imagePublicId || '';
    }

    // Check if entry exists for user and date
    let log = await SkinLog.findOne({ userId: req.user.id, date });

    if (log) {
      // Update
      log.acne = acne !== undefined ? Number(acne) : log.acne;
      log.oiliness = oiliness !== undefined ? Number(oiliness) : log.oiliness;
      log.dryness = dryness !== undefined ? Number(dryness) : log.dryness;
      log.pigmentation = pigmentation !== undefined ? Number(pigmentation) : log.pigmentation;
      log.redness = redness !== undefined ? Number(redness) : log.redness;
      log.notes = notes !== undefined ? notes : log.notes;
      if (imageUrl) {
        log.imageUrl = imageUrl;
        log.imagePublicId = imagePublicId;
      }
      const updatedLog = await log.save();
      return res.json(updatedLog);
    } else {
      // Create
      const newLog = await SkinLog.create({
        userId: req.user.id,
        date,
        acne: acne ? Number(acne) : 1,
        oiliness: oiliness ? Number(oiliness) : 1,
        dryness: dryness ? Number(dryness) : 1,
        pigmentation: pigmentation ? Number(pigmentation) : 1,
        redness: redness ? Number(redness) : 1,
        notes: notes || '',
        imageUrl,
        imagePublicId
      });
      return res.status(201).json(newLog);
    }
  } catch (error) {
    console.error('Log Skin Error:', error.message);
    res.status(500).json({ message: 'Server error saving skin log' });
  }
};

// @desc    Get skin logs (last 30 logs by default)
// @route   GET /skinlog
// @access  Private
const getSkinLogs = async (req, res) => {
  try {
    const logs = await SkinLog.find({ userId: req.user.id })
      .sort({ date: -1 })
      .limit(30);
    res.json(logs);
  } catch (error) {
    console.error('Get Skin Logs Error:', error.message);
    res.status(500).json({ message: 'Server error fetching skin logs' });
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

const mongoose = require('mongoose');

// @desc    Delete a skin log entry
// @route   DELETE /skinlog/:id
// @access  Private
const deleteSkinLog = async (req, res) => {
  try {
    const logId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.json({ message: 'Journal entry removed successfully', id: logId });
    }

    const log = await SkinLog.findOne({ _id: logId, userId: req.user.id });
    if (!log) {
      return res.status(404).json({ message: 'Journal entry not found' });
    }
    await SkinLog.deleteOne({ _id: logId });
    res.json({ message: 'Journal entry removed successfully', id: logId });
  } catch (error) {
    console.error('Delete Skin Log Error:', error.message);
    res.status(500).json({ message: 'Server error deleting skin log' });
  }
};

module.exports = {
  logSkin,
  getSkinLogs,
  uploadPhoto,
  deleteSkinLog
};
