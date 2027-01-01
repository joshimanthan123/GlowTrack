const Prescription = require('../models/Prescription');
const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineReminder = require('../models/MedicineReminder');
const MedicationIntake = require('../models/MedicationIntake');
const NotificationPreferences = require('../models/NotificationPreferences');
const Notification = require('../models/Notification');
const {
  normalizeTimezone,
  createSchedulesForPrescription,
  generateRemindersForSchedule,
  processDueReminders
} = require('../services/medicineReminderService');

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

// @desc    Get current user's notification preferences
// @route   GET /medicine-reminders/preferences
// @access  Private
const getPreferences = async (req, res) => {
  try {
    let prefs = await NotificationPreferences.findOne({ userId: req.user.id });
    if (!prefs) {
      prefs = await NotificationPreferences.create({ userId: req.user.id });
    }
    res.json(prefs);
  } catch (error) {
    console.error('Get Preferences Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving notification preferences' });
  }
};

// @desc    Update current user's notification preferences
// @route   PUT /medicine-reminders/preferences
// @access  Private
const updatePreferences = async (req, res) => {
  try {
    const {
      inAppEnabled,
      browserPushEnabled,
      emailEnabled,
      missedDoseAlertEnabled,
      missedGraceMinutes,
      snoozeDefaultMinutes,
      timezone,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
      soundEnabled,
      soundVolume,
      defaultSound,
      periodSounds
    } = req.body;

    const VALID_TONES = NotificationPreferences.VALID_ALARM_TONES || [
      'gentle_piano',
      'soft_bell',
      'nature_sound',
      'morning_birds',
      'digital_alarm'
    ];

    const update = {};
    if (typeof inAppEnabled === 'boolean') update.inAppEnabled = inAppEnabled;
    if (typeof browserPushEnabled === 'boolean') update.browserPushEnabled = browserPushEnabled;
    if (typeof emailEnabled === 'boolean') update.emailEnabled = emailEnabled;
    if (typeof missedDoseAlertEnabled === 'boolean') update.missedDoseAlertEnabled = missedDoseAlertEnabled;
    if (missedGraceMinutes !== undefined) {
      update.missedGraceMinutes = Math.min(180, Math.max(5, Number(missedGraceMinutes) || 30));
    }
    if (snoozeDefaultMinutes !== undefined) {
      update.snoozeDefaultMinutes = Math.min(120, Math.max(5, Number(snoozeDefaultMinutes) || 15));
    }
    if (timezone) update.timezone = normalizeTimezone(timezone);
    if (typeof quietHoursEnabled === 'boolean') update.quietHoursEnabled = quietHoursEnabled;
    if (quietHoursStart && HHMM_REGEX.test(quietHoursStart)) update.quietHoursStart = quietHoursStart;
    if (quietHoursEnd && HHMM_REGEX.test(quietHoursEnd)) update.quietHoursEnd = quietHoursEnd;

    if (typeof soundEnabled === 'boolean') update.soundEnabled = soundEnabled;
    if (soundVolume !== undefined && Number.isFinite(Number(soundVolume))) {
      update.soundVolume = Math.min(1, Math.max(0, Number(soundVolume)));
    }
    if (defaultSound && VALID_TONES.includes(defaultSound)) {
      update.defaultSound = defaultSound;
    }
    if (periodSounds && typeof periodSounds === 'object') {
      const existing = await NotificationPreferences.findOne({ userId: req.user.id }).lean();
      const merged = {
        morning: existing?.periodSounds?.morning || 'morning_birds',
        afternoon: existing?.periodSounds?.afternoon || 'soft_bell',
        evening: existing?.periodSounds?.evening || 'gentle_piano',
        night: existing?.periodSounds?.night || 'nature_sound'
      };
      for (const period of ['morning', 'afternoon', 'evening', 'night']) {
        if (periodSounds[period] && VALID_TONES.includes(periodSounds[period])) {
          merged[period] = periodSounds[period];
        }
      }
      update.periodSounds = merged;
    }

    const prefs = await NotificationPreferences.findOneAndUpdate(
      { userId: req.user.id },
      { $set: update },
      { new: true, upsert: true }
    );

    res.json(prefs);
  } catch (error) {
    console.error('Update Preferences Error:', error.message);
    res.status(500).json({ message: 'Server error updating notification preferences' });
  }
};

