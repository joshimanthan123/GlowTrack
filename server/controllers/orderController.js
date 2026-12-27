const crypto = require('crypto');
const Order = require('../models/Order');
const OrderStatusHistory = require('../models/OrderStatusHistory');
const Cart = require('../models/Cart');
const Address = require('../models/Address');
const Product = require('../models/Product');
const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const ReturnRequest = require('../models/ReturnRequest');
const Refund = require('../models/Refund');
const ClinicSettings = require('../models/ClinicSettings');
const emailTemplates = require('../utils/emailTemplates');
const { sendEmail } = require('../services/emailService');
const { recordInventoryHistory } = require('../utils/inventoryHelpers');
const {
  NON_CANCELLABLE_STATUSES,
  LIFECYCLE_MILESTONES,
  calculateOrderPricing,
  generateOrderIdentifiers,
  createOrderNotification,
  notifyAdmins
} = require('../utils/orderHelpers');

const findOrderByIdOrCode = async (idParam) => {
  if (!idParam) return null;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idParam);
  const query = isObjectId ? { $or: [{ _id: idParam }, { orderId: idParam }] } : { orderId: idParam };
  return Order.findOne(query)
    .populate('userId', 'name email mobileNumber')
    .populate('deliveryPartnerId', 'name contactNumber vehicleNumber hubLocation status');
};

const getPaymentSecret = () => {
  return process.env.RAZORPAY_KEY_SECRET || process.env.JWT_SECRET || 'supersecretglowtracktokenkey123!';
};

const verifyGatewaySignature = ({ gatewayOrderId, gatewayPaymentId, signature }) => {
  if (!gatewayOrderId || !gatewayPaymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', getPaymentSecret())
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
};

/**
 * Resolves and validates cart or direct items from the database.
 */
const resolveAndValidateItems = async (userId, directItems = null) => {
  let rawItems = [];
  let fromCart = false;

  if (Array.isArray(directItems) && directItems.length > 0) {
    rawItems = directItems.map((i) => ({
      productId: i.productId,
      quantity: Math.max(1, parseInt(i.quantity, 10) || 1)
    }));
  } else {
    const cart = await Cart.findOne({ userId });
    if (!cart || !cart.items.length) {
      throw new Error('Your cart is empty');
    }
    rawItems = cart.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity
    }));
    fromCart = true;
  }

  const catalogUsers = await User.find({ role: { $in: ['admin', 'doctor'] } }).select('_id');
  const catalogUserIds = catalogUsers.map((u) => u._id);

  const validatedItems = [];
  for (const raw of rawItems) {
    const product = await Product.findOne({
      _id: raw.productId,
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' },
      isActive: { $ne: false }
    });

    if (!product) {
      throw new Error('One or more products in your order are no longer available');
    }

    if (typeof product.stockQuantity !== 'number') {
      throw new Error(`${product.name} is currently unavailable (inventory setup required)`);
    }

    const availableStock = product.stockQuantity;
    if (availableStock < raw.quantity) {
      throw new Error(`Insufficient stock for ${product.name}. Available: ${availableStock}`);
    }

    const unitPrice = Number(product.price || 0);
    const mrp = Number(product.mrp && product.mrp > unitPrice ? product.mrp : unitPrice);
    const discountPercent = product.discountPercent || (mrp > unitPrice ? Math.round(((mrp - unitPrice) / mrp) * 100) : 0);

    validatedItems.push({
      productId: product._id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      image: product.image || '',
      unitPrice,
      mrp,
      discountPercent,
      quantity: raw.quantity,
      itemTotal: Math.round(unitPrice * raw.quantity * 100) / 100
    });
  }

  const pricing = calculateOrderPricing(validatedItems);
  return { validatedItems, pricing, fromCart };
};

// @desc    Create payment gateway order for online checkout
// @route   POST /orders/payment/create-order
// @access  Private (Patient)
const createPaymentOrder = async (req, res) => {
  try {
    const { items } = req.body;
    const { pricing } = await resolveAndValidateItems(req.user.id, items);
    const amountInSmallestUnit = Math.round(pricing.totalAmount * 100);

    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (razorpayKeyId && razorpayKeySecret) {
      const auth = Buffer.from(`${razorpayKeyId}:${razorpayKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${auth}`
        },
        body: JSON.stringify({
          amount: amountInSmallestUnit,
          currency: 'INR',
          receipt: `gt_rcpt_${Date.now()}`
        })
      });

      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        throw new Error(`Payment gateway error: ${errText}`);
      }

      const rzpOrder = await rzpRes.json();
      return res.json({
        gateway: 'razorpay',
        keyId: razorpayKeyId,
        gatewayOrderId: rzpOrder.id,
        amount: pricing.totalAmount,
        currency: rzpOrder.currency,
        pricing
      });
    }

    // Signed Sandbox Gateway when live Razorpay keys are not configured
    const gatewayOrderId = `order_gt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    return res.json({
      gateway: 'glowtrack_sandbox',
      keyId: 'gt_sandbox_key',
      gatewayOrderId,
      amount: pricing.totalAmount,
      currency: 'USD',
      pricing
    });
  } catch (error) {
    console.error('Create Payment Order Error:', error.message);
    res.status(400).json({ message: error.message || 'Unable to initiate online payment' });
  }
};

// @desc    Sign sandbox payment (simulates Razorpay callback signature for test mode)
// @route   POST /orders/payment/authorize-sandbox
// @access  Private (Patient)
const authorizeSandboxPayment = async (req, res) => {
  try {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      return res.status(400).json({ message: 'Sandbox authorization is disabled when live Razorpay keys are active' });
    }
    const { gatewayOrderId } = req.body;
    if (!gatewayOrderId) {
      return res.status(400).json({ message: 'gatewayOrderId is required' });
    }
    const gatewayPaymentId = `pay_gt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', getPaymentSecret())
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    res.json({
      gatewayOrderId,
      gatewayPaymentId,
      signature
    });
  } catch (error) {
    console.error('Sandbox Auth Error:', error.message);
    res.status(500).json({ message: 'Sandbox payment authorization failed' });
  }
};

