require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const Prescription = require('../models/Prescription');
const PharmacyDispense = require('../models/PharmacyDispense');
const StockMovement = require('../models/StockMovement');
const PharmacyAuditLog = require('../models/PharmacyAuditLog');
const Notification = require('../models/Notification');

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
    return { status: res.status, data };
  };

  const ts = Date.now();
  const createdUserIds = [];
  const createdMedIds = [];
  const createdRxIds = [];

  try {
    console.log('--- Running GlowTrack Pharmacy E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [adminUser, doctorUser, patientUser] = await User.create([
      { name: 'Test Dev', email: `e2e_dev_${ts}@test.com`, password: hash, role: 'developer', status: 'active', isApproved: true },
      { name: 'Test Doctor', email: `e2e_doc_${ts}@test.com`, password: hash, role: 'doctor', status: 'active', isApproved: true },
      { name: 'Test Patient', email: `e2e_pat_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true }
    ]);
    createdUserIds.push(adminUser._id, doctorUser._id, patientUser._id);

    const adminLogin = await req('POST', '/login', { email: adminUser.email, password: 'TestPass123!' });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const docLogin = await req('POST', '/login', { email: doctorUser.email, password: 'TestPass123!' });
    assert.strictEqual(docLogin.status, 200);
    const docToken = docLogin.data.token;

    const patLogin = await req('POST', '/login', { email: patientUser.email, password: 'TestPass123!' });
    assert.strictEqual(patLogin.status, 200);
    const patToken = patLogin.data.token;

    // Test 1: Public pharmacist registration is blocked; Admin creates pharmacist
    const pubPharm = await req('POST', '/register', {
      name: 'Blocked Pharm',
      email: `blocked_pharm_${ts}@test.com`,
      password: 'Password123!',
      role: 'pharmacist'
    });
    assert.strictEqual(pubPharm.status, 403, 'Public pharmacist registration must be rejected');

    const createPharm = await req('POST', '/developer/users', {
      name: 'Test Pharmacist',
      email: `e2e_pharm_${ts}@test.com`,
      password: 'TempPass123!',
      mobileNumber: '9998887776',
      role: 'pharmacist'
    }, adminToken);
    assert.strictEqual(createPharm.status, 201, `Admin create pharmacist failed: ${JSON.stringify(createPharm.data)}`);
    assert.strictEqual(createPharm.data.mustChangePassword, true);
    createdUserIds.push(createPharm.data._id);
    console.log('PASS Test 1: Admin creates pharmacist & public registration blocked');

    // Test 2: Pharmacist logs in and changes temporary password
    const pharmLogin = await req('POST', '/login', { email: `e2e_pharm_${ts}@test.com`, password: 'TempPass123!' });
    assert.strictEqual(pharmLogin.status, 200);
    assert.strictEqual(pharmLogin.data.role, 'pharmacist');
    assert.strictEqual(pharmLogin.data.mustChangePassword, true);
    const pharmToken = pharmLogin.data.token;

    const pwUpdate = await req('PUT', '/profile', { password: 'NewPharmPass123!' }, pharmToken);
    assert.strictEqual(pwUpdate.status, 200);
    assert.strictEqual(pwUpdate.data.mustChangePassword, false);
    console.log('PASS Test 2: Pharmacist login & temporary password change');

    // Test 3: Unauthorized patient cannot access Pharmacy APIs
    const unauth1 = await req('GET', '/pharmacy/prescriptions', null, patToken);
    assert.strictEqual(unauth1.status, 403);
    const unauth2 = await req('POST', '/pharmacy/medicines', { name: 'Hack', unitPrice: 10 }, patToken);
    assert.strictEqual(unauth2.status, 403);
    console.log('PASS Test 3: Unauthorized patient blocked from pharmacy APIs');

    // Setup medicine & batches (1 expired, 1 earlier expiry FEFO, 1 later expiry)
    const medRes = await req('POST', '/pharmacy/medicines', {
      name: `Tretinoin E2E ${ts}`,
      genericName: 'Tretinoin',
      brand: 'GlowDerm',
      manufacturer: 'GlowLabs',
      category: 'Topical Retinoid',
      dosageForm: 'Cream',
      strength: '0.025%',
      unitPrice: 20,
      taxRate: 5,
      lowStockThreshold: 5
    }, pharmToken);
    assert.strictEqual(medRes.status, 201);
    const medId = medRes.data._id;
    createdMedIds.push(medId);

    // Duplicate medicine blocked
    const dupMed = await req('POST', '/pharmacy/medicines', {
      name: `tretinoin e2e ${ts}`,
      dosageForm: 'Cream',
      strength: '0.025%',
      unitPrice: 20
    }, pharmToken);
    assert.strictEqual(dupMed.status, 400);

    const pastDate = new Date(Date.now() - 10 * 86400000);
    const expiredBatchDoc = await MedicineBatch.create({
      medicineId: medId,
      batchNumber: `EXP-${ts}`,
      expiryDate: pastDate,
      quantity: 10,
      initialQuantity: 10,
      costPrice: 5,
      sellingPrice: 20,
      supplier: 'SecretSupplier'
    });

    const b1Res = await req('POST', '/pharmacy/batches', {
      medicineId: medId,
      batchNumber: `FEFO-1-${ts}`,
      expiryDate: new Date(Date.now() + 20 * 86400000).toISOString(),
      quantity: 5,
      costPrice: 8,
      supplier: 'MedSupplyCo'
    }, pharmToken);
    assert.strictEqual(b1Res.status, 201);

    const b2Res = await req('POST', '/pharmacy/batches', {
      medicineId: medId,
      batchNumber: `LATE-2-${ts}`,
      expiryDate: new Date(Date.now() + 180 * 86400000).toISOString(),
      quantity: 10,
      costPrice: 8,
      supplier: 'MedSupplyCo'
    }, pharmToken);
    assert.strictEqual(b2Res.status, 201);

    // Test 4 & 5: Doctor creates DRAFT (not in pharmacy) then FINALIZES -> Pharmacy receives
    const draftRx = await req('POST', '/prescription', {
      patientId: patientUser._id,
      diagnosis: 'Acne Vulgaris',
      items: [{ medicineId: medId, medicineName: medRes.data.name, dosage: '0.025%', frequency: 'Nightly', duration: '30 days', quantity: 4 }],
      status: 'DRAFT'
    }, docToken);
    assert.strictEqual(draftRx.status, 201);
    createdRxIds.push(draftRx.data._id);

    const queueBefore = await req('GET', '/pharmacy/prescriptions', null, pharmToken);
    assert(!queueBefore.data.some((r) => r._id === draftRx.data._id), 'DRAFT rx must not reach pharmacy');

    const finalizeRx = await req('PUT', `/prescription/${draftRx.data._id}`, { status: 'FINALIZED' }, docToken);
    assert.strictEqual(finalizeRx.status, 200);
    assert.strictEqual(finalizeRx.data.status, 'FINALIZED');

    const queueAfter = await req('GET', '/pharmacy/prescriptions', null, pharmToken);
    const rxInQueue = queueAfter.data.find((r) => r._id === draftRx.data._id);
    assert(rxInQueue, 'Finalized prescription must appear in pharmacy queue');
    console.log('PASS Test 4 & 5: Draft excluded, Finalized prescription received by pharmacy');

    // Test 6 & 7: Check availability & transition to PREPARING
    const rxDetail = await req('GET', `/pharmacy/prescriptions/${draftRx.data._id}`, null, pharmToken);
    assert.strictEqual(rxDetail.status, 200);
    assert.strictEqual(rxDetail.data.prescription.items[0].availableStock, 15); // 5 + 10 (expired 10 excluded!)

    const prepRes = await req('PATCH', `/pharmacy/prescriptions/${draftRx.data._id}/status`, { pharmacyStatus: 'PREPARING' }, pharmToken);
    assert.strictEqual(prepRes.status, 200);
    assert.strictEqual(prepRes.data.prescription.pharmacyStatus, 'PREPARING');
    console.log('PASS Test 6 & 7: Availability check excludes expired stock & status -> PREPARING');

    // Test 14a: Expired batch & insufficient-stock dispensing rejected
    const expAttempt = await req('POST', `/pharmacy/prescriptions/${draftRx.data._id}/dispense`, {
      items: [{ prescriptionItemId: rxInQueue.items[0]._id, quantity: 1, batchId: expiredBatchDoc._id }]
    }, pharmToken);
    assert.strictEqual(expAttempt.status, 400, 'Expired batch dispensing must be rejected');

    const negAdj = await req('POST', `/pharmacy/batches/${b1Res.data._id}/adjust`, {
      quantityDelta: -999,
      type: 'ADJUSTMENT',
      reason: 'Invalid negative test'
    }, pharmToken);
    assert.strictEqual(negAdj.status, 400, 'Negative stock adjustment must be rejected');

    // Test 16 & 8: Partial dispensing (2 of 4) using FEFO batch
    const partialDisp = await req('POST', `/pharmacy/prescriptions/${draftRx.data._id}/dispense`, {
      items: [{ prescriptionItemId: rxInQueue.items[0]._id, quantity: 2 }]
    }, pharmToken);
    assert.strictEqual(partialDisp.status, 201);
    assert.strictEqual(partialDisp.data.prescription.pharmacyStatus, 'PARTIALLY_DISPENSED');
    assert.strictEqual(partialDisp.data.bill.dispenseStatus, 'PARTIAL');

    const b1Check = await MedicineBatch.findById(b1Res.data._id).lean();
    assert.strictEqual(b1Check.quantity, 3, 'FEFO batch should deduct 2 leaving 3');

    // Complete remaining 2
    const completeDisp = await req('POST', `/pharmacy/prescriptions/${draftRx.data._id}/dispense`, {
      items: [{ prescriptionItemId: rxInQueue.items[0]._id, quantity: 2 }]
    }, pharmToken);
    assert.strictEqual(completeDisp.status, 201);
    assert.strictEqual(completeDisp.data.prescription.pharmacyStatus, 'READY_FOR_COLLECTION');

    const markColl = await req('PATCH', `/pharmacy/prescriptions/${draftRx.data._id}/mark-collected`, {}, pharmToken);
    assert.strictEqual(markColl.status, 200);
    assert.strictEqual(markColl.data.prescription.pharmacyStatus, 'DISPENSED');
    console.log('PASS Test 8 & 16: FEFO batch deduction & partial dispensing completed');

    // Test 15a: Duplicate dispensing prevented
    const dupDisp = await req('POST', `/pharmacy/prescriptions/${draftRx.data._id}/dispense`, {
      items: [{ prescriptionItemId: rxInQueue.items[0]._id, quantity: 1 }]
    }, pharmToken);
    assert.strictEqual(dupDisp.status, 400, 'Duplicate dispensing must be rejected');

    // Test 9 & 10 & 15b: Bill generated, failed online payment NOT marked PAID, then CASH paid, duplicate payment prevented
    const billId = completeDisp.data.bill._id;
    assert.strictEqual(completeDisp.data.bill.subtotal, 40);
    assert.strictEqual(completeDisp.data.bill.taxAmount, 2);
    assert.strictEqual(completeDisp.data.bill.totalAmount, 42);

    const failedPay = await req('POST', `/pharmacy/bills/${billId}/pay`, {
      paymentMethod: 'ONLINE',
      status: 'FAILED',
      failureReason: 'Gateway timeout'
    }, pharmToken);
    assert.strictEqual(failedPay.status, 402);
    assert.strictEqual(failedPay.data.bill.paymentStatus, 'FAILED');

    const okPay = await req('POST', `/pharmacy/bills/${billId}/pay`, {
      paymentMethod: 'UPI',
      paymentRef: `UPI-${ts}`
    }, pharmToken);
    assert.strictEqual(okPay.status, 200);
    assert.strictEqual(okPay.data.bill.paymentStatus, 'PAID');

    const dupPay = await req('POST', `/pharmacy/bills/${billId}/pay`, { paymentMethod: 'CASH' }, pharmToken);
    assert.strictEqual(dupPay.status, 400, 'Duplicate billing must be rejected');
    console.log('PASS Test 9, 10, 14, 15: Billing, failed online guard, duplicate dispense/bill prevention');

    // Test 11 & 12: Patient receives notifications, views bills, and internal batch/cost/supplier hidden
    const patNotifs = await req('GET', '/notifications', null, patToken);
    assert.strictEqual(patNotifs.status, 200);
    assert(patNotifs.data.length > 0, 'Patient must receive pharmacy notifications');

    const patBills = await req('GET', '/pharmacy/bills', null, patToken);
    assert.strictEqual(patBills.status, 200);
    assert(patBills.data.length >= 2);

    const patRxDetail = await req('GET', `/pharmacy/prescriptions/${draftRx.data._id}`, null, patToken);
    assert.strictEqual(patRxDetail.status, 200);
    assert.strictEqual(patRxDetail.data.prescription.items[0].batches.length, 0, 'Patient must not see internal batches/costPrice/supplier');
    console.log('PASS Test 11 & 12: Patient notifications, bills, and internal cost/supplier privacy');

    // Test 13: Admin monitors pharmacy & cannot dispense
    const adminRep = await req('GET', '/pharmacy/reports', null, adminToken);
    assert.strictEqual(adminRep.status, 200);
    assert(adminRep.data.summary.todaysRevenue >= 42);
    const adminDispAttempt = await req('POST', `/pharmacy/prescriptions/${draftRx.data._id}/dispense`, { items: [] }, adminToken);
    assert.strictEqual(adminDispAttempt.status, 403, 'Admin must not dispense medicines');
    console.log('PASS Test 13: Admin monitoring works & admin dispense blocked');

    // Test 17: Cancelled prescriptions cannot be dispensed
    const cancelRx = await req('POST', '/prescription', {
      patientId: patientUser._id,
      diagnosis: 'To Cancel',
      items: [{ medicineId: medId, medicineName: medRes.data.name, quantity: 1 }],
      status: 'FINALIZED'
    }, docToken);
    createdRxIds.push(cancelRx.data._id);
    const doCancel = await req('PATCH', `/prescription/${cancelRx.data._id}/cancel`, { reason: 'Changed plan' }, docToken);
    assert.strictEqual(doCancel.status, 200);

    const dispCancelled = await req('POST', `/pharmacy/prescriptions/${cancelRx.data._id}/dispense`, {
      items: [{ prescriptionItemId: cancelRx.data.items[0]._id, quantity: 1 }]
    }, pharmToken);
    assert.strictEqual(dispCancelled.status, 400, 'Cancelled prescription must not be dispensed');
    console.log('PASS Test 17: Cancelled prescriptions cannot be dispensed');

    // Test 18: Existing health & appointment endpoints remain functional
    const health = await req('GET', '/health');
    assert.strictEqual(health.status, 200);
    const appts = await req('GET', '/appointment', null, patToken);
    assert.strictEqual(appts.status, 200);
    console.log('PASS Test 18: Existing health and appointment endpoints operational');

    console.log('ALL 18 E2E TESTS PASSED!');
  } finally {
    // Cleanup test data
    await PharmacyDispense.deleteMany({ prescriptionId: { $in: createdRxIds } });
    await StockMovement.deleteMany({ medicineId: { $in: createdMedIds } });
    await MedicineBatch.deleteMany({ medicineId: { $in: createdMedIds } });
    await Medicine.deleteMany({ _id: { $in: createdMedIds } });
    await Prescription.deleteMany({ _id: { $in: createdRxIds } });
    await Notification.deleteMany({ userId: { $in: createdUserIds } });
    await PharmacyAuditLog.deleteMany({ actorId: { $in: createdUserIds } });
    await User.deleteMany({ _id: { $in: createdUserIds } });
    server.close();
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