// @desc    Doctor sends timing selection request to patient for a prescription
// @route   POST /medicine-reminders/prescriptions/:prescriptionId/request-timing
// @access  Private (Doctor only)
const requestPatientTiming = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.prescriptionId);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    if (prescription.doctorId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to manage this prescription' });
    }
    if (prescription.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Only finalized prescriptions can request medicine timings' });
    }

    const hasPeriods = (prescription.items || []).some(
      (i) => Array.isArray(i.administrationPeriods) && i.administrationPeriods.length > 0
    );
    if (!hasPeriods) {
      return res.status(400).json({
        message: 'Prescription medicines must have administration periods (morning/afternoon/evening/night) assigned'
      });
    }

    const schedules = await createSchedulesForPrescription(prescription, { notifyPatient: true });
    res.status(201).json({
      message: 'Timing selection request sent to patient',
      schedules
    });
  } catch (error) {
    console.error('Request Timing Error:', error.message);
    res.status(500).json({ message: 'Server error requesting medicine timings' });
  }
};

// @desc    Get medicine schedules for current user (Patient or Doctor)
// @route   GET /medicine-reminders/schedules
// @access  Private
const getSchedules = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'patient') {
      query.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      query.doctorId = req.user.id;
    } else if (req.user.role !== 'developer') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (req.query.prescriptionId) {
      query.prescriptionId = req.query.prescriptionId;
    }
    if (req.query.status) {
      query.status = req.query.status;
    }

    const schedules = await MedicineSchedule.find(query)
      .populate('prescriptionId', 'prescriptionCode diagnosis status timingStatus createdAt')
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email')
      .sort({ createdAt: -1 });

    res.json(schedules);
  } catch (error) {
    console.error('Get Schedules Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving medicine schedules' });
  }
};

// @desc    Patient submits preferred reminder times for prescribed medicines
// @route   POST /medicine-reminders/prescriptions/:prescriptionId/submit-timings
// @access  Private (Patient only)
const submitPatientTimings = async (req, res) => {
  try {
    const { timezone = 'UTC', schedules: submittedSchedules } = req.body;
    const prescription = await Prescription.findById(req.params.prescriptionId);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    if (prescription.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update timings for this prescription' });
    }
    if (prescription.status !== 'FINALIZED') {
      return res.status(400).json({ message: 'Timings can only be submitted for active finalized prescriptions' });
    }
    if (!Array.isArray(submittedSchedules) || submittedSchedules.length === 0) {
      return res.status(400).json({ message: 'Schedule timings are required' });
    }

    const tz = normalizeTimezone(timezone);
    const updatedSchedules = [];

    for (const entry of submittedSchedules) {
      const schedule = await MedicineSchedule.findById(entry.scheduleId);
      if (!schedule || schedule.prescriptionId.toString() !== prescription._id.toString()) {
        return res.status(404).json({ message: 'Medicine schedule not found for this prescription' });
      }
      if (schedule.patientId.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to modify this schedule' });
      }
      if (!['AWAITING_PATIENT', 'REJECTED'].includes(schedule.status)) {
        return res.status(400).json({
          message: `Schedule for ${schedule.medicineName} is currently ${schedule.status} and cannot be edited`
        });
      }

      const slots = Array.isArray(entry.slots) ? entry.slots : [];
      const periodMap = new Map();
      for (const slot of slots) {
        const p = String(slot.period || '').toLowerCase();
        const t = String(slot.time || '').trim();
        if (!schedule.prescribedPeriods.includes(p)) {
          return res.status(400).json({
            message: `Period "${p}" is not prescribed for ${schedule.medicineName}`
          });
        }
        if (!HHMM_REGEX.test(t)) {
          return res.status(400).json({
            message: `Invalid time "${t}" for ${schedule.medicineName} (${p}). Use HH:mm format.`
          });
        }
        periodMap.set(p, t);
      }

      for (const reqPeriod of schedule.prescribedPeriods) {
        if (!periodMap.has(reqPeriod)) {
          return res.status(400).json({
            message: `Please select a time for ${reqPeriod} dose of ${schedule.medicineName}`
          });
        }
      }

      schedule.proposedSlots = schedule.prescribedPeriods.map((p) => ({
        period: p,
        time: periodMap.get(p)
      }));
      schedule.timezone = tz;
      schedule.status = 'PENDING_APPROVAL';
      schedule.doctorComment = '';
      await schedule.save();
      updatedSchedules.push(schedule);
    }

    prescription.timingStatus = 'AWAITING_DOCTOR_APPROVAL';
    await prescription.save();

    // Persist patient's timezone preference
    await NotificationPreferences.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { timezone: tz } },
      { upsert: true }
    );

    await Notification.create({
      userId: prescription.doctorId,
      title: 'Medicine Timing Approval Needed',
      message: `${req.user.name || 'Your patient'} submitted preferred medicine times for ${prescription.prescriptionCode || 'a prescription'}.`,
      type: 'TimingRequest',
      link: '/doctor/medicine-reminders'
    });

    res.json({
      message: 'Preferred medicine timings submitted for doctor approval',
      schedules: updatedSchedules
    });
  } catch (error) {
    console.error('Submit Timings Error:', error.message);
    res.status(500).json({ message: 'Server error submitting medicine timings' });
  }
};

