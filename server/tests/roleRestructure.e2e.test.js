require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { migrateAdminToReceptionist, ensureDeveloperAccount } = require('../utils/systemInit');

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
    return { status: res.status, headers: res.headers, data };
  };

  const ts = Date.now();
  const createdUserIds = [];

  try {
    console.log('--- Running Role Restructure & Developer E2E Suite ---');

    // 1. Public registration blocks developer, admin, receptionist, pharmacist
    for (const forbiddenRole of ['developer', 'admin', 'receptionist', 'pharmacist']) {
      const regRes = await req('POST', '/register', {
        name: 'Blocked User',
        email: `blocked_${forbiddenRole}_${ts}@test.com`,
        password: 'Password123!',
        role: forbiddenRole
      });
      assert.strictEqual(regRes.status, 403, `Public registration must reject role=${forbiddenRole}`);
    }
    console.log('PASS 1: Public registration rejects developer/admin/receptionist/pharmacist');

    // 2. Migration of legacy admin -> receptionist
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);
    await User.collection.insertOne({
      name: 'Legacy Admin',
      email: `legacy_admin_${ts}@test.com`,
      password: hash,
      role: 'admin',
      status: 'active',
      isApproved: true,
      provider: 'local',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const mig = await migrateAdminToReceptionist();
    assert.ok(mig.migratedCount >= 1, 'Migration must convert legacy admin user to receptionist');
    const migratedUser = await User.findOne({ email: `legacy_admin_${ts}@test.com` });
    assert.strictEqual(migratedUser.role, 'receptionist');
    createdUserIds.push(migratedUser._id);
    console.log('PASS 2: Legacy admin user safely migrated to receptionist');

    // 3. Developer initialization from env
    await ensureDeveloperAccount();
    const devUser = await User.findOne({ role: 'developer' });
    assert.ok(devUser, 'Developer account should exist after initialization');

    // Login all 4 roles
    const [pat, doc] = await User.create([
      { name: 'Pat Test', email: `pat_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true },
      { name: 'Doc Test', email: `doc_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(pat._id, doc._id);

    const patToken = (await req('POST', '/login', { email: pat.email, password: 'TestPass123!' })).data.token;
    const docToken = (await req('POST', '/login', { email: doc.email, password: 'TestPass123!' })).data.token;
    const recToken = (await req('POST', '/login', { email: migratedUser.email, password: 'TestPass123!' })).data.token;
    const devLogin = await req('POST', '/login', {
      email: process.env.DEVELOPER_EMAIL,
      password: process.env.DEVELOPER_PASSWORD
    });
    assert.strictEqual(devLogin.status, 200, 'Developer login should succeed with env credentials');
    const devToken = devLogin.data.token;
    console.log('PASS 3: All 4 roles (patient, doctor, receptionist, developer) authenticate via JWT');

    // 4. Receptionist restrictions
    const roleEditRes = await req('PUT', `/receptionist/users/${pat._id}/edit`, { role: 'developer' }, recToken);
    assert.strictEqual(roleEditRes.status, 403, 'Receptionist must not be able to change user roles');
    assert.strictEqual((await req('GET', '/developer/users', null, recToken)).status, 403);
    assert.strictEqual((await req('GET', '/developer/settings', null, docToken)).status, 403);
    assert.strictEqual((await req('GET', '/developer/audit-logs', null, patToken)).status, 403);
    console.log('PASS 4: Receptionist, Doctor, and Patient blocked from Developer APIs and role escalation');

    // 5. Developer dashboard, user creation, audit log, health, clinic overview
    const dash = await req('GET', '/developer/dashboard', null, devToken);
    assert.strictEqual(dash.status, 200);
    assert.ok(dash.data.counts && dash.data.systemHealth);

    const createdDoc = await req(
      'POST',
      '/developer/users',
      { name: 'Dev Created Doc', email: `dev_doc_${ts}@test.com`, password: 'Password123!', role: 'doctor', status: 'active' },
      devToken
    );
    assert.strictEqual(createdDoc.status, 201);
    assert.strictEqual(createdDoc.data.password, undefined, 'Password must never be returned in API response');
    createdUserIds.push(createdDoc.data._id);

    const auditRes = await req('GET', '/developer/audit-logs?limit=10', null, devToken);
    assert.strictEqual(auditRes.status, 200);
    assert.ok(Array.isArray(auditRes.data) && auditRes.data.length > 0);
    console.log('PASS 5: Developer dashboard, user creation, and audit logging verified');
  } finally {
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } }).catch(() => {});
    }
    await AuditLog.deleteMany({ details: { $regex: String(ts) } }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
