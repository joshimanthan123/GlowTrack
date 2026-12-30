const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const net = require('node:net');
const readline = require('node:readline');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const test = require('node:test');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');

// Run with node --test tests/emailOtp.e2e.test.js. Never load the real mail credentials.
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: crypto.randomBytes(32).toString('hex'),
  EMAIL_USER: 'sender@example.com', EMAIL_PASS: 'test only mock mail',
  SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_PASS: ''
});
const app = require('../app');
const User = require('../models/User');
const EmailLog = require('../models/EmailLog');
const mail = require('../services/emailService');
const templates = require('../utils/emailTemplates');

// Local SMTP receiver for Nodemailer's actual MIME output. Never forward mail.
function createReceiver(messages) {
  return net.createServer(socket => {
    let data = null;
    socket.write('220 localhost ESMTP\r\n');
    readline.createInterface({ input: socket, crlfDelay: Infinity }).on('line', line => {
      if (data) {
        if (line !== '.') return data.push(line);
        messages.push(data.join('\n').replace(/=\n/g, ''));
        data = null;
        socket.write('250 accepted\r\n');
      } else if (line.startsWith('EHLO')) socket.write('250-localhost\r\n250 AUTH PLAIN\r\n');
      else if (line.startsWith('AUTH PLAIN')) socket.write('235 authenticated\r\n');
      else if (line === 'DATA') {
        data = [];
        socket.write('354 start mail\r\n');
      } else if (line === 'QUIT') socket.end('221 bye\r\n');
      else socket.write('250 OK\r\n');
    });
  });
}

async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail('Timed out waiting for local mail delivery');
}

test('SMTP delivery, password reset, session revocation and notification emails', async t => {
  const database = 'glowtrack_mail_test_' + crypto.randomBytes(8).toString('hex');
  await mongoose.connect('mongodb://127.0.0.1:27017/' + database, { serverSelectionTimeoutMS: 5000 });
  const messages = [];
  const smtp = createReceiver(messages).listen(0, '127.0.0.1');
  const api = app.listen(0, '127.0.0.1');
  t.after(async () => {
    api.close();
    smtp.close();
    if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([once(smtp, 'listening'), once(api, 'listening')]);
  const create = nodemailer.createTransport;
  t.mock.method(nodemailer, 'createTransport', options => {
    assert.equal(options.host, 'smtp.gmail.com');
    assert.equal(options.port, 465);
    assert.equal(options.secure, true);
    assert.equal(options.auth.pass, 'testonlymockmail');
    return create({ host: '127.0.0.1', port: smtp.address().port, auth: options.auth });
  });
  const request = async (path, body, token) => {
    const response = await fetch('http://127.0.0.1:' + api.address().port + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: body && JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
  };
  const email = 'patient@example.com';
  const password = 'Original-Test-Password';
  const newPassword = 'Updated-Test-Password';
  assert.equal((await mail.verifySmtpConnection()).ok, true);
  const signup = await request('/register', { name: 'Test Patient', email, password });
  assert.equal(signup.status, 201);
  await until(() => messages.length === 1);
  assert.match(messages[0], /Welcome to GlowTrack/);
  const forgot = () => request('/forgot-password', { email });
  const reset = code => request('/reset-password', { email, code, password: newPassword });
  const getCode = async () => {
    const before = messages.length;
    const result = await forgot();
    assert.equal(result.status, 202);
    await until(() => messages.length > before);
    const message = messages.at(-1);
    const code = message.match(/reset code is (\d{6})/)[1];
    assert.ok(message.includes('>' + code + '</p>'));
    assert.ok(!JSON.stringify(result).includes(code));
    return code;
  };
  const code = await getCode();
  const unknown = await request('/forgot-password', { email: 'absent@example.com' });
  assert.deepEqual(unknown, await forgot());
  assert.equal(messages.length, 2);
  const profile = await request('/profile', null, signup.data.token);
  assert.equal(profile.status, 200);
  assert.equal(profile.data.passwordReset, undefined);
  const log = await EmailLog.findOne({ template: 'password_reset' });
  assert.equal(log.html, '');
  assert.equal(log.text, '');
  assert.equal((await mail.retryEmailLog(log.id)).skipped, true);
  const results = await Promise.all([reset(code), reset(code)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  assert.equal((await reset(code)).status, 400);
  assert.equal((await request('/profile', null, signup.data.token)).status, 401);
  assert.equal((await request('/login', { email, password })).status, 401);
  const login = await request('/login', { email, password: newPassword });
  assert.equal((await request('/profile', null, login.data.token)).status, 200);

  const second = await getCode();
  for (let i = 0; i < 5; i++) assert.equal((await reset('000000')).status, 400);
  assert.equal((await reset(second)).status, 400);
  await User.updateOne({ email }, { 'passwordReset.resendAt': new Date(0) });
  const third = await getCode();
  await User.updateOne({ email }, { 'passwordReset.expiresAt': new Date(0) });
  assert.equal((await reset(third)).status, 400);

  for (const template of [
    templates.appointmentApproved({ patientName: 'Test', date: 'Monday', time: '10 AM' }),
    templates.prescriptionAvailable({ patientName: 'Test' }),
    templates.pharmacyReadyForCollection({ patientName: 'Test', prescriptionCode: 'TEST' }),
    templates.testEmail({ recipient: email })
  ]) {
    const notice = { ...template, to: email, eventKey: template.template };
    assert.equal((await mail.sendEmail(notice)).sent, true);
    assert.equal((await mail.sendEmail(notice)).duplicatePrevented, true);
  }
  assert.equal(messages.length, 8);
  process.env.EMAIL_PASS = '';
  assert.equal((await forgot()).status, 503);
});
