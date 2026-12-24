const mongoose = require('mongoose');

const ORDER_STATUSES = [
  'Order Placed',
  'Order Confirmed',
  'Seller Processing',
  'Packed',
  'Shipped',
  'In Transit',
  'Reached Nearest Delivery Hub',
  'Out for Delivery',
  'Delivered',
  'Cancellation Requested',
  'Cancelled',
  'Delivery Attempted',
  'Returned',
  'Refund Initiated',
  'Refunded'
];

const orderItemSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  name: { type: String, required: true },
  brand: { type: String, required: true },
  category: { type: String, required: true },
  image: { type: String, default: '' },
  unitPrice: { type: Number, required: true },
  mrp: { type: Number, default: 0 },
  discountPercent: { type: Number, default: 0 },
  quantity: { type: Number, required: true, min: 1 },
  itemTotal: { type: Number, required: true }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  invoiceNumber: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  items: {
    type: [orderItemSchema],
    validate: [arr => arr.length > 0, 'Order must contain at least one item']
  },
  shippingAddress: {
    fullName: { type: String, required: true },
    mobileNumber: { type: String, required: true },
    houseFlat: { type: String, required: true },
    streetArea: { type: String, required: true },
    landmark: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pinCode: { type: String, required: true },
    deliveryInstructions: { type: String, default: '' },
    addressType: { type: String, default: 'Home' }
  },
  pricing: {
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    deliveryCharges: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true }
  },
  paymentMethod: {
    type: String,
    enum: ['COD', 'ONLINE', 'WALLET'],
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Failed', 'Refund Initiated', 'Refunded'],
    default: 'Pending'
  },
  paymentDetails: {
    gateway: { type: String, default: '' },
    gatewayOrderId: { type: String, default: '' },
    gatewayPaymentId: { type: String, default: '' },
    signatureVerified: { type: Boolean, default: false },
    paidAt: { type: Date }
  },
  currentStatus: {
    type: String,
    enum: ORDER_STATUSES,
    default: 'Order Placed'
  },
  courierName: {
    type: String,
    default: ''
  },
  trackingNumber: {
    type: String,
    default: ''
  },
  trackingUrl: {
    type: String,
    default: ''
  },
  deliveryPartnerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPartner',
    default: null
  },
  expectedDeliveryDate: {
    type: Date
  },
  deliveredAt: {
    type: Date
  },
  deliveryConfirmation: {
    confirmedBy: { type: String, default: '' },
    confirmationRef: { type: String, default: '' },
    proofImage: { type: String, default: '' },
    notes: { type: String, default: '' },
    confirmedAt: { type: Date }
  },
  cancellationReason: {
    type: String,
    default: ''
  },
  cancelledAt: {
    type: Date
  },
  idempotencyKey: {
    type: String,
    sparse: true,
    unique: true
  }
}, {
  timestamps: true
});

orderSchema.statics.ORDER_STATUSES = ORDER_STATUSES;

module.exports = mongoose.model('Order', orderSchema);
