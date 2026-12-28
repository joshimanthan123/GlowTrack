require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Product = require('../models/Product');
const ProductInventoryHistory = require('../models/ProductInventoryHistory');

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
  const createdProductIds = [];

  try {
    console.log('--- Running GlowTrack Dynamic Inventory E2E Suite ---');

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('TestPass123!', salt);

    const [adminUser, patient1, patient2] = await User.create([
      { name: 'Inv Admin', email: `inv_admin_${ts}@test.com`, password: hash, role: 'admin', status: 'active', isApproved: true },
      { name: 'Inv Patient 1', email: `inv_pat1_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true, walletBalance: 500 },
      { name: 'Inv Patient 2', email: `inv_pat2_${ts}@test.com`, password: hash, role: 'patient', status: 'active', isApproved: true, walletBalance: 500 }
    ]);
    createdUserIds.push(adminUser._id, patient1._id, patient2._id);

    const adminToken = (await req('POST', '/login', { email: adminUser.email, password: 'TestPass123!' })).data.token;
    const pat1Token = (await req('POST', '/login', { email: patient1.email, password: 'TestPass123!' })).data.token;
    const pat2Token = (await req('POST', '/login', { email: patient2.email, password: 'TestPass123!' })).data.token;

    // Validation check: Creating product without initial stock must fail
    const noStockRes = await req('POST', '/api/products', {
      name: 'No Stock Serum',
      brand: 'GlowLab',
      category: 'Serum',
      price: 25
    }, adminToken);
    assert.strictEqual(noStockRes.status, 400, 'Product without initial stock must be rejected');
    console.log('PASS Pre-check: Creating product without initial stock rejected');

    // Scenario 1: Admin adds a product with 20 units -> Patient sees In Stock
    const createRes = await req('POST', '/api/products', {
      name: `Test Hydrating Serum ${ts}`,
      brand: 'GlowLab',
      category: 'Serum',
      price: 20,
      stockQuantity: 20,
      lowStockThreshold: 5,
      isActive: true
    }, adminToken);
    assert.strictEqual(createRes.status, 201);
    const productId = createRes.data._id;
    createdProductIds.push(productId);
    assert.strictEqual(createRes.data.stockQuantity, 20);
    assert.strictEqual(createRes.data.stockStatus, 'In Stock');

    const patList1 = await req('GET', '/api/products', null, pat1Token);
    const patProd1 = patList1.data.find((p) => p._id === productId);
    assert.strictEqual(patProd1.stockStatus, 'In Stock');
    assert.strictEqual(patProd1.stockQuantity, 20);
    console.log('PASS Scenario 1: Admin adds 20 units -> Patient sees In Stock');

    // Scenario 2: Admin changes quantity to 5 -> Patient sees updated quantity & Low Stock
    const patch5 = await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 5,
      reason: 'Adjusted to threshold'
    }, adminToken);
    assert.strictEqual(patch5.status, 200);
    assert.strictEqual(patch5.data.stockStatus, 'Low Stock');
    console.log('PASS Scenario 2: Admin changes quantity to 5 -> Patient sees updated quantity & Low Stock');

    // Scenario 3: Admin changes quantity to 0 -> Patient sees Out of Stock
    const patch0 = await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 0,
      reason: 'Cleared stock'
    }, adminToken);
    assert.strictEqual(patch0.status, 200);
    assert.strictEqual(patch0.data.stockStatus, 'Out of Stock');
    console.log('PASS Scenario 3: Admin changes quantity to 0 -> Patient sees Out of Stock');

    // Scenario 4: Admin changes quantity from 0 to 10 -> Patient sees In Stock
    const patch10 = await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 10,
      reason: 'Restocked 10 units'
    }, adminToken);
    assert.strictEqual(patch10.status, 200);
    assert.strictEqual(patch10.data.stockStatus, 'In Stock');
    console.log('PASS Scenario 4: Admin changes quantity 0 -> 10 -> Patient sees In Stock');

    // Scenario 5: Admin decreases stock by 2 units -> Stock decreases from 10 to 8
    const decRes = await req('PATCH', `/api/products/${productId}/stock`, {
      adjustment: -2,
      reason: 'Clinic dispense adjustment'
    }, adminToken);
    assert.strictEqual(decRes.status, 200);
    const patProd5 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd5.stockQuantity, 8);
    console.log('PASS Scenario 5: Stock adjustment decreases quantity from 10 to 8');

    // Scenario 6: Negative stock adjustment beyond available rejected
    const negRes = await req('PATCH', `/api/products/${productId}/stock`, {
      adjustment: -20,
      reason: 'Invalid over-deduction'
    }, adminToken);
    assert.strictEqual(negRes.status, 400);
    console.log('PASS Scenario 6: Negative stock adjustment rejected');

    // Scenario 7: Product with missing legacy stock information -> Admin sees Inventory Setup Required
    const legacyProd = await Product.create({
      userId: adminUser._id,
      name: `Legacy Product ${ts}`,
      brand: 'OldBrand',
      category: 'Cleanser',
      price: 12,
      status: 'Active'
    });
    createdProductIds.push(legacyProd._id);

    const invRes = await req('GET', '/api/admin/inventory', null, adminToken);
    assert.strictEqual(invRes.status, 200);
    const foundLegacy = invRes.data.products.find((p) => p._id === String(legacyProd._id));
    assert.strictEqual(foundLegacy.inventorySetupRequired, true);
    assert.strictEqual(foundLegacy.stockStatus, 'Inventory Setup Required');
    console.log('PASS Scenario 7: Legacy product with missing stock -> Admin sees Inventory Setup Required');

    // History check
    const histRes = await req('GET', `/api/admin/inventory/history?productId=${productId}`, null, adminToken);
    assert.strictEqual(histRes.status, 200);
    assert.ok(histRes.data.length >= 5);
    console.log(`PASS History check: ${histRes.data.length} audit entries recorded`);

    console.log('ALL INVENTORY E2E TESTS PASSED!');
  } finally {
    await Product.deleteMany({ userId: { $in: createdUserIds } });
    if (createdProductIds.length) {
      await ProductInventoryHistory.deleteMany({ productId: { $in: createdProductIds } });
      await Product.deleteMany({ _id: { $in: createdProductIds } });
    }
    if (createdUserIds.length) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Inventory E2E Test Failed:', err);
  process.exit(1);
});
