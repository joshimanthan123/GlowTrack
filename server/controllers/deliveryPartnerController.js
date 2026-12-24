const DeliveryPartner = require('../models/DeliveryPartner');
const Order = require('../models/Order');
const OrderStatusHistory = require('../models/OrderStatusHistory');
const Product = require('../models/Product');
const { createOrderNotification } = require('../utils/orderHelpers');

// @desc    Get all delivery partners
// @route   GET /delivery-partners
// @access  Private (Admin)
const getPartners = async (req, res) => {
  try {
    const partners = await DeliveryPartner.find().sort({ createdAt: -1 }).lean();
    const activeOrders = await Order.aggregate([
      {
        $match: {
          deliveryPartnerId: { $ne: null },
          currentStatus: { $nin: ['Delivered', 'Cancelled', 'Returned', 'Refunded'] }
        }
      },
      {
        $group: {
          _id: '$deliveryPartnerId',
          count: { $sum: 1 }
        }
      }
    ]);

    const countMap = {};
    activeOrders.forEach((row) => {
      countMap[row._id.toString()] = row.count;
    });

    const enriched = partners.map((p) => ({
      ...p,
      activeOrdersCount: countMap[p._id.toString()] || 0
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Get Partners Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving delivery partners' });
  }
};

// @desc    Add a delivery partner
// @route   POST /delivery-partners
// @access  Private (Admin)
const createPartner = async (req, res) => {
  try {
    const { name, contactNumber, vehicleNumber, hubLocation, status } = req.body;
    if (!name || !contactNumber) {
      return res.status(400).json({ message: 'Partner name and contact number are required' });
    }

    const partner = await DeliveryPartner.create({
      name: name.trim(),
      contactNumber: contactNumber.trim(),
      vehicleNumber: (vehicleNumber || '').trim(),
      hubLocation: (hubLocation || 'Central Skincare Hub').trim(),
      status: ['Available', 'On Delivery', 'Inactive'].includes(status) ? status : 'Available'
    });

    res.status(201).json(partner);
  } catch (error) {
    console.error('Create Partner Error:', error.message);
    res.status(500).json({ message: 'Server error creating delivery partner' });
  }
};

// @desc    Update a delivery partner
// @route   PUT /delivery-partners/:id
// @access  Private (Admin)
const updatePartner = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }

    ['name', 'contactNumber', 'vehicleNumber', 'hubLocation', 'status'].forEach((field) => {
      if (req.body[field] !== undefined) {
        partner[field] = req.body[field];
      }
    });

    await partner.save();
    res.json(partner);
  } catch (error) {
    console.error('Update Partner Error:', error.message);
    res.status(500).json({ message: 'Server error updating delivery partner' });
  }
};

// @desc    Delete a delivery partner
// @route   DELETE /delivery-partners/:id
// @access  Private (Admin)
const deletePartner = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }
    await DeliveryPartner.deleteOne({ _id: partner._id });
    res.json({ message: 'Delivery partner removed', id: req.params.id });
  } catch (error) {
    console.error('Delete Partner Error:', error.message);
    res.status(500).json({ message: 'Server error deleting delivery partner' });
  }
};

// @desc    Get deliveries assigned to a partner
// @route   GET /delivery-partners/:id/orders
// @access  Private (Admin)
const getPartnerDeliveries = async (req, res) => {
  try {
    const orders = await Order.find({ deliveryPartnerId: req.params.id })
      .populate('userId', 'name email mobileNumber')
      .sort({ updatedAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('Get Partner Deliveries Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving partner deliveries' });
  }
};

// @desc    Record delivery confirmation by partner/admin
// @route   POST /delivery-partners/orders/:orderId/confirm
// @access  Private (Admin)
const confirmDelivery = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { confirmedBy, confirmationRef, proofImage, notes, location } = req.body;

    const order = await Order.findOne({
      $or: [
        ...(orderId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: orderId }] : []),
        { orderId }
      ]
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const now = new Date();
    order.currentStatus = 'Delivered';
    order.deliveredAt = now;
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
      order.paymentDetails = {
        ...order.paymentDetails,
        paidAt: now
      };
    }

    order.deliveryConfirmation = {
      confirmedBy: confirmedBy || 'Assigned Delivery Partner',
      confirmationRef: confirmationRef || `POD-${order.orderId}`,
      proofImage: proofImage || '',
      notes: notes || 'Package handed over to customer',
      confirmedAt: now
    };

    await order.save();

    await OrderStatusHistory.create({
      order: order._id,
      orderId: order.orderId,
      status: 'Delivered',
      timestamp: now,
      description: `Delivered by ${order.deliveryConfirmation.confirmedBy} (Ref: ${order.deliveryConfirmation.confirmationRef})`,
      updatedBy: req.user.id,
      updatedByName: req.user.name || 'Delivery Partner',
      updatedByRole: req.user.role,
      location: location || `${order.shippingAddress.city}, ${order.shippingAddress.state}`
    });

    // Add delivered products to patient's personal shelf if not already added for this order
    for (const item of order.items) {
      await Product.create({
        userId: order.userId,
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

    await createOrderNotification({
      userId: order.userId,
      orderId: order.orderId,
      status: 'Delivered'
    });

    res.json({ message: 'Delivery confirmed successfully', order });
  } catch (error) {
    console.error('Confirm Delivery Error:', error.message);
    res.status(500).json({ message: 'Server error confirming delivery' });
  }
};

module.exports = {
  getPartners,
  createPartner,
  updatePartner,
  deletePartner,
  getPartnerDeliveries,
  confirmDelivery
};
