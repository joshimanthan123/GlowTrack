// Local migration for patients created by the former Google sign-up simulator.
const path = require('node:path');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function recoverPatient(email, readPassword) {
  const uri = process.env.MONGODB_URI || '';
  if (process.env.NODE_ENV === 'production' || !/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]+$/.test(uri)) {
    throw new Error('Recovery is limited to a local development database.');
  }
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const filter = {
    email: email.trim().toLowerCase(),
    role: 'patient',
    status: 'active',
    provider: 'local',
    googleId: /^google_/
  };
  const patient = await User.findOne(filter).select('_id');
  if (!patient) throw new Error('No active simulated patient matches this email. Nothing changed.');

  const password = await readPassword('New password');
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Use at least 8 characters and at most 72 bytes.');
  }
  if (password !== await readPassword('Confirm password')) throw new Error('Passwords do not match.');

  const result = await User.updateOne({ ...filter, _id: patient._id }, {
    $set: { password: await bcrypt.hash(password, 10), googleId: '' },
    $unset: { passwordReset: 1 },
    $inc: { sessionVersion: 1 }
  });
  if (!result.modifiedCount) throw new Error('Account changed during recovery. Nothing updated.');
}

async function main() {
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive terminal.');
  const rl = readline.createInterface({
    input: process.stdin,
    output: new Writable({ write(chunk, encoding, done) { done(); } }),
    historySize: 0,
    terminal: true
  });
  try {
    console.log('Set a local password for a simulated patient. Input is hidden.');
    const ask = async label => {
      process.stdout.write(label + ' > ');
      const answer = await rl.question('');
      process.stdout.write('\n');
      return answer;
    };
    await recoverPatient(await ask('Patient email'), ask);
    console.log('Password saved. Sign in through the patient portal.');
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { recoverPatient };
