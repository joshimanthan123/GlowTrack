const Prescription = require('../models/Prescription');
const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineReminder = require('../models/MedicineReminder');
const MedicationIntake = require('../models/MedicationIntake');
const NotificationPreferences = require('../models/NotificationPreferences');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('./emailService');

const VALID_PERIODS = ['morning', 'afternoon', 'evening', 'night'];

const parseDurationDays = (durationStr = '', explicitDays = null) => {
  if (explicitDays !== null && explicitDays !== undefined) {
    const num = Number(explicitDays);
    if (Number.isFinite(num) && num >= 1) {
      return Math.min(180, Math.round(num));
    }
  }
  const str = String(durationStr || '').trim().toLowerCase();
  if (!str) return 7;
  const match = str.match(/(\d+)\s*(day|days|d|week|weeks|w|month|months|m)?/);
  if (!match) return 7;
  const val = parseInt(match[1], 10);
  if (!Number.isFinite(val) || val < 1) return 7;
  const unit = match[2] || 'd';
  if (unit.startsWith('w')) return Math.min(180, val * 7);
  if (unit.startsWith('m')) return Math.min(180, val * 30);
  return Math.min(180, val);
};

const normalizeTimezone = (tz) => {
  if (!tz || typeof tz !== 'string') return 'UTC';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
};

const getLocalDateStr = (date, timeZone = 'UTC') => {
  const tz = normalizeTimezone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const map = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });
  return `${map.year}-${map.month}-${map.day}`;
};

const addDaysToDateStr = (dateStr, days) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

const zonedTimeToUtc = (dateStr, timeStr, timeZone = 'UTC') => {
  const tz = normalizeTimezone(timeZone);
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Initial UTC guess
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  if (tz === 'UTC') return utcGuess;

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(utcGuess);

  const map = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });

  const tzHour = Number(map.hour) === 24 ? 0 : Number(map.hour);
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    tzHour,
    Number(map.minute),
    Number(map.second)
  );
  const offsetMs = asUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
};

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const createSchedulesForPrescription = async (prescription, { notifyPatient = true, rawItems = [] } = {}) => {
  if (!prescription || prescription.status !== 'FINALIZED') {
    return [];
  }

  const itemsWithPeriods = (prescription.items || []).filter(
    (item) => Array.isArray(item.administrationPeriods) && item.administrationPeriods.length > 0
  );

  if (itemsWithPeriods.length === 0) {
    return [];
  }

  // Cancel any prior unapproved schedules for this prescription if amended
  await MedicineSchedule.updateMany(
    {
      prescriptionId: prescription._id,
      status: { $in: ['AWAITING_PATIENT', 'PENDING_APPROVAL', 'REJECTED'] }
    },
    { $set: { status: 'CANCELLED' } }
  );

  const prefs = await NotificationPreferences.findOne({ userId: prescription.patientId }).lean();
  const tz = normalizeTimezone(prefs?.timezone || 'UTC');

  const created = [];
  let allDoctorConfigured = true;

  for (let idx = 0; idx < itemsWithPeriods.length; idx += 1) {
    const item = itemsWithPeriods[idx];
    const periods = item.administrationPeriods.filter((p) => VALID_PERIODS.includes(p));
    if (!periods.length) continue;

    // Check if doctor provided pre-configured reminderSlots in rawItems
    const rawMatch = (Array.isArray(rawItems) ? rawItems : []).find(
      (r) =>
        r &&
        String(r.medicineName || '').trim().toLowerCase() === String(item.medicineName || '').trim().toLowerCase()
    );
    const rawSlots = Array.isArray(rawMatch?.reminderSlots) ? rawMatch.reminderSlots : [];
    const slotMap = new Map();
    for (const s of rawSlots) {
      const p = String(s?.period || '').toLowerCase();
      const t = String(s?.time || '').trim();
      if (periods.includes(p) && HHMM_REGEX.test(t)) {
        slotMap.set(p, t);
      }
    }
    const hasAllDoctorSlots = periods.every((p) => slotMap.has(p));
    const configuredSlots = hasAllDoctorSlots
      ? periods.map((p) => ({ period: p, time: slotMap.get(p) }))
      : [];

    if (!hasAllDoctorSlots) {
      allDoctorConfigured = false;
    }

    const durationDays = parseDurationDays(item.duration, item.durationDays);
    const schedule = await MedicineSchedule.create({
      prescriptionId: prescription._id,
      prescriptionItemId: item._id,
      patientId: prescription.patientId,
      doctorId: prescription.doctorId,
      medicineName: item.medicineName,
      dosage: item.dosage || '',
      frequency: item.frequency || '',
      durationDays,
      instructions: item.instructions || '',
      prescribedPeriods: periods,
      proposedSlots: configuredSlots,
      approvedSlots: configuredSlots,
      timezone: normalizeTimezone(rawMatch?.timezone || tz),
      status: hasAllDoctorSlots ? 'ACTIVE' : 'AWAITING_PATIENT',
      approvedAt: hasAllDoctorSlots ? new Date() : null,
      changeHistory: hasAllDoctorSlots
        ? [{
            changedBy: prescription.doctorId,
            changedByRole: 'doctor',
            changeType: 'CREATED',
            previousSlots: [],
            newSlots: configuredSlots,
            timezone: normalizeTimezone(rawMatch?.timezone || tz),
            reason: 'Doctor configured initial reminder schedule'
          }]
        : []
    });

    if (hasAllDoctorSlots) {
      await generateRemindersForSchedule(schedule);
    }
    created.push(schedule);
  }

  if (created.length > 0) {
    if (allDoctorConfigured) {
      prescription.timingStatus = 'APPROVED';
      prescription.timingApprovedAt = new Date();
      prescription.startDate = created[0].startDate;
      prescription.endDate = created[0].endDate;
    } else {
      prescription.timingStatus = 'AWAITING_PATIENT';
      prescription.timingRequestedAt = new Date();
    }
    await prescription.save();

    if (notifyPatient) {
      await Notification.create({
        userId: prescription.patientId,
        title: allDoctorConfigured ? 'Medicine Reminders Scheduled' : 'Select Your Medicine Reminder Times',
        message: allDoctorConfigured
          ? `Your doctor scheduled reminders for ${created.length} medicine(s) (${prescription.prescriptionCode || 'New Rx'}). You can adjust your preferred reminder times anytime.`
          : `Your doctor prescribed ${created.length} medicine(s) (${prescription.prescriptionCode || 'New Rx'}). Please choose your preferred daily reminder times.`,
        type: allDoctorConfigured ? 'MedicineReminder' : 'TimingRequest',
        link: '/medicine-reminders'
      });
    }
  }

  return created;
};