// @desc    Doctor approves, modifies, or rejects a patient's proposed schedule
// @route   PATCH /medicine-reminders/schedules/:scheduleId/review
// @access  Private (Doctor only)
const reviewSchedule = async (req, res) => {
  try {
    const { decision, approvedSlots, comment = '', startDate = null } = req.body;
    const upperDecision = String(decision || '').toUpperCase();
    if (!['APPROVE', 'MODIFY', 'REJECT'].includes(upperDecision)) {
      return res.status(400).json({ message: 'Decision must be APPROVE, MODIFY, or REJECT' });
    }

    const schedule = await MedicineSchedule.findById(req.params.scheduleId);
    if (!schedule) {
      return res.status(404).json({ message: 'Medicine schedule not found' });
    }
    if (schedule.doctorId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the prescribing doctor can review this schedule' });
    }

    const prescription = await Prescription.findById(schedule.prescriptionId);
    if (!prescription || prescription.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Associated prescription is not active' });
    }

    if (upperDecision === 'REJECT') {
      schedule.status = 'REJECTED';
      schedule.doctorComment = String(comment || 'Please choose alternative times').trim();
      await schedule.save();

      prescription.timingStatus = 'REJECTED';
      await prescription.save();

      await Notification.create({
        userId: schedule.patientId,
        title: 'Medicine Schedule Needs Revision',
        message: `Your doctor requested new times for ${schedule.medicineName}: ${schedule.doctorComment}`,
        type: 'TimingRequest',
        link: '/medicine-reminders'
      });

      return res.json({ message: 'Schedule rejected; patient notified', schedule });
    }

    let finalSlots = schedule.proposedSlots;
    if (upperDecision === 'MODIFY' || (Array.isArray(approvedSlots) && approvedSlots.length > 0)) {
      if (!Array.isArray(approvedSlots) || approvedSlots.length === 0) {
        return res.status(400).json({ message: 'approvedSlots are required when modifying a schedule' });
      }
      const periodMap = new Map();
      for (const slot of approvedSlots) {
        const p = String(slot.period || '').toLowerCase();
        const t = String(slot.time || '').trim();
        if (!schedule.prescribedPeriods.includes(p)) {
          return res.status(400).json({ message: `Period "${p}" is not prescribed` });
        }
        if (!HHMM_REGEX.test(t)) {
          return res.status(400).json({ message: `Invalid time "${t}" for ${p}` });
        }
        periodMap.set(p, t);
      }
      for (const reqPeriod of schedule.prescribedPeriods) {
        if (!periodMap.has(reqPeriod)) {
          return res.status(400).json({ message: `Missing time for ${reqPeriod}` });
        }
      }
      finalSlots = schedule.prescribedPeriods.map((p) => ({
        period: p,
        time: periodMap.get(p)
      }));
    }

    if (!finalSlots || finalSlots.length === 0) {
      return res.status(400).json({ message: 'No proposed or approved time slots available' });
    }

    schedule.approvedSlots = finalSlots;
    schedule.status = 'ACTIVE';
    schedule.approvedAt = new Date();
    schedule.doctorComment = String(comment || '').trim();
    await schedule.save();

    const createdRemindersCount = await generateRemindersForSchedule(schedule, {
      startDateOverride: startDate
    });

    const openSchedules = await MedicineSchedule.countDocuments({
      prescriptionId: prescription._id,
      status: { $in: ['AWAITING_PATIENT', 'PENDING_APPROVAL', 'REJECTED'] }
    });

    if (openSchedules === 0) {
      prescription.timingStatus = 'APPROVED';
      prescription.timingApprovedAt = new Date();
      prescription.startDate = schedule.startDate;
      prescription.endDate = schedule.endDate;
      await prescription.save();
    }

    await Notification.create({
      userId: schedule.patientId,
      title: 'Medicine Reminders Activated',
      message: `Your schedule for ${schedule.medicineName} is approved! ${createdRemindersCount} reminder(s) scheduled.`,
      type: 'MedicineReminder',
      link: '/medicine-reminders'
    });

    res.json({
      message: `Schedule ${upperDecision === 'MODIFY' ? 'modified and approved' : 'approved'}`,
      schedule,
      createdRemindersCount
    });
  } catch (error) {
    console.error('Review Schedule Error:', error.message);
    res.status(500).json({ message: 'Server error reviewing medicine schedule' });
  }
};