// @desc    Place a new order
// @route   POST /orders/place
// @access  Private (Patient)
const placeOrder = async (req, res) => {
  try {
    const { addressId, paymentMethod, paymentDetails, items, idempotencyKey } = req.body;

    if (!['COD', 'ONLINE', 'WALLET'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method. Choose COD, ONLINE, or WALLET.' });
    }

    if (idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey, userId: req.user.id });
      if (existing) {
        return res.status(200).json({
          message: 'Order already placed',
          order: existing,
          duplicatePrevented: true
        });
      }
    }

    const address = await Address.findById(addressId);
    if (!address || address.userId.toString() !== req.user.id) {
      return res.status(400).json({ message: 'Valid delivery address is required' });
    }

    const { validatedItems, pricing, fromCart } = await resolveAndValidateItems(req.user.id, items);

    let paymentStatus = 'Pending';
    let verifiedPaymentDetails = {
      gateway: paymentMethod === 'COD' ? 'cod' : paymentMethod === 'WALLET' ? 'glowtrack_wallet' : '',
      gatewayOrderId: '',
      gatewayPaymentId: '',
      signatureVerified: false
    };

    if (paymentMethod === 'ONLINE') {
      if (!paymentDetails || !paymentDetails.gatewayOrderId || !paymentDetails.gatewayPaymentId || !paymentDetails.signature) {
        return res.status(400).json({ message: 'Online payment verification details are missing' });
      }
      const isValid = verifyGatewaySignature(paymentDetails);
      if (!isValid) {
        return res.status(400).json({ message: 'Payment signature verification failed' });
      }
      paymentStatus = 'Paid';
      verifiedPaymentDetails = {
        gateway: paymentDetails.gateway || 'razorpay',
        gatewayOrderId: paymentDetails.gatewayOrderId,
        gatewayPaymentId: paymentDetails.gatewayPaymentId,
        signatureVerified: true,
        paidAt: new Date()
      };
    } else if (paymentMethod === 'WALLET') {
      const user = await User.findById(req.user.id);
      if (!user || user.walletBalance < pricing.totalAmount) {
        return res.status(400).json({
          message: `Insufficient wallet balance. Available: $${(user?.walletBalance || 0).toFixed(2)}, Required: $${pricing.totalAmount.toFixed(2)}`
        });
      }
      user.walletBalance = Math.round((user.walletBalance - pricing.totalAmount) * 100) / 100;
      await user.save();
      paymentStatus = 'Paid';
      verifiedPaymentDetails = {
        gateway: 'glowtrack_wallet',
        gatewayOrderId: `WLT-${Date.now()}`,
        gatewayPaymentId: `WLT-PAY-${Date.now()}`,
        signatureVerified: true,
        paidAt: new Date()
      };
    }

    // Atomically decrement stock
    const decremented = [];
    for (const item of validatedItems) {
      const updatedProd = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          isActive: { $ne: false },
          stockQuantity: { $gte: item.quantity }
        },
        {
          $inc: { stockQuantity: -item.quantity, stock: -item.quantity },
          $set: { stockUpdatedAt: new Date() }
        },
        { new: true }
      );
      if (!updatedProd) {
        // Rollback previous decrements
        for (const prev of decremented) {
          await Product.findByIdAndUpdate(prev.productId, {
            $inc: { stockQuantity: prev.quantity, stock: prev.quantity },
            $set: { stockUpdatedAt: new Date() }
          });
        }
        if (paymentMethod === 'WALLET') {
          await User.findByIdAndUpdate(req.user.id, { $inc: { walletBalance: pricing.totalAmount } });
        }
        return res.status(400).json({ message: `${item.name} just went out of stock or has insufficient stock` });
      }
      decremented.push({
        ...item,
        updatedQuantity: updatedProd.stockQuantity,
        previousQuantity: updatedProd.stockQuantity + item.quantity
      });
    }

    const { orderId, invoiceNumber } = generateOrderIdentifiers();
    const expectedDeliveryDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);

    let order;
    try {
      order = await Order.create({
        orderId,
        invoiceNumber,
        userId: req.user.id,
        items: validatedItems,
        shippingAddress: {
          fullName: address.fullName,
          mobileNumber: address.mobileNumber,
          houseFlat: address.houseFlat,
          streetArea: address.streetArea,
          landmark: address.landmark,
          city: address.city,
          state: address.state,
          pinCode: address.pinCode,
          deliveryInstructions: address.deliveryInstructions,
          addressType: address.addressType
        },
        pricing,
        paymentMethod,
        paymentStatus,
        paymentDetails: verifiedPaymentDetails,
        currentStatus: 'Order Placed',
        expectedDeliveryDate,
        ...(idempotencyKey ? { idempotencyKey } : {})
      });
    } catch (createErr) {
      // Rollback stock and wallet if order creation fails
      for (const prev of decremented) {
        await Product.findByIdAndUpdate(prev.productId, {
          $inc: { stockQuantity: prev.quantity, stock: prev.quantity },
          $set: { stockUpdatedAt: new Date() }
        });
      }
      if (paymentMethod === 'WALLET') {
        await User.findByIdAndUpdate(req.user.id, { $inc: { walletBalance: pricing.totalAmount } });
      }
      throw createErr;
    }

    // Record inventory history after successful order creation
    for (const dec of decremented) {
      await recordInventoryHistory({
        productId: dec.productId,
        productName: dec.name,
        previousQuantity: dec.previousQuantity,
        updatedQuantity: dec.updatedQuantity,
        reason: `Order ${order.orderId} placed (${dec.quantity} unit${dec.quantity > 1 ? 's' : ''})`,
        actionType: 'ORDER_PURCHASE',
        updatedBy: req.user.id,
        updatedByRole: req.user.role || 'patient',
        referenceId: order.orderId
      });
    }

    await OrderStatusHistory.create({
      order: order._id,
      orderId: order.orderId,
      status: 'Order Placed',
      timestamp: order.createdAt,
      description: `Order placed via ${paymentMethod === 'COD' ? 'Cash on Delivery' : paymentMethod === 'WALLET' ? 'GlowTrack Wallet' : 'Online Payment'}.`,
      updatedBy: req.user.id,
      updatedByName: req.user.name || 'Patient',
      updatedByRole: req.user.role,
      location: `${address.city}, ${address.state}`
    });

    if (fromCart) {
      await Cart.findOneAndUpdate({ userId: req.user.id }, { $set: { items: [] } });
    }

    const placedTpl = emailTemplates.orderPlaced({
      customerName: req.user.name || address.fullName,
      orderId: order.orderId,
      items: order.items,
      pricing: order.pricing,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      shippingAddress: order.shippingAddress
    });

    await createOrderNotification({
      userId: req.user.id,
      orderId: order.orderId,
      status: 'Order Placed',
      emailTemplate: {
        ...placedTpl,
        eventKey: `order_placed_${order.orderId}`
      }
    });

    if (order.paymentStatus === 'Paid' && req.user.email) {
      const payTpl = emailTemplates.onlinePaymentSuccess({
        customerName: req.user.name || address.fullName,
        referenceId: order.paymentDetails?.gatewayPaymentId || order.orderId,
        description: `GlowTrack Product Order (${order.orderId})`,
        amount: order.pricing.totalAmount,
        paymentMethod: order.paymentMethod === 'WALLET' ? 'GlowTrack Wallet' : 'Online Payment'
      });
      sendEmail({
        to: req.user.email,
        subject: payTpl.subject,
        html: payTpl.html,
        text: payTpl.text,
        template: payTpl.template,
        eventKey: `order_payment_${order.orderId}`,
        metadata: { orderId: order.orderId }
      }).catch(() => {});
    }

    await notifyAdmins({
      orderId: order.orderId,
      title: `New Order Received: ${order.orderId}`,
      message: `${req.user.name} placed an order worth $${pricing.totalAmount.toFixed(2)} (${paymentMethod}).`,
      type: 'Order'
    });

    const userAfter = await User.findById(req.user.id).select('walletBalance');

    res.status(201).json({
      message: 'Order placed successfully',
      order,
      walletBalance: userAfter?.walletBalance
    });
  } catch (error) {
    console.error('Place Order Error:', error.message);
    res.status(400).json({ message: error.message || 'Server error placing order' });
  }
};