const generateRemindersForSchedule = async (schedule, { startDateOverride = null } = {}) => {
  const tz = normalizeTimezone(schedule.timezone || 'UTC');
  const startBase = startDateOverride ? new Date(startDateOverride) : (schedule.startDate || new Date());
  const startLocalDate = getLocalDateStr(startBase, tz);
  const days = Math.max(1, Number(schedule.durationDays) || 7);

  const slots = Array.isArray(schedule.approvedSlots) && schedule.approvedSlots.length > 0
    ? schedule.approvedSlots
    : schedule.proposedSlots;

  if (!slots || slots.length === 0) return 0;

  const ops = [];
  let maxScheduledAt = startBase;

  for (let dayOffset = 0; dayOffset < days; dayOffset += 1) {
    const localDate = addDaysToDateStr(startLocalDate, dayOffset);
    for (const slot of slots) {
      const scheduledAt = zonedTimeToUtc(localDate, slot.time, tz);
      if (scheduledAt > maxScheduledAt) maxScheduledAt = scheduledAt;

      const dedupeKey = `${schedule._id}_${slot.period}_${localDate}`;
      ops.push({
        updateOne: {
          filter: { dedupeKey },
          update: {
            $setOnInsert: {
              scheduleId: schedule._id,
              prescriptionId: schedule.prescriptionId,
              patientId: schedule.patientId,
              doctorId: schedule.doctorId,
              medicineName: schedule.medicineName,
              dosage: schedule.dosage || '',
              instructions: schedule.instructions || '',
              period: slot.period,
              scheduledTimeLabel: slot.time,
              timezone: tz,
              scheduledAt,
              status: 'PENDING',
              dedupeKey
            }
          },
          upsert: true
        }
      });
    }
  }

  if (ops.length > 0) {
    await MedicineReminder.bulkWrite(ops, { ordered: false });
  }

  schedule.startDate = startBase;
  schedule.endDate = maxScheduledAt;
  await schedule.save();

  return ops.length;
};

