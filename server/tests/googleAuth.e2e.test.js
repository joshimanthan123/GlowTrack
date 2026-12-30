const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

// No live Google account, real SMTP credentials or existing database are used.
const clientId = '123-test.apps.googleusercontent.com';
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: crypto.randomBytes(32).toString('hex'),
  GOOGLE_CLIENT_ID: clientId, EMAIL_PASS: '', SMTP_PASS: ''
});
const app = require('../app');
const User = require('../models/User');
const EmailLog = require('../models/EmailLog');

test('Google patient signup, automatic login, linking and portal isolation', async t => {
  // Keep the real Google verification library. Replace only its remote certificate lookup.
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  t.mock.method(OAuth2Client.prototype, 'getFederatedSignonCertsAsync', async () => ({
    certs: { test: publicKey.export({ type: 'spki', format: 'pem' }) }
  }));
  const token = (claims = {}) => jwt.sign({
    iss: 'https://accounts.google.com', aud: clientId, sub: '12345',
    email: 'Test.Account@gmail.com', email_verified: true, name: 'Test Patient',
    ...claims
  }, privateKey, { algorithm: 'RS256', keyid: 'test', expiresIn: '5m' });

  const database = 'glowtrack_google_test_' + crypto.randomBytes(8).toString('hex');
  await mongoose.connect('mongodb://127.0.0.1:27017/' + database, { serverSelectionTimeoutMS: 5000 });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await once(server, 'listening');
  await User.init();
  const request = async (path, body, bearer) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(bearer && { Authorization: 'Bearer ' + bearer }) },
      body: body && JSON.stringify(body)
    });
    return { status: res.status, data: await res.json() };
  };
  const login = (claims, role = 'patient') => request('/google-login', { idToken: token(claims), role });
  process.env.GOOGLE_CLIENT_ID = '';
  assert.deepEqual((await request('/api/auth/google-config')).data, { clientId: '' });
  assert.equal((await login()).status, 503);
  process.env.GOOGLE_CLIENT_ID = clientId;
  assert.deepEqual((await request('/api/auth/google-config')).data, { clientId });
  assert.equal((await request('/google-auth', { email: 'test@gmail.com' })).status, 400);
  assert.equal((await login({ aud: 'another-app' })).status, 401);
  assert.equal((await login({ email_verified: false })).status, 401);
  assert.equal((await login({}, 'unknown')).status, 400);
  for (const role of ['admin', 'pharmacist', 'doctor']) assert.equal((await login({}, role)).status, 403);
  assert.equal(await User.countDocuments(), 0);

  const responses = await Promise.all([login(), login()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  const first = responses.find(r => r.status === 201).data;
  assert.equal(first.role, 'patient');
  assert.equal(first.provider, 'google');
  assert.equal(first.email, 'test.account@gmail.com');
  assert.equal(first.password, undefined);
  assert.equal((await request('/profile', null, first.token)).data._id, first._id);
  assert.equal((await request('/logout', {}, first.token)).status, 200);
  assert.equal((await request('/profile', null, first.token)).status, 401);
  const repeat = await login();
  assert.equal(repeat.status, 200);
  assert.equal(repeat.data._id, first._id);
  assert.equal((await request('/profile', null, repeat.data.token)).status, 200);
  assert.equal(await User.countDocuments(), 1);
  assert.equal((await login({ sub: 'other' })).status, 409);
  assert.equal((await login({ email: 'different@gmail.com' })).status, 409);
  await User.updateOne({ _id: first._id }, { status: 'suspended' });
  assert.equal((await login()).status, 403);

  const password = 'Original-test-password';
  const local = await User.create({
    name: 'Local Patient', email: 'local@gmail.com', password: await bcrypt.hash(password, 10),
    skinType: 'Dry', googleId: 'google_local'
  });
  const linked = await login({ email: local.email, sub: '23456' });
  assert.equal(linked.data._id, local.id);
  assert.equal(linked.data.skinType, 'Dry');
  assert.equal((await request('/login', { email: local.email, password })).status, 200);
  const thirdParty = await User.create({ name: 'Local', email: 'local@example.com', password: local.password });
  assert.equal((await login({ email: thirdParty.email, sub: '34567' })).status, 403);
  const staff = await User.create({ name: 'Doctor', role: 'doctor', email: 'doctor@gmail.com', password: local.password });
  const doctor = { email: staff.email, sub: '45678' };
  assert.equal((await login(doctor, 'doctor')).status, 403);
  await User.updateOne({ _id: staff._id }, { status: 'active', isApproved: true });
  assert.equal((await login(doctor)).status, 403);
  assert.equal((await login(doctor, 'doctor')).data._id, staff.id);
  for (let i = 0; i < 50 && !await EmailLog.exists({ template: 'welcome_patient' }); i++) await delay(20);
  assert.equal(await EmailLog.countDocuments({ template: 'welcome_patient' }), 1);
});