// @desc    Get patient's orders
// @route   GET /orders/my
// @access  Private (Patient)
const getMyOrders = async (req, res) => {
  try {
    const { tab, status, search } = req.query;
    const query = { userId: req.user.id };

    if (tab === 'active') {
      query.currentStatus = {
        $in: [
          'Order Placed',
          'Order Confirmed',
          'Seller Processing',
          'Packed',
          'Shipped',
          'In Transit',
          'Reached Nearest Delivery Hub',
          'Out for Delivery',
          'Delivery Attempted',
          'Cancellation Requested'
        ]
      };
    } else if (tab === 'delivered') {
      query.currentStatus = 'Delivered';
    } else if (tab === 'cancelled') {
      query.currentStatus = 'Cancelled';
    } else if (tab === 'returned') {
      query.currentStatus = { $in: ['Returned', 'Refund Initiated', 'Refunded'] };
    }

    if (status && status !== 'All') {
      query.currentStatus = status;
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { orderId: { $regex: term, $options: 'i' } },
        { 'items.name': { $regex: term, $options: 'i' } }
      ];
    }

    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .lean();

    res.json(orders);
  } catch (error) {
    console.error('Get My Orders Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving orders' });
  }
};

// @desc    Get single order details
// @route   GET /orders/:id
// @access  Private (Owner or Admin)
const getOrderDetails = async (req, res) => {
  try {
    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to view this order' });
    }

    const [history, returnRequests, refunds] = await Promise.all([
      OrderStatusHistory.find({ order: order._id }).sort({ timestamp: 1 }),
      ReturnRequest.find({ order: order._id }).sort({ createdAt: -1 }),
      Refund.find({ order: order._id }).sort({ createdAt: -1 })
    ]);

    const orderObj = order.toObject();
    // Do not expose delivery partner personal contact details to patient
    if (req.user.role !== 'admin' && orderObj.deliveryPartnerId) {
      orderObj.deliveryPartner = {
        name: orderObj.deliveryPartnerId.name,
        hubLocation: orderObj.deliveryPartnerId.hubLocation
      };
      delete orderObj.deliveryPartnerId;
    }

    res.json({
      order: orderObj,
      history,
      returnRequests,
      refunds,
      canCancel: !NON_CANCELLABLE_STATUSES.includes(orderObj.currentStatus),
      canReturn: orderObj.currentStatus === 'Delivered' && returnRequests.length === 0
    });
  } catch (error) {
    console.error('Get Order Details Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving order details' });
  }
};

