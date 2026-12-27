require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const SkinLog = require('../models/SkinLog');

const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const run = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const req = async (method, path, body = null, token = null) => {
    const headers = {};
    let payload = body;
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, { method, headers, body: payload });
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
  const createdApptIds = [];
  const createdLogIds = [];

  try {
    console.log('--- Running GlowTrack Skin Journal E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [patient1, patient2, assignedDoctor, unassignedDoctor] = await User.create([
      { name: 'Journal Patient 1', email: `sj_pat1_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Journal Patient 2', email: `sj_pat2_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Assigned Doctor', email: `sj_doc1_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Unassigned Doctor', email: `sj_doc2_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(patient1._id, patient2._id, assignedDoctor._id, unassignedDoctor._id);

    const appt = await Appointment.create({
      patientId: patient1._id,
      doctorId: assignedDoctor._id,
      date: '2026-12-27',
      time: '10:30 AM',
      consultationType: 'Video Consultation',
      status: 'CONFIRMED'
    });
    createdApptIds.push(appt._id);

    const pat1Token = (await req('POST', '/login', { email: patient1.email, password: 'TestPass123!' })).data.token;
    const pat2Token = (await req('POST', '/login', { email: patient2.email, password: 'TestPass123!' })).data.token;
    const doc1Token = (await req('POST', '/login', { email: assignedDoctor.email, password: 'TestPass123!' })).data.token;
    const doc2Token = (await req('POST', '/login', { email: unassignedDoctor.email, password: 'TestPass123!' })).data.token;

    // 1. Patient opens Skin Journal (empty initially)
    const initList = await req('GET', '/skinlog', null, pat1Token);
    assert.strictEqual(initList.status, 200);
    assert.strictEqual(initList.data.length, 0);
    console.log('PASS 1: Patient opens Skin Journal');

    // 2, 3, 4. Patient creates entry with multiple skin photos
    const form = new FormData();
    form.append('date', '2026-12-26');
    form.append('skinCondition', 'Mild Breakout');
    form.append('severity', 'Moderate');
    form.append('acne', '3');
    form.append('redness', '2');
    form.append('oiliness', '4');
    form.append('dryness', '1');
    form.append('irritation', '2');
    form.append('pigmentation', '2');
    form.append('notes', 'Slight forehead breakout after travel');
    const imgBlob = new Blob([Buffer.from(PNG_1X1_BASE64, 'base64')], { type: 'image/png' });
    form.append('images', imgBlob, 'photo1.png');
    form.append('images', imgBlob, 'photo2.png');

    const createRes = await req('POST', '/skinlog', form, pat1Token);
    assert.strictEqual(createRes.status, 201, `Create failed: ${JSON.stringify(createRes.data)}`);
    const log1Id = createRes.data._id;
    createdLogIds.push(log1Id);
    assert.strictEqual(createRes.data.photos.length, 2, 'Two photos must be saved');
    assert.strictEqual(createRes.data.skinCondition, 'Mild Breakout');
    assert.strictEqual(createRes.data.severity, 'Moderate');
    assert.strictEqual(createRes.data.irritation, 2);
    console.log('PASS 2, 3, 4: Entry created with multi-photo upload & saved to MongoDB');

    // 5. Entry appears in journal history & search/filter works
    const listRes = await req('GET', '/skinlog?search=forehead&severity=Moderate', null, pat1Token);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.data.length, 1);
    console.log('PASS 5: Entry appears in journal history with search & filter');

    // 6. Patient opens saved entry by ID
    const detailRes = await req('GET', `/skinlog/${log1Id}`, null, pat1Token);
    assert.strictEqual(detailRes.status, 200);
    assert.strictEqual(detailRes.data._id, log1Id);
    console.log('PASS 6: Patient opens saved entry');

    // 7. Patient edits entry and deletes an individual photo
    const editRes = await req('PUT', `/skinlog/${log1Id}`, {
      skinCondition: 'Recovering',
      severity: 'Mild',
      acne: 2,
      notes: 'Clearing up nicely'
    }, pat1Token);
    assert.strictEqual(editRes.status, 200);
    assert.strictEqual(editRes.data.skinCondition, 'Recovering');
    assert.strictEqual(editRes.data.severity, 'Mild');
    assert.strictEqual(editRes.data.notes, 'Clearing up nicely');

    const firstPhotoId = editRes.data.photos[0]._id;
    const delPhotoRes = await req('DELETE', `/skinlog/${log1Id}/photos/${firstPhotoId}`, null, pat1Token);
    assert.strictEqual(delPhotoRes.status, 200);
    assert.strictEqual(delPhotoRes.data.photos.length, 1, 'Individual photo must be deleted');
    console.log('PASS 7: Patient edits entry and deletes individual photo');

    // 8. Create a second entry and delete it
    const form2 = new FormData();
    form2.append('date', '2026-12-25');
    form2.append('notes', 'Temporary test entry');
    const create2 = await req('POST', '/skinlog', form2, pat1Token);
    assert.strictEqual(create2.status, 201);
    const delEntryRes = await req('DELETE', `/skinlog/${create2.data._id}`, null, pat1Token);
    assert.strictEqual(delEntryRes.status, 200);
    console.log('PASS 8: Patient deletes an entry');

    // 9 & 10. Patient logs out and logs in again -> previously saved entries remain available
    const reloginToken = (await req('POST', '/login', { email: patient1.email, password: 'TestPass123!' })).data.token;
    const afterRelogin = await req('GET', '/skinlog', null, reloginToken);
    assert.strictEqual(afterRelogin.status, 200);
    assert.strictEqual(afterRelogin.data.length, 1);
    assert.strictEqual(afterRelogin.data[0].notes, 'Clearing up nicely');
    console.log('PASS 9 & 10: Re-login preserves saved entries');

    // 11. Assigned doctor accesses patient's journal & adds observation
    const docViewRes = await req('GET', `/skinlog/patient/${patient1._id}`, null, doc1Token);
    assert.strictEqual(docViewRes.status, 200);
    assert.strictEqual(docViewRes.data.length, 1);

    const obsRes = await req('POST', `/skinlog/${log1Id}/observation`, {
      note: 'Good response to topical regimen; continue moisturizer.'
    }, doc1Token);
    assert.strictEqual(obsRes.status, 201);
    assert.strictEqual(obsRes.data.doctorObservations.length, 1);
    assert.strictEqual(obsRes.data.notes, 'Clearing up nicely', 'Patient notes must remain unmodified');
    console.log('PASS 11: Assigned doctor views journal and adds clinical observation');

    // 12. Unauthorized users cannot access another patient's records
    const otherPatGet = await req('GET', `/skinlog/${log1Id}`, null, pat2Token);
    assert.strictEqual(otherPatGet.status, 403);
    const otherPatEdit = await req('PUT', `/skinlog/${log1Id}`, { notes: 'Hacked' }, pat2Token);
    assert.strictEqual(otherPatEdit.status, 403);
    const otherPatDel = await req('DELETE', `/skinlog/${log1Id}`, null, pat2Token);
    assert.strictEqual(otherPatDel.status, 403);
    const unassignedDocGet = await req('GET', `/skinlog/patient/${patient1._id}`, null, doc2Token);
    assert.strictEqual(unassignedDocGet.status, 403);
    console.log('PASS 12: Unauthorized patients & unassigned doctors blocked (403)');

    console.log('ALL SKIN JOURNAL E2E TESTS PASSED!');
  } finally {
    if (createdLogIds.length) {
      await SkinLog.deleteMany({ _id: { $in: createdLogIds } });
    }
    if (createdApptIds.length) {
      await Appointment.deleteMany({ _id: { $in: createdApptIds } });
    }
    if (createdUserIds.length) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Skin Journal E2E Test Failed:', err);
  process.exit(1);
});
