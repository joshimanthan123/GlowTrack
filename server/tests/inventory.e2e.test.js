require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';

const app = require('../app');
const User = require('../models/User');
const Product = require('../models/Product');
const Address = require('../models/Address');
const Order = require('../models/Order');
const OrderStatusHistory = require('../models/OrderStatusHistory');
const ProductInventoryHistory = require('../models/ProductInventoryHistory');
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
  const createdProductIds = [];
  const createdAddressIds = [];
  const createdOrderIds = [];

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

    const [addr1, addr2] = await Address.create([
      {
        userId: patient1._id,
        fullName: 'Patient One',
        mobileNumber: '9990001111',
        houseFlat: '101',
        streetArea: 'Clinic Road',
        city: 'Mumbai',
        state: 'MH',
        pinCode: '400001',
        isDefault: true
      },
      {
        userId: patient2._id,
        fullName: 'Patient Two',
        mobileNumber: '9990002222',
        houseFlat: '202',
        streetArea: 'Skin Ave',
        city: 'Pune',
        state: 'MH',
        pinCode: '411001',
        isDefault: true
      }
    ]);
    createdAddressIds.push(addr1._id, addr2._id);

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
    assert.strictEqual(createRes.status, 201, `Create product failed: ${JSON.stringify(createRes.data)}`);
    const productId = createRes.data._id;
    createdProductIds.push(productId);
    assert.strictEqual(createRes.data.stockQuantity, 20);
    assert.strictEqual(createRes.data.stockStatus, 'In Stock');

    const patList1 = await req('GET', '/api/products', null, pat1Token);
    assert.strictEqual(patList1.status, 200);
    const patProd1 = patList1.data.find((p) => p._id === productId);
    assert.ok(patProd1, 'Patient must see newly added active product');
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

    const patProd2 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd2.stockQuantity, 5);
    assert.strictEqual(patProd2.stockStatus, 'Low Stock');
    console.log('PASS Scenario 2: Admin changes quantity to 5 -> Patient sees updated quantity & Low Stock');

    // Scenario 3: Admin changes quantity to 0 -> Patient sees Out of Stock
    const patch0 = await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 0,
      reason: 'Cleared stock'
    }, adminToken);
    assert.strictEqual(patch0.status, 200);
    assert.strictEqual(patch0.data.stockStatus, 'Out of Stock');

    const patProd3 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd3.stockQuantity, 0);
    assert.strictEqual(patProd3.stockStatus, 'Out of Stock');
    console.log('PASS Scenario 3: Admin changes quantity to 0 -> Patient sees Out of Stock');

    // Scenario 4: Admin changes quantity from 0 to 10 -> Patient sees In Stock
    const patch10 = await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 10,
      reason: 'Restocked 10 units'
    }, adminToken);
    assert.strictEqual(patch10.status, 200);
    assert.strictEqual(patch10.data.stockStatus, 'In Stock');

    const patProd4 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd4.stockQuantity, 10);
    assert.strictEqual(patProd4.stockStatus, 'In Stock');
    console.log('PASS Scenario 4: Admin changes quantity 0 -> 10 -> Patient sees In Stock');

    // Scenario 5: Patient purchases 2 units -> Stock decreases by 2
    const order1Res = await req('POST', '/orders/place', {
      addressId: addr1._id,
      paymentMethod: 'COD',
      items: [{ productId, quantity: 2 }]
    }, pat1Token);
    assert.strictEqual(order1Res.status, 201, `Order 1 failed: ${JSON.stringify(order1Res.data)}`);
    createdOrderIds.push(order1Res.data.order._id);

    const patProd5 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd5.stockQuantity, 8);
    console.log('PASS Scenario 5: Patient purchases 2 units -> Stock decreases from 10 to 8');

    // Extra check: Order status change must NOT deduct stock again
    const statusUpdateRes = await req('PUT', `/orders/admin/${order1Res.data.order._id}/status`, {
      status: 'Order Confirmed',
      description: 'Confirmed by admin'
    }, adminToken);
    assert.strictEqual(statusUpdateRes.status, 200);
    const patProdAfterStatus = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProdAfterStatus.stockQuantity, 8, 'Order status change must not deduct stock again');
    console.log('PASS Extra: Order status change does not deduct stock again');

    // Scenario 6: Patient attempts to purchase more than available -> Rejected
    const overOrderRes = await req('POST', '/orders/place', {
      addressId: addr1._id,
      paymentMethod: 'COD',
      items: [{ productId, quantity: 99 }]
    }, pat1Token);
    assert.strictEqual(overOrderRes.status, 400, 'Over-quantity purchase must be rejected');
    const patProd6 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd6.stockQuantity, 8);
    console.log('PASS Scenario 6: Purchase exceeding available stock rejected');

    // Scenario 7: Two patients attempt to purchase the last unit simultaneously -> Only one succeeds
    await req('PATCH', `/api/products/${productId}/stock`, {
      stockQuantity: 1,
      reason: 'Set to last unit for concurrency test'
    }, adminToken);

    const [sim1, sim2] = await Promise.all([
      req('POST', '/orders/place', {
        addressId: addr1._id,
        paymentMethod: 'COD',
        items: [{ productId, quantity: 1 }]
      }, pat1Token),
      req('POST', '/orders/place', {
        addressId: addr2._id,
        paymentMethod: 'COD',
        items: [{ productId, quantity: 1 }]
      }, pat2Token)
    ]);

    const statuses = [sim1.status, sim2.status].sort();
    assert.deepStrictEqual(statuses, [201, 400], `Expected one 201 and one 400, got ${JSON.stringify(statuses)}`);
    if (sim1.status === 201) createdOrderIds.push(sim1.data.order._id);
    if (sim2.status === 201) createdOrderIds.push(sim2.data.order._id);

    const patProd7 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd7.stockQuantity, 0);
    assert.strictEqual(patProd7.stockStatus, 'Out of Stock');
    console.log('PASS Scenario 7: Concurrent last-unit purchase -> Only 1 succeeds, stock is 0');

    // Scenario 8: Patient cancels an eligible order -> Stock restored exactly once (even on concurrent cancel)
    const cancelToken = sim1.status === 201 ? pat1Token : pat2Token;
    const cancelOrderId = sim1.status === 201 ? sim1.data.order._id : sim2.data.order._id;

    const [c1, c2] = await Promise.all([
      req('POST', `/orders/${cancelOrderId}/cancel`, { reason: 'Changed my mind' }, cancelToken),
      req('POST', `/orders/${cancelOrderId}/cancel`, { reason: 'Duplicate cancel' }, cancelToken)
    ]);
    const cancelStatuses = [c1.status, c2.status].sort();
    assert.deepStrictEqual(cancelStatuses, [200, 400], `Expected one 200 and one 400 on concurrent cancel, got ${JSON.stringify(cancelStatuses)}`);

    const patProd8 = (await req('GET', `/api/products/${productId}`, null, pat1Token)).data;
    assert.strictEqual(patProd8.stockQuantity, 1, 'Stock must be restored exactly once');
    console.log('PASS Scenario 8: Eligible order cancelled -> Stock restored exactly once');

    // Scenario 9: Product with missing legacy stock information -> Admin sees Inventory Setup Required
    const legacyProd = await Product.create({
      userId: adminUser._id,
      name: `Legacy Product ${ts}`,
      brand: 'OldBrand',
      category: 'Cleanser',
      price: 12,
      status: 'Active'
      // Intentionally omit stockQuantity and stock
    });
    createdProductIds.push(legacyProd._id);

    const invRes = await req('GET', '/api/admin/inventory', null, adminToken);
    assert.strictEqual(invRes.status, 200);
    const foundLegacy = invRes.data.products.find((p) => p._id === String(legacyProd._id));
    assert.ok(foundLegacy, 'Legacy product must appear in admin inventory');
    assert.strictEqual(foundLegacy.inventorySetupRequired, true);
    assert.strictEqual(foundLegacy.stockStatus, 'Inventory Setup Required');
    console.log('PASS Scenario 9: Legacy product with missing stock -> Admin sees Inventory Setup Required');

    // History check
    const histRes = await req('GET', `/api/admin/inventory/history?productId=${productId}`, null, adminToken);
    assert.strictEqual(histRes.status, 200);
    assert.ok(histRes.data.length >= 6, 'Inventory history must record all updates, purchases, and restorations');
    console.log(`PASS History check: ${histRes.data.length} audit entries recorded`);

    console.log('ALL INVENTORY E2E TESTS PASSED!');
  } finally {
    // Cleanup test records
    if (createdOrderIds.length) {
      await OrderStatusHistory.deleteMany({ order: { $in: createdOrderIds } });
      await Order.deleteMany({ _id: { $in: createdOrderIds } });
    }
    if (createdProductIds.length) {
      await ProductInventoryHistory.deleteMany({ productId: { $in: createdProductIds } });
      await Product.deleteMany({ _id: { $in: createdProductIds } });
    }
    if (createdAddressIds.length) {
      await Address.deleteMany({ _id: { $in: createdAddressIds } });
    }
    if (createdUserIds.length) {
      await Notification.deleteMany({ userId: { $in: createdUserIds } });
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