// @desc    Track order timeline (Flipkart-style)
// @route   GET /orders/:id/track
// @access  Private (Owner or Admin)
const trackOrder = async (req, res) => {
  try {
    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to track this order' });
    }

    const history = await OrderStatusHistory.find({ order: order._id }).sort({ timestamp: 1 });
    const historyByStatus = {};
    history.forEach((entry) => {
      historyByStatus[entry.status] = entry;
    });

    const currentIdx = LIFECYCLE_MILESTONES.indexOf(order.currentStatus);
    const timeline = LIFECYCLE_MILESTONES.map((milestone, idx) => {
      const entry = historyByStatus[milestone];
      let state = 'upcoming';
      if (entry) {
        state = order.currentStatus === milestone ? 'current' : 'completed';
      } else if (currentIdx > idx) {
        state = 'completed';
      }

      return {
        status: milestone,
        state,
        timestamp: entry?.timestamp || null,
        description: entry?.description || '',
        location: entry?.location || ''
      };
    });

    const latestUpdate = history.length > 0 ? history[history.length - 1] : null;
    const orderObj = order.toObject();
    if (req.user.role !== 'admin' && orderObj.deliveryPartnerId) {
      orderObj.deliveryPartner = {
        name: orderObj.deliveryPartnerId.name,
        hubLocation: orderObj.deliveryPartnerId.hubLocation
      };
      delete orderObj.deliveryPartnerId;
    }

    res.json({
      order: orderObj,
      timeline,
      history,
      latestUpdate
    });
  } catch (error) {
    console.error('Track Order Error:', error.message);
    res.status(500).json({ message: 'Server error tracking order' });
  }
};

