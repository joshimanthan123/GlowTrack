const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

// Patient payment & checkout routes
router.post('/payment/create-order', authorize('patient'), createPaymentOrder);
router.post('/payment/authorize-sandbox', authorize('patient'), authorizeSandboxPayment);
router.post('/place', authorize('patient'), placeOrder);
router.get('/my', authorize('patient'), getMyOrders);

// Admin delivery, returns, refunds management routes
router.get('/admin/all', authorize('admin'), getAllOrders);
router.get('/admin/returns', authorize('admin'), getReturnRequests);
router.put('/admin/returns/:returnId', authorize('admin'), processReturnRequest);
router.get('/admin/refunds', authorize('admin'), getRefunds);
router.put('/admin/refunds/:refundId', authorize('admin'), updateRefundStatus);
router.put('/admin/:id/status', authorize('admin'), updateOrderStatus);
router.put('/admin/:id/assign-partner', authorize('admin'), assignDeliveryPartner);

// Shared (Owner or Admin) & Patient order actions
router.get('/:id/track', trackOrder);
router.get('/:id/invoice', getInvoice);
router.post('/:id/cancel', authorize('patient'), cancelOrder);
router.post('/:id/return', authorize('patient'), requestReturn);
router.post('/:id/reorder', authorize('patient'), reorder);
router.get('/:id', getOrderDetails);

module.exports = router;
