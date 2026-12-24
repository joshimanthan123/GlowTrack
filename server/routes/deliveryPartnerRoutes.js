const express = require('express');
const router = express.Router();
const {
  getPartners,
  createPartner,
  updatePartner,
  deletePartner,
  getPartnerDeliveries,
  confirmDelivery
} = require('../controllers/deliveryPartnerController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect, authorize('admin'));

router.get('/', getPartners);
router.post('/', createPartner);
router.put('/:id', updatePartner);
router.delete('/:id', deletePartner);
router.get('/:id/orders', getPartnerDeliveries);
router.post('/orders/:orderId/confirm', confirmDelivery);

module.exports = router;
