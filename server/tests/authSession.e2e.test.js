require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ||= require('node:crypto').randomBytes(32).toString('hex');

const app = require('../app');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const { recoverPatient } = require('../scripts/recoverPatient');

const run = async () => {
  const mongoUri = process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/glowtrack_auth_test';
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
    return { status: res.status, headers: res.headers, data };
  };

  const ts = Date.now();
  const createdUserIds = [];

  try {
    console.log('--- Running GlowTrack Auth Session & RBAC E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [patient, doctor, admin, pharmacist, receptionist] = await User.create([
      { name: 'Auth Patient', email: `auth_pat_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Auth Doctor', email: `auth_doc_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Auth Admin', email: `auth_adm_${ts}@test.com`, password: hash, role: 'admin', status: 'active', isApproved: true },
      { name: 'Auth Pharm', email: `auth_pha_${ts}@test.com`, password: hash, role: 'pharmacist', status: 'active', isApproved: true },
      { name: 'Auth Recep', email: `auth_rec_${ts}@test.com`, password: hash, role: 'receptionist', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(patient._id, doctor._id, admin._id, pharmacist._id, receptionist._id);

    const patToken = (await req('POST', '/login', { email: patient.email, password: 'TestPass123!' })).data.token;
    const docToken = (await req('POST', '/login', { email: doctor.email, password: 'TestPass123!' })).data.token;
    const admToken = (await req('POST', '/login', { email: admin.email, password: 'TestPass123!' })).data.token;
    const phaToken = (await req('POST', '/login', { email: pharmacist.email, password: 'TestPass123!' })).data.token;
    const recToken = (await req('POST', '/login', { email: receptionist.email, password: 'TestPass123!' })).data.token;

    // 1. Authenticated profile check + Cache-Control header
    const profRes = await req('GET', '/profile', null, patToken);
    assert.strictEqual(profRes.status, 200);
    assert.ok((profRes.headers.get('cache-control') || '').includes('no-store'), 'Protected responses must set Cache-Control: no-store');
    console.log('PASS 1: Authenticated profile returns 200 with Cache-Control: no-store');

    // 2. Role-based access isolation
    assert.strictEqual((await req('GET', '/admin/stats', null, patToken)).status, 403, 'Patient blocked from Admin');
    assert.strictEqual((await req('GET', '/medicine-reminders/doctor/monitoring', null, patToken)).status, 403, 'Patient blocked from Doctor');
    assert.strictEqual((await req('GET', '/admin/stats', null, docToken)).status, 403, 'Doctor blocked from Admin');
    assert.strictEqual((await req('GET', '/admin/stats', null, phaToken)).status, 403, 'Pharmacist blocked from Admin');
    assert.strictEqual((await req('GET', '/admin/stats', null, recToken)).status, 403, 'Receptionist blocked from Admin');
    assert.strictEqual((await req('GET', '/admin/stats', null, admToken)).status, 200, 'Admin allowed on Admin');
    console.log('PASS 2: Role-based access isolation enforced across all 5 roles');

    // 3. Logout revokes JWT server-side
    const logoutRes = await req('POST', '/logout', {}, patToken);
    assert.strictEqual(logoutRes.status, 200);

    // 4. Revoked token (e.g. another tab or Back-button) is rejected with 401
    const afterLogoutProf = await req('GET', '/profile', null, patToken);
    assert.strictEqual(afterLogoutProf.status, 401, 'Revoked token must be rejected after logout');
    console.log('PASS 3 & 4: Logout revokes JWT server-side; stale/other-tab requests return 401');

    // 5. Unauthenticated / invalid tokens rejected
    assert.strictEqual((await req('GET', '/profile', null, null)).status, 401);
    assert.strictEqual((await req('GET', '/profile', null, 'invalid.jwt.token')).status, 401);
    console.log('PASS 5: Missing and invalid JWTs rejected with 401');

    const credentials = { email: '  ' + patient.email.toUpperCase() + '  ', password: 'TestPass123!' };
    const signedIn = await req('POST', '/login', credentials);
    assert.strictEqual(signedIn.status, 200);
    assert.notStrictEqual(signedIn.data.token, patToken);
    assert.strictEqual((await req('GET', '/profile', null, signedIn.data.token)).status, 200);
    assert.strictEqual((await req('POST', '/login', { ...credentials, password: 'wrong' })).status, 401);
    assert.strictEqual((await req('POST', '/google-auth', { email: patient.email, googleId: 'google_test' })).status, 400);
    console.log('PASS 6: Fresh login works after logout. Incorrect passwords and simulated sign-ins are rejected');

    if (/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]+$/.test(mongoUri)) {
      const newPassword = async () => 'PatientRecovery123!';
      await assert.rejects(recoverPatient(patient.email, newPassword), /No active simulated patient/);
      await User.updateOne({ _id: patient._id }, { googleId: 'google_test' });
      await recoverPatient(patient.email, newPassword);
      await assert.rejects(recoverPatient(patient.email, newPassword), /No active simulated patient/);
      assert.strictEqual((await req('POST', '/login', credentials)).status, 401);
      assert.strictEqual((await req('POST', '/login', { email: patient.email, password: await newPassword() })).status, 200);
      console.log('PASS 7: Local recovery only applies once to a simulated patient');
    }

    console.log('ALL AUTH SESSION & RBAC E2E TESTS PASSED!');
  } finally {
    if (createdUserIds.length) {
      await RevokedToken.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Auth Session E2E Test Failed:', err);
  process.exit(1);
});