// @desc    Patient retrieves their reminders and intake history
// @route   GET /medicine-reminders/my
// @access  Private (Patient only)
const getMyReminders = async (req, res) => {
  try {
    await processDueReminders();

    const query = { patientId: req.user.id };
    if (req.query.prescriptionId) {
      query.prescriptionId = req.query.prescriptionId;
    }
    if (req.query.status && req.query.status !== 'ALL') {
      query.status = req.query.status;
    }
    if (req.query.dueOnly === 'true') {
      query.status = 'NOTIFIED';
    }

    const [reminders, intakes, preferences] = await Promise.all([
      MedicineReminder.find(query).sort({ scheduledAt: 1 }).limit(200),
      MedicationIntake.find({ patientId: req.user.id }).sort({ recordedAt: -1 }).limit(100),
      NotificationPreferences.findOne({ userId: req.user.id })
    ]);

    res.json({ reminders, intakes, preferences });
  } catch (error) {
    console.error('Get My Reminders Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving medicine reminders' });
  }
};

// @desc    Patient marks reminder as TAKEN, SKIPPED, or SNOOZED
// @route   POST /medicine-reminders/:reminderId/action
// @access  Private (Patient only)
const recordReminderAction = async (req, res) => {
  try {
    const { action, snoozeMinutes, notes = '' } = req.body;
    const upperAction = String(action || '').toUpperCase();
    if (!['TAKEN', 'SKIPPED', 'SNOOZED', 'DISMISSED'].includes(upperAction)) {
      return res.status(400).json({ message: 'Action must be TAKEN, SKIPPED, SNOOZED, or DISMISSED' });
    }

    const reminder = await MedicineReminder.findById(req.params.reminderId);
    if (!reminder) {
      return res.status(404).json({ message: 'Medicine reminder not found' });
    }
    if (reminder.patientId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this reminder' });
    }
    if (reminder.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Cancelled reminders cannot be updated' });
    }

    const now = new Date();
    if (upperAction === 'SNOOZED') {
      const prefs = await NotificationPreferences.findOne({ userId: req.user.id }).lean();
      const mins = Math.min(120, Math.max(5, Number(snoozeMinutes) || prefs?.snoozeDefaultMinutes || 15));
      reminder.status = 'SNOOZED';
      reminder.snoozedUntil = new Date(now.getTime() + mins * 60000);
      reminder.missedNotifiedAt = null;
      reminder.actionAt = now;
    } else {
      reminder.status = upperAction;
      reminder.actionAt = now;
    }
    await reminder.save();

    const intake = await MedicationIntake.create({
      reminderId: reminder._id,
      scheduleId: reminder.scheduleId,
      prescriptionId: reminder.prescriptionId,
      patientId: reminder.patientId,
      doctorId: reminder.doctorId,
      medicineName: reminder.medicineName,
      dosage: reminder.dosage,
      scheduledAt: reminder.scheduledAt,
      action: upperAction,
      recordedAt: now,
      notes: String(notes || '').trim()
    });

    res.json({
      message: `Medicine marked as ${upperAction.toLowerCase()}`,
      reminder,
      intake
    });
  } catch (error) {
    console.error('Record Reminder Action Error:', error.message);
    res.status(500).json({ message: 'Server error recording medication action' });
  }
};