// @desc    Cancel order (before non-cancellable shipping stage)
// @route   POST /orders/:id/cancel
// @access  Private (Owner)
const cancelOrder = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Cancellation reason is required' });
    }

    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to cancel this order' });
    }

    const now = new Date();
    const cancelledOrder = await Order.findOneAndUpdate(
      { _id: order._id, currentStatus: { $nin: NON_CANCELLABLE_STATUSES } },
      {
        $set: {
          currentStatus: 'Cancelled',
          cancellationReason: reason.trim(),
          cancelledAt: now
        }
      },
      { new: true }
    );

    if (!cancelledOrder) {
      return res.status(400).json({
        message: `Order cannot be cancelled once it reaches "${order.currentStatus}" stage`
      });
    }

    // Restore stock exactly once (protected by atomic status transition above)
    for (const item of cancelledOrder.items) {
      const restored = await Product.findByIdAndUpdate(
        item.productId,
        {
          $inc: { stockQuantity: item.quantity, stock: item.quantity },
          $set: { stockUpdatedAt: new Date() }
        },
        { new: true }
      );
      if (restored) {
        await recordInventoryHistory({
          productId: restored._id,
          productName: restored.name || item.name,
          previousQuantity: (restored.stockQuantity ?? 0) - item.quantity,
          updatedQuantity: restored.stockQuantity ?? item.quantity,
          reason: `Order ${cancelledOrder.orderId} cancelled`,
          actionType: 'ORDER_CANCEL_RESTORE',
          updatedBy: req.user.id,
          updatedByRole: req.user.role || 'patient',
          referenceId: cancelledOrder.orderId
        });
      }
    }

    // Handle refund if paid online or via wallet
    let refundDoc = null;
    if (cancelledOrder.paymentStatus === 'Paid') {
      cancelledOrder.paymentStatus = 'Refund Initiated';
      await cancelledOrder.save();
      refundDoc = await Refund.create({
        order: cancelledOrder._id,
        orderId: cancelledOrder.orderId,
        userId: order.userId._id || order.userId,
        amount: cancelledOrder.pricing.totalAmount,
        paymentMethod: cancelledOrder.paymentMethod,
        refundMethod: cancelledOrder.paymentMethod === 'WALLET' ? 'GlowTrack Wallet' : 'Original Payment Method',
        status: 'Initiated',
        notes: `Auto-initiated on order cancellation: ${reason.trim()}`
      });
    }

    const savedCancelledOrder = await findOrderByIdOrCode(cancelledOrder._id.toString());

    await OrderStatusHistory.create({
      order: order._id,
      orderId: order.orderId,
      status: 'Cancelled',
      timestamp: now,
      description: `Order cancelled by patient. Reason: ${reason.trim()}`,
      updatedBy: req.user.id,
      updatedByName: req.user.name || 'Patient',
      updatedByRole: req.user.role
    });

    if (refundDoc) {
      await OrderStatusHistory.create({
        order: order._id,
        orderId: order.orderId,
        status: 'Refund Initiated',
        timestamp: new Date(),
        description: `Refund of $${order.pricing.totalAmount.toFixed(2)} initiated to ${refundDoc.refundMethod}.`,
        updatedBy: req.user.id,
        updatedByName: 'System',
        updatedByRole: 'system'
      });

      const refundInitTpl = emailTemplates.orderStatusUpdate({
        customerName: order.userId?.name || order.shippingAddress?.fullName || 'Customer',
        orderId: order.orderId,
        status: 'Refund Initiated',
        description: `Refund of $${order.pricing.totalAmount.toFixed(2)} has been initiated to ${refundDoc.refundMethod}.`
      });

      await createOrderNotification({
        userId: ownerId,
        orderId: order.orderId,
        status: 'Refund Initiated',
        emailTemplate: {
          ...refundInitTpl,
          eventKey: `order_status_${order.orderId}_Refund Initiated`
        }
      });
    }

    const cancelOrderTpl = emailTemplates.orderStatusUpdate({
      customerName: order.userId?.name || order.shippingAddress?.fullName || 'Customer',
      orderId: order.orderId,
      status: 'Cancelled',
      description: `Your GlowTrack order (${order.orderId}) has been cancelled. Reason: ${reason.trim()}`
    });

    await createOrderNotification({
      userId: ownerId,
      orderId: order.orderId,
      status: 'Cancelled',
      emailTemplate: {
        ...cancelOrderTpl,
        eventKey: `order_status_${order.orderId}_Cancelled`
      }
    });

    await notifyAdmins({
      orderId: order.orderId,
      title: `Order Cancelled: ${order.orderId}`,
      message: `Patient cancelled order ${order.orderId}. Reason: ${reason.trim()}`,
      type: 'Order'
    });

    res.json({ message: 'Order cancelled successfully', order: savedCancelledOrder || cancelledOrder, refund: refundDoc });
  } catch (error) {
    console.error('Cancel Order Error:', error.message);
    res.status(500).json({ message: 'Server error cancelling order' });
  }
};

// @desc    Request return or replacement for delivered order
// @route   POST /orders/:id/return
// @access  Private (Owner)
const requestReturn = async (req, res) => {
  try {
    const { type = 'Return', reason, comments = '' } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Return reason is required' });
    }

    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (order.currentStatus !== 'Delivered') {
      return res.status(400).json({ message: 'Only delivered orders are eligible for return or replacement' });
    }

    const existing = await ReturnRequest.findOne({ order: order._id, status: { $ne: 'Rejected' } });
    if (existing) {
      return res.status(400).json({ message: 'A return request already exists for this order' });
    }

    const returnReq = await ReturnRequest.create({
      order: order._id,
      orderId: order.orderId,
      userId: req.user.id,
      type: ['Return', 'Replacement'].includes(type) ? type : 'Return',
      reason: reason.trim(),
      comments: comments.trim()
    });

    await notifyAdmins({
      orderId: order.orderId,
      title: `${returnReq.type} Request: ${order.orderId}`,
      message: `Patient requested a ${returnReq.type.toLowerCase()} for order ${order.orderId}. Reason: ${reason.trim()}`,
      type: 'Order'
    });

    res.status(201).json({ message: `${returnReq.type} request submitted`, returnRequest: returnReq });
  } catch (error) {
    console.error('Request Return Error:', error.message);
    res.status(500).json({ message: 'Server error submitting return request' });
  }
};

