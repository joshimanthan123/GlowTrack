process.env.JWT_SECRET ||= require('node:crypto').randomBytes(32).toString('hex');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const User = require('./models/User');
const SkinLog = require('./models/SkinLog');
const skinRoutes = require('./routes/skinRoutes');
const authRoutes = require('./routes/authRoutes');

const runTest = async () => {
  console.log('--- Express End-to-End File Upload Test ---');
  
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
  const email = 'upload-route-test@glowtrack.com';
  await User.deleteMany({ email });
  
  // Create user
  const hashedPassword = await bcrypt.hash('password123', 10);
  const user = await User.create({
    name: 'Upload Tester',
    email,
    password: hashedPassword,
    role: 'patient',
    status: 'active'
  });
  
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
  console.log('Test user & token created.');

  // Create a dummy image file for testing
  const dummyFilePath = path.join(__dirname, 'dummy-test.png');
  fs.writeFileSync(dummyFilePath, 'dummy image content');
  console.log('Created temporary dummy image file.');

  // Start listening on port 5998
  const server = app.listen(5998, async () => {
    console.log('Test server listening on port 5998.');
    
    try {
      // 1. Build multipart body
      const formData = new FormData();
      formData.append('date', '2026-06-27');
      formData.append('acne', '2');
      formData.append('notes', 'Multipart file upload test');
      
      const fileStream = new Blob([fs.readFileSync(dummyFilePath)], { type: 'image/png' });
      formData.append('image', fileStream, 'dummy-test.png');

      console.log('Issuing POST multipart/form-data request...');
      const uploadRes = await fetch('http://localhost:5998/skinlog', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      const uploadData = await uploadRes.json();
      console.log('Upload response status:', uploadRes.status);
      console.log('Upload response body:', uploadData);

      // Check DB
      const checkLog = await SkinLog.findById(uploadData._id);
      console.log('Does log exist in DB?', !!checkLog);
      if (checkLog) {
        console.log('Saved Image URL:', checkLog.imageUrl);
      }

    } catch (err) {
      console.error('Test execution failed:', err);
    } finally {
      // Cleanup
      if (fs.existsSync(dummyFilePath)) {
        fs.unlinkSync(dummyFilePath);
      }
      await User.deleteMany({ email });
      await SkinLog.deleteMany({ userId: user._id });
      server.close();
      await mongoose.connection.close();
      console.log('Test completed and database cleaned.');
    }
  });
};

runTest();