const regenerateFutureRemindersForSchedule = async (schedule) => {
  const now = new Date();
  // Remove future PENDING/SNOOZED reminders so they are regenerated with new times; keep past history intact
  await MedicineReminder.deleteMany({
    scheduleId: schedule._id,
    status: { $in: ['PENDING', 'SNOOZED'] },
    scheduledAt: { $gte: now }
  });

  if (schedule.isPaused || schedule.status !== 'ACTIVE') {
    return 0;
  }

  const tz = normalizeTimezone(schedule.timezone || 'UTC');
  const todayLocalStr = getLocalDateStr(now, tz);
  const startBase = schedule.startDate || now;
  const endDate = schedule.endDate || new Date(startBase.getTime() + (schedule.durationDays || 7) * 86400000);
  const endLocalStr = getLocalDateStr(endDate, tz);

  const slots = Array.isArray(schedule.approvedSlots) && schedule.approvedSlots.length > 0
    ? schedule.approvedSlots
    : schedule.proposedSlots;

  if (!slots || slots.length === 0) return 0;

  const ops = [];
  const totalDays = Math.max(1, Number(schedule.durationDays) || 7);
  for (let dayOffset = 0; dayOffset < totalDays; dayOffset += 1) {
    const localDate = addDaysToDateStr(todayLocalStr, dayOffset);
    if (localDate > endLocalStr && dayOffset > 0) break;

    for (const slot of slots) {
      const scheduledAt = zonedTimeToUtc(localDate, slot.time, tz);
      if (scheduledAt < now) continue;

      const dedupeKey = `${schedule._id}_${slot.period}_${localDate}_${slot.time}`;
      ops.push({
        updateOne: {
          filter: { dedupeKey },
          update: {
            $setOnInsert: {
              scheduleId: schedule._id,
              prescriptionId: schedule.prescriptionId,
              patientId: schedule.patientId,
              doctorId: schedule.doctorId,
              medicineName: schedule.medicineName,
              dosage: schedule.dosage || '',
              instructions: schedule.instructions || '',
              period: slot.period,
              scheduledTimeLabel: slot.time,
              timezone: tz,
              scheduledAt,
              status: 'PENDING',
              dedupeKey
            }
          },
          upsert: true
        }
      });
    }
  }

  if (ops.length > 0) {
    await MedicineReminder.bulkWrite(ops, { ordered: false });
  }
  return ops.length;
};

const cancelSchedulesForPrescription = async (prescriptionId) => {
  await Promise.all([
    MedicineSchedule.updateMany(
      { prescriptionId, status: { $nin: ['COMPLETED', 'CANCELLED'] } },
      { $set: { status: 'CANCELLED' } }
    ),
    MedicineReminder.updateMany(
      { prescriptionId, status: { $in: ['PENDING', 'NOTIFIED', 'SNOOZED'] } },
      { $set: { status: 'CANCELLED' } }
    )
  ]);

  await Prescription.findByIdAndUpdate(prescriptionId, {
    $set: { timingStatus: 'CANCELLED' }
  });
};

const isWithinQuietHours = (now, prefs, timeZone) => {
  if (!prefs || !prefs.quietHoursEnabled) return false;
  const tz = normalizeTimezone(timeZone || prefs.timezone || 'UTC');
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit'
  }).format(now);
  const currentHHMM = parts;
  const start = prefs.quietHoursStart || '22:00';
  const end = prefs.quietHoursEnd || '07:00';
  if (start <= end) {
    return currentHHMM >= start && currentHHMM < end;
  }
  return currentHHMM >= start || currentHHMM < end;
};