// @desc    Reorder items from a previous order into cart
// @route   POST /orders/:id/reorder
// @access  Private (Owner)
const reorder = async (req, res) => {
  try {
    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    let cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      cart = new Cart({ userId: req.user.id, items: [] });
    }

    let addedCount = 0;
    for (const item of order.items) {
      const prod = await Product.findById(item.productId);
      if (prod && prod.status !== 'Cancelled' && prod.isActive !== false && typeof prod.stockQuantity === 'number' && prod.stockQuantity > 0) {
        const existingIdx = cart.items.findIndex((c) => c.productId.toString() === item.productId.toString());
        if (existingIdx > -1) {
          cart.items[existingIdx].quantity += item.quantity;
        } else {
          cart.items.push({ productId: item.productId, quantity: item.quantity });
        }
        addedCount += 1;
      }
    }

    await cart.save();
    res.json({ message: `Added ${addedCount} product(s) to cart`, addedCount });
  } catch (error) {
    console.error('Reorder Error:', error.message);
    res.status(500).json({ message: 'Server error adding items to cart' });
  }
};

// @desc    Get structured invoice data for an order
// @route   GET /orders/:id/invoice
// @access  Private (Owner or Admin)
const getInvoice = async (req, res) => {
  try {
    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const ownerId = order.userId?._id ? order.userId._id.toString() : order.userId.toString();
    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to access this invoice' });
    }

    const clinic = await ClinicSettings.getSingleton();

    res.json({
      company: {
        name: clinic.clinicName,
        tagline: clinic.tagline,
        gstin: clinic.gstin,
        supportEmail: clinic.email,
        phone: clinic.phone,
        address: clinic.address
      },
      invoiceNumber: order.invoiceNumber,
      orderId: order.orderId,
      orderDate: order.createdAt,
      patient: {
        name: order.userId?.name || order.shippingAddress.fullName,
        email: order.userId?.email || '',
        mobile: order.userId?.mobileNumber || order.shippingAddress.mobileNumber
      },
      shippingAddress: order.shippingAddress,
      items: order.items,
      pricing: order.pricing,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      currentStatus: order.currentStatus
    });
  } catch (error) {
    console.error('Get Invoice Error:', error.message);
    res.status(500).json({ message: 'Server error generating invoice' });
  }
};

// ======================== ADMIN ENDPOINTS ========================

// @desc    Get all orders for Admin Delivery Management
// @route   GET /orders/admin/all
// @access  Private (Admin)
const getAllOrders = async (req, res) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.currentStatus = status;
    }

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { orderId: { $regex: term, $options: 'i' } },
        { 'shippingAddress.fullName': { $regex: term, $options: 'i' } },
        { 'shippingAddress.city': { $regex: term, $options: 'i' } },
        { trackingNumber: { $regex: term, $options: 'i' } }
      ];
    }

    const orders = await Order.find(query)
      .populate('userId', 'name email mobileNumber')
      .populate('deliveryPartnerId', 'name contactNumber hubLocation status')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    console.error('Admin Get All Orders Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving all orders' });
  }
};

