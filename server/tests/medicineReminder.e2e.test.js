require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const MedicineSchedule = require('../models/MedicineSchedule');
const MedicineReminder = require('../models/MedicineReminder');
const MedicationIntake = require('../models/MedicationIntake');
const NotificationPreferences = require('../models/NotificationPreferences');
const Notification = require('../models/Notification');
const PharmacyAuditLog = require('../models/PharmacyAuditLog');

const run = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const req = async (method, path, body = null, token = null) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    return { status: res.status, data };
  };

  const ts = Date.now();
  const createdUserIds = [];
  const createdRxIds = [];

  try {
    console.log('--- Running GlowTrack Smart Medicine Reminder E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [doctor1, doctor2, patient1, patient2] = await User.create([
      { name: 'Rem Doctor 1', email: `rem_doc1_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Rem Doctor 2', email: `rem_doc2_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Rem Patient 1', email: `rem_pat1_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Rem Patient 2', email: `rem_pat2_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(doctor1._id, doctor2._id, patient1._id, patient2._id);

    const doc1Token = (await req('POST', '/login', { email: doctor1.email, password: 'TestPass123!' })).data.token;
    const doc2Token = (await req('POST', '/login', { email: doctor2.email, password: 'TestPass123!' })).data.token;
    const pat1Token = (await req('POST', '/login', { email: patient1.email, password: 'TestPass123!' })).data.token;
    const pat2Token = (await req('POST', '/login', { email: patient2.email, password: 'TestPass123!' })).data.token;

    // 1. Doctor creates a finalized prescription with 2 medicines and periods
    const rxRes = await req('POST', '/prescription', {
      patientId: patient1._id,
      diagnosis: 'Acne Vulgaris',
      treatment: 'Topical + Oral Regimen',
      status: 'FINALIZED',
      items: [
        {
          medicineName: 'Doxycycline 100mg',
          dosage: '100mg',
          frequency: 'Twice Daily',
          duration: '3 days',
          quantity: 6,
          instructions: 'Take with water after food',
          administrationPeriods: ['morning', 'night']
        },
        {
          medicineName: 'Adapalene Gel 0.1%',
          dosage: 'Pea-sized',
          frequency: 'Once Daily',
          duration: '2 days',
          quantity: 1,
          instructions: 'Apply thin layer',
          administrationPeriods: ['evening']
        }
      ]
    }, doc1Token);

    assert.strictEqual(rxRes.status, 201, `Create Rx failed: ${JSON.stringify(rxRes.data)}`);
    const rxId = rxRes.data._id;
    createdRxIds.push(rxId);
    assert.strictEqual(rxRes.data.timingStatus, 'AWAITING_PATIENT');
    console.log('PASS 1: Doctor created prescription & timing request sent to patient');

    // Patient fetches schedules
    const patSchedRes = await req('GET', `/medicine-reminders/schedules?prescriptionId=${rxId}`, null, pat1Token);
    assert.strictEqual(patSchedRes.status, 200);
    assert.strictEqual(patSchedRes.data.length, 2);
    const sched1 = patSchedRes.data.find((s) => s.medicineName === 'Doxycycline 100mg');
    const sched2 = patSchedRes.data.find((s) => s.medicineName === 'Adapalene Gel 0.1%');
    assert.ok(sched1 && sched2);

    // RBAC & Validation checks
    const unauthSubmit = await req('POST', `/medicine-reminders/prescriptions/${rxId}/submit-timings`, {
      timezone: 'Asia/Kolkata',
      schedules: [{ scheduleId: sched1._id, slots: [{ period: 'morning', time: '08:00' }, { period: 'night', time: '21:00' }] }]
    }, pat2Token);
    assert.strictEqual(unauthSubmit.status, 403, 'Other patient must be blocked');

    const badPeriodSubmit = await req('POST', `/medicine-reminders/prescriptions/${rxId}/submit-timings`, {
      timezone: 'Asia/Kolkata',
      schedules: [{ scheduleId: sched2._id, slots: [{ period: 'morning', time: '08:00' }] }]
    }, pat1Token);
    assert.strictEqual(badPeriodSubmit.status, 400, 'Unprescribed period must be rejected');

    // 2. Patient submits preferred timings
    const submitRes = await req('POST', `/medicine-reminders/prescriptions/${rxId}/submit-timings`, {
      timezone: 'Asia/Kolkata',
      schedules: [
        { scheduleId: sched1._id, slots: [{ period: 'morning', time: '08:30' }, { period: 'night', time: '21:30' }] },
        { scheduleId: sched2._id, slots: [{ period: 'evening', time: '19:00' }] }
      ]
    }, pat1Token);
    assert.strictEqual(submitRes.status, 200, `Submit timings failed: ${JSON.stringify(submitRes.data)}`);
    console.log('PASS 2: Patient submitted preferred timings with RBAC & period validation');

    // RBAC: Other doctor cannot approve
    const unauthApprove = await req('PATCH', `/medicine-reminders/schedules/${sched1._id}/review`, {
      decision: 'APPROVE'
    }, doc2Token);
    assert.strictEqual(unauthApprove.status, 403);

    // 3. Doctor approves sched1 and modifies+approves sched2 (starting 2 days ago so some reminders are due now)
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const app1 = await req('PATCH', `/medicine-reminders/schedules/${sched1._id}/review`, {
      decision: 'APPROVE',
      startDate: twoDaysAgo
    }, doc1Token);
    assert.strictEqual(app1.status, 200);
    assert.strictEqual(app1.data.createdRemindersCount, 6); // 3 days * 2 periods

    const app2 = await req('PATCH', `/medicine-reminders/schedules/${sched2._id}/review`, {
      decision: 'MODIFY',
      approvedSlots: [{ period: 'evening', time: '19:30' }],
      comment: 'Shifted to 7:30 PM',
      startDate: twoDaysAgo
    }, doc1Token);
    assert.strictEqual(app2.status, 200);
    assert.strictEqual(app2.data.createdRemindersCount, 2); // 2 days * 1 period
    console.log('PASS 3: Doctor approved & modified schedules; automatic reminders generated without duplicates');

    // 4. Process due reminders & verify notifications
    const proc1 = await req('POST', '/medicine-reminders/process-due', {}, doc1Token);
    assert.strictEqual(proc1.status, 200);
    assert.ok(proc1.data.notifiedCount > 0, 'Due reminders should be notified');

    // Re-running process-due immediately should NOT duplicate notifications
    const proc2 = await req('POST', '/medicine-reminders/process-due', {}, doc1Token);
    assert.strictEqual(proc2.data.notifiedCount, 0, 'Duplicate notifications must not occur');
    console.log('PASS 4: Due reminders notified without duplicate alerts');

    // 5. Patient marks one reminder TAKEN, one SKIPPED, one SNOOZED
    const myRemsRes = await req('GET', `/medicine-reminders/my?prescriptionId=${rxId}`, null, pat1Token);
    assert.strictEqual(myRemsRes.status, 200);
    const rems = myRemsRes.data.reminders;
    assert.strictEqual(rems.length, 8);

    const takenRes = await req('POST', `/medicine-reminders/${rems[0]._id}/action`, { action: 'TAKEN' }, pat1Token);
    assert.strictEqual(takenRes.status, 200);
    assert.strictEqual(takenRes.data.reminder.status, 'TAKEN');
    assert.ok(takenRes.data.reminder.actionAt);

    const skipRes = await req('POST', `/medicine-reminders/${rems[1]._id}/action`, { action: 'SKIPPED' }, pat1Token);
    assert.strictEqual(skipRes.status, 200);
    assert.strictEqual(skipRes.data.reminder.status, 'SKIPPED');

    const snoozeRes = await req('POST', `/medicine-reminders/${rems[2]._id}/action`, {
      action: 'SNOOZED',
      snoozeMinutes: 15
    }, pat1Token);
    assert.strictEqual(snoozeRes.status, 200);
    assert.strictEqual(snoozeRes.data.reminder.status, 'SNOOZED');
    assert.ok(snoozeRes.data.reminder.snoozedUntil);

    const dismissRes = await req('POST', `/medicine-reminders/${rems[3]._id}/action`, {
      action: 'DISMISSED'
    }, pat1Token);
    assert.strictEqual(dismissRes.status, 200);
    assert.strictEqual(dismissRes.data.reminder.status, 'DISMISSED');
    console.log('PASS 5 & 6: Patient marked medicine Taken, Skipped, Snoozed, and Dismissed');

    // Sound preferences persistence check
    const soundPrefRes = await req('PUT', '/medicine-reminders/preferences', {
      soundEnabled: true,
      soundVolume: 0.85,
      defaultSound: 'gentle_piano',
      periodSounds: {
        morning: 'morning_birds',
        afternoon: 'soft_bell',
        evening: 'gentle_piano',
        night: 'nature_sound'
      }
    }, pat1Token);
    assert.strictEqual(soundPrefRes.status, 200);
    assert.strictEqual(soundPrefRes.data.soundEnabled, true);
    assert.strictEqual(soundPrefRes.data.soundVolume, 0.85);
    assert.strictEqual(soundPrefRes.data.defaultSound, 'gentle_piano');
    assert.strictEqual(soundPrefRes.data.periodSounds.morning, 'morning_birds');
    assert.strictEqual(soundPrefRes.data.periodSounds.night, 'nature_sound');
    console.log('PASS Sound Preferences: Per-period alarm tones & volume persisted in MongoDB');

    // 7. Missed dose & duration completion when time advances 5 days into the future
    const fiveDaysLater = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const firstFuture = await req('POST', '/medicine-reminders/process-due', { now: fiveDaysLater }, doc1Token);
    const futureProc = await req('POST', '/medicine-reminders/process-due', {
      now: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString()
    }, doc1Token);
    assert.ok(
      firstFuture.data.missedCount + futureProc.data.missedCount > 0,
      'Overdue reminders must be marked missed'
    );
    assert.ok(
      firstFuture.data.completedCount + futureProc.data.completedCount > 0,
      'Expired schedules must be marked completed'
    );

    const schedAfter = await MedicineSchedule.findById(sched2._id);
    assert.strictEqual(schedAfter.status, 'COMPLETED', 'Schedule must complete after duration ends');
    console.log('PASS 7: Missed dose detection & duration completion verified');

    // 8. Doctor monitoring dashboard
    const monRes = await req('GET', '/medicine-reminders/doctor/monitoring', null, doc1Token);
    assert.strictEqual(monRes.status, 200);
    assert.ok(monRes.data.summary.takenCount >= 1);
    assert.ok(monRes.data.recentHistory.length >= 3);
    console.log('PASS 8: Doctor monitoring dashboard shows adherence & intake history');

    // 9. Prescription modification & cancellation
    const modRes = await req('PUT', `/prescription/${rxId}`, {
      amendReason: 'Adjusting regimen',
      items: [
        {
          medicineName: 'Minocycline 50mg',
          dosage: '50mg',
          frequency: 'Once Daily',
          duration: '5 days',
          quantity: 5,
          instructions: 'Take in the morning',
          administrationPeriods: ['morning']
        }
      ]
    }, doc1Token);
    assert.strictEqual(modRes.status, 200);
    assert.strictEqual(modRes.data.timingStatus, 'AWAITING_PATIENT');

    const cancelRes = await req('PATCH', `/prescription/${rxId}/cancel`, { reason: 'Treatment finished early' }, doc1Token);
    assert.strictEqual(cancelRes.status, 200);
    const openRems = await MedicineReminder.countDocuments({
      prescriptionId: rxId,
      status: { $in: ['PENDING', 'NOTIFIED', 'SNOOZED'] }
    });
    assert.strictEqual(openRems, 0, 'Cancelled prescription must stop all open reminders');
    console.log('PASS 9: Prescription modification & cancellation stop reminders cleanly');

    console.log('ALL SMART MEDICINE REMINDER E2E TESTS PASSED!');
  } finally {
    if (createdRxIds.length) {
      await MedicationIntake.deleteMany({ prescriptionId: { $in: createdRxIds } });
      await MedicineReminder.deleteMany({ prescriptionId: { $in: createdRxIds } });
      await MedicineSchedule.deleteMany({ prescriptionId: { $in: createdRxIds } });
      await PharmacyAuditLog.deleteMany({ entityId: { $in: createdRxIds.map(String) } });
      await Prescription.deleteMany({ _id: { $in: createdRxIds } });
    }
    if (createdUserIds.length) {
      await NotificationPreferences.deleteMany({ userId: { $in: createdUserIds } });
      await Notification.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Medicine Reminder E2E Test Failed:', err);
  process.exit(1);
});