// @desc    Doctor adherence & reminder monitoring dashboard
// @route   GET /medicine-reminders/doctor/monitoring
// @access  Private (Doctor only)
const getDoctorMonitoring = async (req, res) => {
  try {
    await processDueReminders();

    const doctorId = req.user.id;
    const [activePrescriptionsCount, schedules, reminders, recentHistory] = await Promise.all([
      Prescription.countDocuments({ doctorId, status: 'FINALIZED', timingStatus: { $in: ['APPROVED', 'AWAITING_PATIENT', 'AWAITING_DOCTOR_APPROVAL'] } }),
      MedicineSchedule.find({ doctorId })
        .populate('patientId', 'name email')
        .populate('prescriptionId', 'prescriptionCode diagnosis status timingStatus')
        .sort({ createdAt: -1 }),
      MedicineReminder.find({ doctorId }).lean(),
      MedicationIntake.find({ doctorId })
        .populate('patientId', 'name email')
        .sort({ recordedAt: -1 })
        .limit(100)
    ]);

    const pendingApprovals = schedules.filter((s) => s.status === 'PENDING_APPROVAL');
    const activeSchedules = schedules.filter((s) => ['ACTIVE', 'COMPLETED'].includes(s.status));

    const takenCount = reminders.filter((r) => r.status === 'TAKEN').length;
    const missedCount = reminders.filter((r) => r.status === 'MISSED').length;
    const skippedCount = reminders.filter((r) => r.status === 'SKIPPED').length;
    const resolvedTotal = takenCount + missedCount + skippedCount;
    const adherencePercent = resolvedTotal > 0 ? Math.round((takenCount / resolvedTotal) * 100) : 100;

    const scheduleAdherence = activeSchedules.map((sched) => {
      const schedRems = reminders.filter((r) => r.scheduleId.toString() === sched._id.toString());
      const sTaken = schedRems.filter((r) => r.status === 'TAKEN').length;
      const sMissed = schedRems.filter((r) => r.status === 'MISSED').length;
      const sSkipped = schedRems.filter((r) => r.status === 'SKIPPED').length;
      const sResolved = sTaken + sMissed + sSkipped;
      return {
        ...sched.toObject(),
        stats: {
          total: schedRems.length,
          taken: sTaken,
          missed: sMissed,
          skipped: sSkipped,
          adherencePercent: sResolved > 0 ? Math.round((sTaken / sResolved) * 100) : 100
        }
      };
    });

    res.json({
      summary: {
        activePrescriptionsCount,
        pendingApprovalsCount: pendingApprovals.length,
        totalReminders: reminders.length,
        takenCount,
        missedCount,
        skippedCount,
        adherencePercent
      },
      pendingApprovals,
      activeSchedules: scheduleAdherence,
      recentHistory
    });
  } catch (error) {
    console.error('Doctor Monitoring Error:', error.message);
    res.status(500).json({ message: 'Server error loading doctor monitoring dashboard' });
  }
};

// @desc    Trigger due & missed reminder processing
// @route   POST /medicine-reminders/process-due
// @access  Private
const triggerProcessDue = async (req, res) => {
  try {
    const now = req.body?.now ? new Date(req.body.now) : new Date();
    const result = await processDueReminders({ now });
    res.json(result);
  } catch (error) {
    console.error('Process Due Error:', error.message);
    res.status(500).json({ message: 'Server error processing due reminders' });
  }
};

module.exports = {
  getPreferences,
  updatePreferences,
  requestPatientTiming,
  getSchedules,
  submitPatientTimings,
  reviewSchedule,
  getMyReminders,
  recordReminderAction,
  getDoctorMonitoring,
  triggerProcessDue
};