// @desc    Update order status, courier, tracking, location
// @route   PUT /orders/admin/:id/status
// @access  Private (Admin)
const updateOrderStatus = async (req, res) => {
  try {
    const {
      status,
      description,
      location,
      courierName,
      trackingNumber,
      trackingUrl,
      expectedDeliveryDate,
      deliveryPartnerId,
      proofImage,
      confirmationRef
    } = req.body;

    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (status && !Order.ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const nextStatus = status || order.currentStatus;
    const now = new Date();

    order.currentStatus = nextStatus;
    if (courierName !== undefined) order.courierName = courierName;
    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;
    if (trackingUrl !== undefined) order.trackingUrl = trackingUrl;
    if (expectedDeliveryDate) order.expectedDeliveryDate = new Date(expectedDeliveryDate);
    if (deliveryPartnerId !== undefined) {
      order.deliveryPartnerId = deliveryPartnerId || null;
    }

    if (nextStatus === 'Delivered') {
      order.deliveredAt = now;
      if (order.paymentMethod === 'COD') {
        order.paymentStatus = 'Paid';
        order.paymentDetails = { ...order.paymentDetails, paidAt: now };
      }
      order.deliveryConfirmation = {
        confirmedBy: req.user.name || 'Admin',
        confirmationRef: confirmationRef || `POD-${order.orderId}`,
        proofImage: proofImage || '',
        notes: description || 'Order delivered',
        confirmedAt: now
      };

      // Add delivered products to patient's personal shelf
      const patientId = order.userId?._id || order.userId;
      for (const item of order.items) {
        await Product.create({
          userId: patientId,
          name: item.name,
          brand: item.brand,
          category: item.category,
          purchaseDate: order.createdAt,
          pao: 12,
          price: item.unitPrice,
          image: item.image || '',
          notes: `Delivered via GlowTrack Order ${order.orderId}`,
          status: 'Active'
        });
      }
    }

    await order.save();

    await OrderStatusHistory.create({
      order: order._id,
      orderId: order.orderId,
      status: nextStatus,
      timestamp: now,
      description: description || `Order status updated to ${nextStatus}`,
      updatedBy: req.user.id,
      updatedByName: req.user.name || 'Admin',
      updatedByRole: req.user.role,
      location: location || ''
    });

    const patientId = order.userId?._id || order.userId;
    const statusTpl = emailTemplates.orderStatusUpdate({
      customerName: order.userId?.name || order.shippingAddress?.fullName || 'Customer',
      orderId: order.orderId,
      status: nextStatus,
      description: description || `Your GlowTrack order (${order.orderId}) status is now ${nextStatus}.`,
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      trackingUrl: order.trackingUrl || ''
    });

    await createOrderNotification({
      userId: patientId,
      orderId: order.orderId,
      status: nextStatus,
      emailTemplate: {
        ...statusTpl,
        eventKey: `order_status_${order.orderId}_${nextStatus}`
      }
    });

    const updatedOrder = await findOrderByIdOrCode(order._id.toString());
    res.json({ message: 'Order updated successfully', order: updatedOrder });
  } catch (error) {
    console.error('Update Order Status Error:', error.message);
    res.status(500).json({ message: 'Server error updating order status' });
  }
};

// @desc    Assign delivery partner to order
// @route   PUT /orders/admin/:id/assign-partner
// @access  Private (Admin)
const assignDeliveryPartner = async (req, res) => {
  try {
    const { deliveryPartnerId, location } = req.body;
    const order = await findOrderByIdOrCode(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const partner = await DeliveryPartner.findById(deliveryPartnerId);
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }

    order.deliveryPartnerId = partner._id;
    await order.save();

    await OrderStatusHistory.create({
      order: order._id,
      orderId: order.orderId,
      status: order.currentStatus,
      timestamp: new Date(),
      description: `Delivery partner ${partner.name} assigned for delivery.`,
      updatedBy: req.user.id,
      updatedByName: req.user.name || 'Admin',
      updatedByRole: req.user.role,
      location: location || partner.hubLocation
    });

    const updatedOrder = await findOrderByIdOrCode(order._id.toString());
    res.json({ message: 'Delivery partner assigned', order: updatedOrder });
  } catch (error) {
    console.error('Assign Partner Error:', error.message);
    res.status(500).json({ message: 'Server error assigning delivery partner' });
  }
};

// @desc    Get all return requests (Admin)
// @route   GET /orders/admin/returns
// @access  Private (Admin)
const getReturnRequests = async (req, res) => {
  try {
    const returns = await ReturnRequest.find()
      .populate('userId', 'name email mobileNumber')
      .populate('order')
      .sort({ createdAt: -1 });
    res.json(returns);
  } catch (error) {
    console.error('Get Return Requests Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving return requests' });
  }
};

// @desc    Process return request (Approve / Reject / Complete)
// @route   PUT /orders/admin/returns/:returnId
// @access  Private (Admin)
const processReturnRequest = async (req, res) => {
  try {
    const { status, adminNotes = '', refundDetails = '' } = req.body;
    if (!['Approved', 'Rejected', 'Picked Up', 'Completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid return status' });
    }

    const returnReq = await ReturnRequest.findById(req.params.returnId);
    if (!returnReq) {
      return res.status(404).json({ message: 'Return request not found' });
    }

    const order = await Order.findById(returnReq.order);
    if (!order) {
      return res.status(404).json({ message: 'Associated order not found' });
    }

    returnReq.status = status;
    returnReq.adminNotes = adminNotes;
    returnReq.processedBy = req.user.id;
    returnReq.processedAt = new Date();
    await returnReq.save();

    let refundDoc = null;
    if (status === 'Approved' || status === 'Completed') {
      order.currentStatus = 'Returned';
      if (returnReq.type === 'Return' && order.paymentStatus === 'Paid') {
        const existingRefund = await Refund.findOne({ returnRequestId: returnReq._id });
        if (!existingRefund) {
          order.paymentStatus = 'Refund Initiated';
          order.currentStatus = 'Refund Initiated';
          refundDoc = await Refund.create({
            order: order._id,
            orderId: order.orderId,
            userId: order.userId,
            returnRequestId: returnReq._id,
            amount: order.pricing.totalAmount,
            paymentMethod: order.paymentMethod,
            refundMethod: order.paymentMethod === 'COD'
              ? 'Bank Transfer / UPI'
              : order.paymentMethod === 'WALLET'
              ? 'GlowTrack Wallet'
              : 'Original Payment Method',
            refundDetails,
            status: 'Initiated',
            notes: `Initiated on ${returnReq.type} approval: ${returnReq.reason}`
          });
        }
      }
      await order.save();

      await OrderStatusHistory.create({
        order: order._id,
        orderId: order.orderId,
        status: order.currentStatus,
        timestamp: new Date(),
        description: `${returnReq.type} request ${status.toLowerCase()}. ${adminNotes}`.trim(),
        updatedBy: req.user.id,
        updatedByName: req.user.name || 'Admin',
        updatedByRole: req.user.role
      });

      const retTpl = emailTemplates.orderStatusUpdate({
        customerName: order.shippingAddress?.fullName || 'Customer',
        orderId: order.orderId,
        status: order.currentStatus,
        description: `${returnReq.type} request ${status.toLowerCase()}. ${adminNotes}`.trim()
      });

      await createOrderNotification({
        userId: order.userId,
        orderId: order.orderId,
        status: order.currentStatus,
        emailTemplate: {
          ...retTpl,
          eventKey: `order_status_${order.orderId}_${order.currentStatus}`
        }
      });
    } else if (status === 'Rejected') {
      await createOrderNotification({
        userId: order.userId,
        orderId: order.orderId,
        status: 'Returned',
        customTitle: `${returnReq.type} Request Rejected`,
        customMessage: `Your ${returnReq.type.toLowerCase()} request for order ${order.orderId} was rejected. ${adminNotes}`.trim()
      });
    }

    res.json({ message: `Return request marked as ${status}`, returnRequest: returnReq, refund: refundDoc });
  } catch (error) {
    console.error('Process Return Error:', error.message);
    res.status(500).json({ message: 'Server error processing return request' });
  }
};

