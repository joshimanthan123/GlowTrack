

async function testAdmin() {
  console.log('Testing Admin Registration...');
  try {
    const regRes = await fetch('http://localhost:5000/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Scratch Admin',
        email: 'scratch.admin@glowtrack.com',
        password: 'password123',
        role: 'admin'
      })
    });
    const regData = await regRes.json();
    console.log('Registration Response Status:', regRes.status);
    console.log('Registration Data:', regData);

    console.log('\nTesting Admin Login...');
    const logRes = await fetch('http://localhost:5000/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'scratch.admin@glowtrack.com',
        password: 'password123'
      })
    });
    const logData = await logRes.json();
    console.log('Login Response Status:', logRes.status);
    console.log('Login Data:', logData);

    // Clean up
    console.log('\nCleaning up admin test account...');
    const User = require('../server/models/User');
    const mongoose = require('mongoose');
    await mongoose.connect('mongodb://localhost:27017/glowtrack');
    await User.deleteOne({ email: 'scratch.admin@glowtrack.com' });
    await mongoose.disconnect();
    console.log('Cleaned up.');

  } catch (err) {
    console.error('Error during test:', err);
  }
}

testAdmin();
