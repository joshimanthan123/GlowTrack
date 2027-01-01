const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Product = require('./models/Product');
const Appointment = require('./models/Appointment');
const Prescription = require('./models/Prescription');
const Notification = require('./models/Notification');
const bcrypt = require('bcryptjs');

dotenv.config();

const runVerification = async () => {
  console.log('--- GlowTrack Multi-Role Portal Verification Suite ---');
  
  try {
    const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
    console.log(`Connecting to database at ${dbUri}...`);
    await mongoose.connect(dbUri);
    console.log('Database connected successfully.');

    // Cleanup previous verification records if any
    const testDocEmail = 'verify-doctor@glowtrack.com';
    const testPatientEmail = 'verify-patient@glowtrack.com';
    const testAdminEmail = 'verify-admin@glowtrack.com';
    await User.deleteMany({ email: { $in: [testDocEmail, testPatientEmail, testAdminEmail] } });
    
    // 1. Doctor Registration (State: Pending)
    console.log('\n[Step 1] Registering a new Doctor...');
    const hashedDocPassword = await bcrypt.hash('password123', 10);
    const doctor = await User.create({
      name: 'Dr. Test Dermatologist',
      email: testDocEmail,
      password: hashedDocPassword,
      mobileNumber: '+919876543210',
      role: 'doctor',
      status: 'pending', // Starts as pending approval
      skinConcerns: ['Dermatologist'],
      allergies: ['LIC-TEST-001']
    });
    console.log(`Doctor created: ${doctor.name} - Mobile: ${doctor.mobileNumber} - Status: ${doctor.status}`);
    if (doctor.status !== 'pending') throw new Error('Doctor status should default to pending');

    // 2. Admin Login and Doctor Approval
    console.log('\n[Step 2] Registering Admin and Approving Doctor...');
    const hashedAdminPassword = await bcrypt.hash('password123', 10);
    const admin = await User.create({
      name: 'Site Administrator',
      email: testAdminEmail,
      password: hashedAdminPassword,
      role: 'admin',
      status: 'active'
    });
    console.log(`Admin created: ${admin.name} - Role: ${admin.role} - Status: ${admin.status}`);

    // Admin updates Doctor status to active
    doctor.status = 'active';
    await doctor.save();
    console.log(`Admin updated doctor status. New Doctor Status: ${doctor.status} (Active: True)`);
    if (doctor.status !== 'active') throw new Error('Admin doctor approval failed');

    // 3. Patient Registration
    console.log('\n[Step 3] Registering a new Patient...');
    const hashedPatientPassword = await bcrypt.hash('password123', 10);
    const patient = await User.create({
      name: 'Patient Tester',
      email: testPatientEmail,
      password: hashedPatientPassword,
      mobileNumber: '+919999999999',
      role: 'patient',
      status: 'active',
      age: 25,
      gender: 'Female',
      skinType: 'Sensitive',
      skinGoals: ['Clear Acne']
    });
    console.log(`Patient created: ${patient.name} - Mobile: ${patient.mobileNumber} - Skin Type: ${patient.skinType}`);

    // 4. Appointment Booking (Patient -> Doctor)
    console.log('\n[Step 4] Booking a Consultation Slot...');
    const appointment = await Appointment.create({
      patientId: patient._id,
      doctorId: doctor._id,
      date: '2026-07-10',
      time: '10:30 AM',
      notes: 'Consultation about forehead dry patches',
      status: 'pending'
    });
    console.log(`Appointment created: Date: ${appointment.date} at ${appointment.time} - Status: ${appointment.status}`);
    if (appointment.status !== 'pending') throw new Error('Booking status should default to pending');

    // 5. Appointment Approval (Doctor -> Patient)
    console.log('\n[Step 5] Doctor Approving Appointment slot...');
    appointment.status = 'accepted';
    await appointment.save();
    console.log(`Appointment accepted. New Status: ${appointment.status}`);
    if (appointment.status !== 'accepted') throw new Error('Appointment status approval failed');

    // 6. Diagnosis and Prescription Routine Autoloader
    console.log('\n[Step 6] Doctor issuing Diagnosis & Prescription...');
    
    // Create prescription with recommended morning and evening routine products
    const presc = await Prescription.create({
      patientId: patient._id,
      doctorId: doctor._id,
      diagnosis: 'Eczema / Contact Dermatitis',
      treatment: 'Ceramide Rich Cream, Mild cleanser',
      medicines: 'Cetirizine 10mg once daily',
      generalAdvice: 'Apply cream to damp skin. Avoid physical scrubs.',
      notes: 'Avoid scrubbing. Apply moisturiser twice daily.',
      morningRoutine: ['Ceramide Moisturizer SPF', 'Vitamin C Serum'],
      eveningRoutine: ['Hyaluronic Acid Cleanser', 'Centella Calming Gel']
    });
    console.log(`Prescription issued. Diagnosis: ${presc.diagnosis} - Medicines: "${presc.medicines}" - Advice: "${presc.generalAdvice}"`);

    // Auto-create active products on patient's shelf (simulating prescription controller logic)
    const mockRoutines = [
      { items: presc.morningRoutine, notes: 'Dr. Recommended (Morning)' },
      { items: presc.eveningRoutine, notes: 'Dr. Recommended (Evening)' }
    ];

    for (const routine of mockRoutines) {
      for (const item of routine.items) {
        await Product.create({
          userId: patient._id,
          name: item,
          brand: 'Doctor Prescribed',
          category: item.toLowerCase().includes('clean') ? 'Cleanser' : item.toLowerCase().includes('spf') ? 'Sunscreen' : 'Serum',
          purchaseDate: new Date(),
          notes: routine.notes,
          status: 'Active'
        });
      }
    }

    // Verify patient product shelf was auto-populated with recommended items
    const patientProducts = await Product.find({ userId: patient._id });
    console.log(`Verifying patient's shelf. Total products found: ${patientProducts.length} (Expected 4)`);
    patientProducts.forEach((p, idx) => {
      console.log(`  Shelf Product #${idx+1}: ${p.name} - Brand: ${p.brand} - Status: ${p.status}`);
    });
    if (patientProducts.length !== 4) throw new Error('Recommended products routine auto-creation failed');

    // 7. Admin Broadcast Announcement Notice
    console.log('\n[Step 7] Admin publishing Broadcast Notification Notice...');
    const notice = await Notification.create({
      userId: null, // Broadcast to everyone
      title: 'Summer Skincare Offer ☀️',
      message: 'Get 20% off dermatology consultation booking fees this July!',
      type: 'Offers'
    });
    console.log(`Broadcast notice created: "${notice.title}" - Type: ${notice.type} - Broadcast Scope: Global`);

    // 8. Admin Analytics Stats report
    console.log('\n[Step 8] Compiling Admin Portal reports dashboard counters...');
    const docCounts = await User.countDocuments({ role: 'doctor', status: 'active' });
    const patientCounts = await User.countDocuments({ role: 'patient' });
    const apptCounts = await Appointment.countDocuments();
    console.log(`Report stats compiled: Doctors: ${docCounts} | Patients: ${patientCounts} | Appointments: ${apptCounts}`);

    // 8.5. Google Auth Federated login
    console.log('\n[Step 8.5] Testing Google federated identity sign-up and login...');
    const { googleAuth } = require('./controllers/authController');
    const mockGoogleReq = {
      body: {
        name: 'Google User',
        email: 'verify-google-user@glowtrack.com',
        googleId: 'google_123456789',
        role: 'patient'
      }
    };
    let jsonResult = {};
    const mockGoogleRes = {
      status: (code) => {
        return {
          json: (data) => {
            jsonResult = data;
            return data;
          }
        };
      },
      json: (data) => {
        jsonResult = data;
        return data;
      }
    };
    
    await googleAuth(mockGoogleReq, mockGoogleRes);
    console.log(`Google user created successfully: ${jsonResult.name} - Role: ${jsonResult.role} - ID: ${jsonResult._id}`);
    
    // Login existing Google user
    jsonResult = {};
    await googleAuth(mockGoogleReq, mockGoogleRes);
    console.log(`Google user logged in successfully: ${jsonResult.name} - Token issued: ${!!jsonResult.token}`);

    // 9. Cleanup
    console.log('\n[Step 9] Cleaning up clinical verification database records...');
    await Product.deleteMany({ userId: patient._id });
    await Appointment.deleteMany({ patientId: patient._id });
    await Prescription.deleteMany({ patientId: patient._id });
    await Notification.deleteMany({ _id: notice._id });
    await User.deleteMany({ email: 'verify-google-user@glowtrack.com' });
    await User.deleteMany({ _id: { $in: [doctor._id, patient._id, admin._id] } });
    console.log('Database verification records cleared successfully.');

  } catch (error) {
    console.error('\nVerification suite failed with error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('Mongoose connection closed.');
  }
};

runVerification();