// @desc    Get all refunds (Admin)
// @route   GET /orders/admin/refunds
// @access  Private (Admin)
const getRefunds = async (req, res) => {
  try {
    const refunds = await Refund.find()
      .populate('userId', 'name email mobileNumber')
      .sort({ createdAt: -1 });
    res.json(refunds);
  } catch (error) {
    console.error('Get Refunds Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving refunds' });
  }
};

// @desc    Update refund status (never marks Completed without explicit confirmation)
// @route   PUT /orders/admin/refunds/:refundId
// @access  Private (Admin)
const updateRefundStatus = async (req, res) => {
  try {
    const { status, gatewayRefundId = '', notes = '', confirmActualRefund = false } = req.body;
    if (!['Pending', 'Initiated', 'Processing', 'Completed', 'Failed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid refund status' });
    }

    if (status === 'Completed' && !confirmActualRefund) {
      return res.status(400).json({
        message: 'Refund cannot be marked Completed without confirming the actual refund transfer'
      });
    }

    const refund = await Refund.findById(req.params.refundId);
    if (!refund) {
      return res.status(404).json({ message: 'Refund record not found' });
    }

    refund.status = status;
    if (gatewayRefundId) refund.gatewayRefundId = gatewayRefundId;
    if (notes) refund.notes = notes;

    if (status === 'Completed') {
      refund.confirmedBy = req.user.id;
      refund.confirmedAt = new Date();

      // If refund method is GlowTrack Wallet, credit user's wallet
      if (refund.refundMethod === 'GlowTrack Wallet') {
        await User.findByIdAndUpdate(refund.userId, { $inc: { walletBalance: refund.amount } });
      }

      const order = await Order.findById(refund.order);
      if (order) {
        order.paymentStatus = 'Refunded';
        order.currentStatus = 'Refunded';
        await order.save();

        await OrderStatusHistory.create({
          order: order._id,
          orderId: order.orderId,
          status: 'Refunded',
          timestamp: new Date(),
          description: `Refund of $${refund.amount.toFixed(2)} completed via ${refund.refundMethod}${gatewayRefundId ? ` (Ref: ${gatewayRefundId})` : ''}.`,
          updatedBy: req.user.id,
          updatedByName: req.user.name || 'Admin',
          updatedByRole: req.user.role
        });

        const refundedTpl = emailTemplates.orderStatusUpdate({
          customerName: order.shippingAddress?.fullName || 'Customer',
          orderId: order.orderId,
          status: 'Refunded',
          description: `Refund of $${refund.amount.toFixed(2)} completed via ${refund.refundMethod}${gatewayRefundId ? ` (Ref: ${gatewayRefundId})` : ''}.`
        });

        await createOrderNotification({
          userId: order.userId,
          orderId: order.orderId,
          status: 'Refunded',
          emailTemplate: {
            ...refundedTpl,
            eventKey: `order_status_${order.orderId}_Refunded`
          }
        });
      }
    }

    await refund.save();
    res.json({ message: `Refund updated to ${status}`, refund });
  } catch (error) {
    console.error('Update Refund Error:', error.message);
    res.status(500).json({ message: 'Server error updating refund' });
  }
};

module.exports = {
  createPaymentOrder,
  authorizeSandboxPayment,
  placeOrder,
  getMyOrders,
  getOrderDetails,
  trackOrder,
  cancelOrder,
  requestReturn,
  reorder,
  getInvoice,
  getAllOrders,
  updateOrderStatus,
  assignDeliveryPartner,
  getReturnRequests,
  processReturnRequest,
  getRefunds,
  updateRefundStatus
};
