require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');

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
  const createdRxIds = [];

  try {
    console.log('--- Running GlowTrack Profile Photo E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [patient, doctor, admin, pharmacist] = await User.create([
      { name: 'Photo Patient', email: `pp_pat_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Photo Doctor', email: `pp_doc_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Photo Admin', email: `pp_adm_${ts}@test.com`, password: hash, role: 'admin', status: 'active', isApproved: true },
      { name: 'Photo Pharmacist', email: `pp_pharm_${ts}@test.com`, password: hash, role: 'pharmacist', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(patient._id, doctor._id, admin._id, pharmacist._id);

    const appt = await Appointment.create({
      patientId: patient._id,
      doctorId: doctor._id,
      date: '2026-12-28',
      time: '11:30 AM',
      consultationType: 'Video Consultation',
      status: 'CONFIRMED'
    });
    createdApptIds.push(appt._id);

    const rx = await Prescription.create({
      prescriptionCode: `RX-PP-${ts}`,
      patientId: patient._id,
      doctorId: doctor._id,
      diagnosis: 'Dry Skin',
      status: 'FINALIZED'
    });
    createdRxIds.push(rx._id);

    const patToken = (await req('POST', '/login', { email: patient.email, password: 'TestPass123!' })).data.token;
    const docToken = (await req('POST', '/login', { email: doctor.email, password: 'TestPass123!' })).data.token;
    const admToken = (await req('POST', '/login', { email: admin.email, password: 'TestPass123!' })).data.token;
    const pharmToken = (await req('POST', '/login', { email: pharmacist.email, password: 'TestPass123!' })).data.token;

    // 1. Upload a new profile photo across roles
    const imgBlob = new Blob([Buffer.from(PNG_1X1_BASE64, 'base64')], { type: 'image/png' });
    for (const [label, tok] of [['Patient', patToken], ['Doctor', docToken], ['Admin', admToken], ['Pharmacist', pharmToken]]) {
      const fd = new FormData();
      fd.append('photo', imgBlob, `${label.toLowerCase()}.png`);
      const upRes = await req('POST', '/profile/photo', fd, tok);
      assert.strictEqual(upRes.status, 200, `${label} upload failed: ${JSON.stringify(upRes.data)}`);
      assert.ok(upRes.data.profileImage, `${label} profileImage must be returned`);
    }
    console.log('PASS 1: Profile photo uploaded for Patient, Doctor, Admin, and Pharmacist');

    // 2. Edit/replace existing photo
    const fd2 = new FormData();
    fd2.append('photo', imgBlob, 'updated_avatar.png');
    const replaceRes = await req('POST', '/profile/photo', fd2, patToken);
    assert.strictEqual(replaceRes.status, 200);
    const updatedPatPhoto = replaceRes.data.profileImage;
    assert.ok(updatedPatPhoto);
    console.log('PASS 2: Existing profile photo replaced');

    // 5, 6, 7. Verify visibility across profile, appointments, prescriptions, and re-login
    const profRes = await req('GET', '/profile', null, patToken);
    assert.strictEqual(profRes.data.profileImage, updatedPatPhoto);

    const reloginRes = await req('POST', '/login', { email: patient.email, password: 'TestPass123!' });
    assert.strictEqual(reloginRes.data.profileImage, updatedPatPhoto);

    const docApptsRes = await req('GET', '/appointment', null, docToken);
    const matchedAppt = docApptsRes.data.find((a) => a._id === String(appt._id));
    assert.strictEqual(matchedAppt.patientId.profileImage, updatedPatPhoto);

    const patRxRes = await req('GET', '/prescription', null, patToken);
    const matchedRx = patRxRes.data.find((r) => r._id === String(rx._id));
    assert.ok(matchedRx.doctorId.profileImage, 'Doctor profileImage must be visible on prescriptions');
    console.log('PASS 5, 6, 7: Photo visible in profile, appointments, prescriptions, and after re-login');

    // 8. Security checks
    const unauthRes = await req('POST', '/profile/photo', new FormData(), null);
    assert.strictEqual(unauthRes.status, 401);

    const fakeFd = new FormData();
    fakeFd.append('photo', new Blob(['not-an-image'], { type: 'image/png' }), 'spoof.png');
    const spoofRes = await req('POST', '/profile/photo', fakeFd, patToken);
    assert.strictEqual(spoofRes.status, 400, 'Spoofed non-image bytes must be rejected');

    const nonAdminEditOther = await req('PUT', `/admin/users/${doctor._id}/photo`, new FormData(), patToken);
    assert.strictEqual(nonAdminEditOther.status, 403, 'Non-admin cannot modify another user photo');

    // Admin can manage another user's photo
    const admFd = new FormData();
    admFd.append('photo', imgBlob, 'admin_set.png');
    const admSetRes = await req('PUT', `/admin/users/${doctor._id}/photo`, admFd, admToken);
    assert.strictEqual(admSetRes.status, 200);
    console.log('PASS 8: Auth, magic-byte validation, and RBAC enforced');

    // 3 & 4. Delete photo -> reverts to empty string (default avatar)
    const delRes = await req('DELETE', '/profile/photo', null, patToken);
    assert.strictEqual(delRes.status, 200);
    assert.strictEqual(delRes.data.profileImage, '');

    const afterDelProf = await req('GET', '/profile', null, patToken);
    assert.strictEqual(afterDelProf.data.profileImage, '');
    console.log('PASS 3 & 4: Photo deleted and reverted to default avatar');

    console.log('ALL PROFILE PHOTO E2E TESTS PASSED!');
  } finally {
    // Clean up uploaded photos via DELETE so local/Cloudinary storage stays clean
    for (const id of createdUserIds) {
      const u = await User.findById(id);
      if (u?.profileImagePublicId) {
        const { deleteFromCloudOrLocal } = require('../middleware/uploadMiddleware');
        await deleteFromCloudOrLocal(u.profileImagePublicId);
      }
    }
    if (createdRxIds.length) await Prescription.deleteMany({ _id: { $in: createdRxIds } });
    if (createdApptIds.length) await Appointment.deleteMany({ _id: { $in: createdApptIds } });
    if (createdUserIds.length) await User.deleteMany({ _id: { $in: createdUserIds } });
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Profile Photo E2E Test Failed:', err);
  process.exit(1);
});
