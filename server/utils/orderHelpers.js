const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendWhatsAppNotification, sendEmailNotification } = require('./clinicNotifier');

const NON_CANCELLABLE_STATUSES = [
  'Shipped',
  'In Transit',
  'Reached Nearest Delivery Hub',
  'Out for Delivery',
  'Delivered',
  'Cancellation Requested',
  'Cancelled',
  'Returned',
  'Refund Initiated',
  'Refunded'
];

const LIFECYCLE_MILESTONES = [
  'Order Placed',
  'Order Confirmed',
  'Seller Processing',
  'Packed',
  'Shipped',
  'In Transit',
  'Reached Nearest Delivery Hub',
  'Out for Delivery',
  'Delivered'
];

/**
 * Computes server-side pricing from validated Product documents and quantities.
 */
const calculateOrderPricing = (validatedItems) => {
  let subtotal = 0;
  let totalMrp = 0;

  for (const item of validatedItems) {
    const unitPrice = Number(item.unitPrice || 0);
    const mrp = Number(item.mrp && item.mrp > unitPrice ? item.mrp : unitPrice);
    const qty = Number(item.quantity || 1);
    subtotal += unitPrice * qty;
    totalMrp += mrp * qty;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  totalMrp = Math.round(totalMrp * 100) / 100;
  const discount = Math.max(0, Math.round((totalMrp - subtotal) * 100) / 100);
  const deliveryCharges = subtotal >= 50 || subtotal === 0 ? 0 : 4.99;
  const taxAmount = Math.round(subtotal * 0.05 * 100) / 100;
  const totalAmount = Math.round((subtotal + deliveryCharges + taxAmount) * 100) / 100;

  return {
    subtotal,
    discount,
    deliveryCharges,
    taxAmount,
    totalAmount
  };
};

/**
 * Generates a unique Flipkart-style GlowTrack Order ID (e.g. GT102456) and Invoice Number.
 */
const generateOrderIdentifiers = () => {
  const timestampPart = String(Date.now()).slice(-5);
  const randomPart = Math.floor(10 + Math.random() * 90);
  const orderId = `GT${timestampPart}${randomPart}`;
  const invoiceNumber = `INV-${orderId}`;
  return { orderId, invoiceNumber };
};

const NOTIFICATION_TEMPLATES = {
  'Order Placed': (orderId) => ({
    title: 'Order Placed Successfully!',
    message: `Your GlowTrack order (${orderId}) has been placed and is awaiting confirmation.`,
    type: 'Order'
  }),
  'Order Confirmed': (orderId) => ({
    title: 'Order Confirmed',
    message: `Great news! Your GlowTrack order (${orderId}) has been confirmed.`,
    type: 'Order'
  }),
  'Seller Processing': (orderId) => ({
    title: 'Seller Processing Order',
    message: `Our apothecary team has started processing your GlowTrack order (${orderId}).`,
    type: 'Order'
  }),
  'Packed': (orderId) => ({
    title: 'Order Packed',
    message: `Your skincare items for order ${orderId} have been securely packed and are ready for dispatch.`,
    type: 'Delivery'
  }),
  'Shipped': (orderId) => ({
    title: 'Order Shipped',
    message: `Your GlowTrack order (${orderId}) has been shipped! Track your package in My Orders.`,
    type: 'Delivery'
  }),
  'In Transit': (orderId) => ({
    title: 'Package In Transit',
    message: `Your GlowTrack order (${orderId}) is in transit to your city.`,
    type: 'Delivery'
  }),
  'Reached Nearest Delivery Hub': (orderId) => ({
    title: 'Reached Nearest Delivery Hub',
    message: `Your GlowTrack order (${orderId}) has arrived at your nearest delivery hub.`,
    type: 'Delivery'
  }),
  'Out for Delivery': (orderId) => ({
    title: 'Your GlowTrack order is out for delivery!',
    message: `Order ID: ${orderId}. Your skincare package is expected to arrive today.`,
    type: 'Delivery'
  }),
  'Delivered': (orderId) => ({
    title: 'Order Delivered!',
    message: `Your GlowTrack order (${orderId}) has been delivered. Enjoy your skincare routine!`,
    type: 'Delivery'
  }),
  'Delivery Attempted': (orderId) => ({
    title: 'Delivery Attempted',
    message: `A delivery attempt was made for order ${orderId}. Our partner will re-attempt shortly.`,
    type: 'Delivery'
  }),
  'Cancellation Requested': (orderId) => ({
    title: 'Cancellation Requested',
    message: `Cancellation request received for order ${orderId}.`,
    type: 'Order'
  }),
  'Cancelled': (orderId) => ({
    title: 'Order Cancellation Confirmed',
    message: `Your GlowTrack order (${orderId}) has been cancelled.`,
    type: 'Order'
  }),
  'Returned': (orderId) => ({
    title: 'Order Return Processed',
    message: `Return for GlowTrack order (${orderId}) has been updated.`,
    type: 'Order'
  }),
  'Refund Initiated': (orderId) => ({
    title: 'Refund Initiated',
    message: `A refund has been initiated for your GlowTrack order (${orderId}).`,
    type: 'Refund'
  }),
  'Refunded': (orderId) => ({
    title: 'Refund Completed',
    message: `Your refund for GlowTrack order (${orderId}) has been completed.`,
    type: 'Refund'
  })
};

/**
 * Creates a persistent in-app notification for an order event.
 */
const createOrderNotification = async ({ userId, orderId, status, customTitle, customMessage, link, emailTemplate = null, skipEmail = false }) => {
  try {
    const templateFn = NOTIFICATION_TEMPLATES[status];
    const template = templateFn ? templateFn(orderId) : {
      title: `Order Update: ${status}`,
      message: `Your GlowTrack order (${orderId}) status is now ${status}.`,
      type: 'Order'
    };

    await Notification.create({
      userId,
      title: customTitle || template.title,
      message: customMessage || template.message,
      type: template.type,
      orderId,
      link: link || `/orders/${orderId}/track`
    });

    const recipient = await User.findById(userId).select('email mobileNumber').lean();
    if (recipient) {
      if (!skipEmail && recipient.email) {
        sendEmailNotification({
          to: recipient.email,
          subject: emailTemplate?.subject || `GlowTrack: ${customTitle || template.title}`,
          html: emailTemplate?.html || '',
          text: emailTemplate?.text || customMessage || template.message,
          template: emailTemplate?.template || 'order_notification',
          eventKey: emailTemplate?.eventKey || `order_${orderId}_${status}`,
          metadata: { orderId, status, userId: String(userId) }
        }).catch(() => {});
      }
      if (recipient.mobileNumber) {
        sendWhatsAppNotification({
          to: recipient.mobileNumber,
          message: `GlowTrack: ${customTitle || template.title}\n${customMessage || template.message}`
        }).catch(() => {});
      }
    }
  } catch (err) {
    console.error('Order Notification Error:', err.message);
  }
};

/**
 * Notifies all admin users about an order event (e.g. new order, cancellation, return).
 */
const notifyAdmins = async ({ orderId, title, message, type = 'Order', link }) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id');
    if (!admins.length) return;
    await Notification.insertMany(
      admins.map((admin) => ({
        userId: admin._id,
        title,
        message,
        type,
        orderId,
        link: link || '/admin/orders'
      }))
    );
  } catch (err) {
    console.error('Admin Notification Error:', err.message);
  }
};

module.exports = {
  NON_CANCELLABLE_STATUSES,
  LIFECYCLE_MILESTONES,
  calculateOrderPricing,
  generateOrderIdentifiers,
  createOrderNotification,
  notifyAdmins
};
