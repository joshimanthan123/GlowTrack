process.env.JWT_SECRET ||= require('node:crypto').randomBytes(32).toString('hex');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const SkinLog = require('./models/SkinLog');
const skinRoutes = require('./routes/skinRoutes');
const authRoutes = require('./routes/authRoutes');

const runTest = async () => {
  console.log('--- Express End-to-End Route Test ---');
  
  // 1. Setup Express app
  const app = express();
  app.use(express.json());
  app.use('/', authRoutes);
  app.use('/', skinRoutes);
  
  // 2. Connect DB
  const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
  await mongoose.connect(dbUri);
  console.log('DB Connected.');

  // Cleanup
  const email = 'delete-route-test@glowtrack.com';
  await User.deleteMany({ email });
  
  // Create user
  const hashedPassword = await bcrypt.hash('password123', 10);
  const user = await User.create({
    name: 'Delete Tester',
    email,
    password: hashedPassword,
    role: 'patient',
    status: 'active'
  });
  
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
  console.log('Test user & token created.');

  // Start listening on port 5999
  const server = app.listen(5999, async () => {
    console.log('Test server listening on port 5999.');
    
    try {
      // 1. Create a log
      const logRes = await fetch('http://localhost:5999/skinlog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          date: '2026-06-27',
          acne: 3,
          redness: 2,
          notes: 'Test log for deletion'
        })
      });
      
      const logData = await logRes.json();
      console.log('Created Log ID:', logData._id);

      // 2. Delete the log
      console.log('Issuing DELETE request...');
      const deleteRes = await fetch(`http://localhost:5999/skinlog/${logData._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const deleteData = await deleteRes.json();
      console.log('DELETE response status:', deleteRes.status);
      console.log('DELETE response body:', deleteData);

      // Check DB
      const checkLog = await SkinLog.findById(logData._id);
      console.log('Does log still exist in DB?', !!checkLog);

    } catch (err) {
      console.error('Test execution failed:', err);
    } finally {
      // Cleanup
      await User.deleteMany({ email });
      await SkinLog.deleteMany({ userId: user._id });
      server.close();
      await mongoose.connection.close();
      console.log('Test completed and database cleaned.');
    }
  });
};

runTest();