const processDueReminders = async ({ now = new Date() } = {}) => {
  let notifiedCount = 0;
  let missedCount = 0;
  let completedCount = 0;

  // 1. Trigger due PENDING or SNOOZED reminders (skip paused schedules)
  const pausedSchedules = await MedicineSchedule.find({ isPaused: true }).select('_id').lean();
  const pausedScheduleIds = pausedSchedules.map((s) => s._id);

  const dueCandidates = await MedicineReminder.find({
    ...(pausedScheduleIds.length > 0 ? { scheduleId: { $nin: pausedScheduleIds } } : {}),
    $or: [
      { status: 'PENDING', scheduledAt: { $lte: now } },
      { status: 'SNOOZED', snoozedUntil: { $lte: now } }
    ]
  }).limit(100);

  for (const candidate of dueCandidates) {
    const claimed = await MedicineReminder.findOneAndUpdate(
      { _id: candidate._id, status: candidate.status },
      { $set: { status: 'NOTIFIED', notifiedAt: now } },
      { new: true }
    );
    if (!claimed) continue;

    notifiedCount += 1;
    const prefs = await NotificationPreferences.findOne({ userId: claimed.patientId }).lean();
    const inQuiet = isWithinQuietHours(now, prefs, claimed.timezone);

    if (!inQuiet && (!prefs || prefs.inAppEnabled !== false)) {
      await Notification.create({
        userId: claimed.patientId,
        title: `Medicine Reminder: ${claimed.medicineName}`,
        message: `Time to take ${claimed.medicineName}${claimed.dosage ? ` (${claimed.dosage})` : ''} — ${claimed.period} dose (${claimed.scheduledTimeLabel}). ${claimed.instructions || ''}`.trim(),
        type: 'MedicineReminder',
        link: '/medicine-reminders'
      });
    }

    if (!inQuiet && prefs?.emailEnabled) {
      const patient = await User.findById(claimed.patientId).select('email name').lean();
      if (patient?.email) {
        sendEmail({
          to: patient.email,
          subject: `GlowTrack Medicine Reminder: ${claimed.medicineName}`,
          html: `<p>Hi ${patient.name || 'Patient'},</p><p>It is time for your <strong>${claimed.period}</strong> dose of <strong>${claimed.medicineName}</strong>${claimed.dosage ? ` (${claimed.dosage})` : ''} scheduled for <strong>${claimed.scheduledTimeLabel}</strong>.</p>${claimed.instructions ? `<p>Instructions: ${claimed.instructions}</p>` : ''}`,
          text: `Medicine Reminder: ${claimed.medicineName} (${claimed.dosage || ''}) at ${claimed.scheduledTimeLabel}. ${claimed.instructions || ''}`,
          template: 'medicine_reminder',
          eventKey: `med_rem_${claimed._id}`,
          metadata: { reminderId: claimed._id.toString() }
        }).catch(() => {});
      }
    }
  }

  // 2. Mark overdue NOTIFIED reminders as MISSED
  const notifiedReminders = await MedicineReminder.find({
    status: 'NOTIFIED',
    missedNotifiedAt: null
  }).limit(100);

  for (const rem of notifiedReminders) {
    const prefs = await NotificationPreferences.findOne({ userId: rem.patientId }).lean();
    const graceMin = prefs?.missedGraceMinutes || 30;
    const refTime = rem.snoozedUntil && rem.snoozedUntil > rem.scheduledAt ? rem.snoozedUntil : rem.scheduledAt;
    if (now.getTime() - refTime.getTime() < graceMin * 60000) continue;

    const claimedMissed = await MedicineReminder.findOneAndUpdate(
      { _id: rem._id, status: 'NOTIFIED' },
      { $set: { status: 'MISSED', missedNotifiedAt: now, actionAt: now } },
      { new: true }
    );
    if (!claimedMissed) continue;

    missedCount += 1;
    await MedicationIntake.create({
      reminderId: claimedMissed._id,
      scheduleId: claimedMissed.scheduleId,
      prescriptionId: claimedMissed.prescriptionId,
      patientId: claimedMissed.patientId,
      doctorId: claimedMissed.doctorId,
      medicineName: claimedMissed.medicineName,
      dosage: claimedMissed.dosage,
      scheduledAt: claimedMissed.scheduledAt,
      action: 'MISSED',
      recordedAt: now,
      notes: `Automatically marked missed after ${graceMin} min grace window`
    });

    if (!prefs || prefs.missedDoseAlertEnabled !== false) {
      await Notification.create({
        userId: claimedMissed.patientId,
        title: `Missed Dose Alert: ${claimedMissed.medicineName}`,
        message: `You missed your ${claimedMissed.period} dose of ${claimedMissed.medicineName} scheduled at ${claimedMissed.scheduledTimeLabel}.`,
        type: 'MissedDose',
        link: '/medicine-reminders'
      });
    }
  }

  // 3. Complete schedules whose duration has ended and have no open reminders
  const activeSchedules = await MedicineSchedule.find({
    status: 'ACTIVE',
    endDate: { $lte: now }
  }).limit(100);

  for (const sched of activeSchedules) {
    const openCount = await MedicineReminder.countDocuments({
      scheduleId: sched._id,
      status: { $in: ['PENDING', 'NOTIFIED', 'SNOOZED'] }
    });
    if (openCount === 0) {
      sched.status = 'COMPLETED';
      await sched.save();
      completedCount += 1;

      const remainingActive = await MedicineSchedule.countDocuments({
        prescriptionId: sched.prescriptionId,
        status: { $in: ['AWAITING_PATIENT', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE'] }
      });
      if (remainingActive === 0) {
        await Prescription.findByIdAndUpdate(sched.prescriptionId, {
          $set: { timingStatus: 'COMPLETED' }
        });
      }
    }
  }

  return { notifiedCount, missedCount, completedCount };
};

module.exports = {
  VALID_PERIODS,
  parseDurationDays,
  normalizeTimezone,
  getLocalDateStr,
  zonedTimeToUtc,
  createSchedulesForPrescription,
  generateRemindersForSchedule,
  regenerateFutureRemindersForSchedule,
  cancelSchedulesForPrescription,
  processDueReminders
};
