const express = require('express');
const router = express.Router();
const {
  addProduct,
  getProducts,
  getGlobalCatalog,
  getCatalogProductById,
  updateProduct,
  updateProductStock,
  deleteProduct
} = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/catalog', protect, getGlobalCatalog);
router.get('/catalog/:id', protect, getCatalogProductById);
router.post('/', protect, authorize('receptionist', 'doctor', 'developer'), upload.single('image'), addProduct);
router.get('/', protect, getProducts);
router.patch('/:id/stock', protect, authorize('receptionist', 'doctor', 'developer'), updateProductStock);
router.put('/:id', protect, authorize('receptionist', 'doctor', 'developer'), upload.single('image'), updateProduct);
router.put('/', protect, authorize('receptionist', 'doctor', 'developer'), upload.single('image'), updateProduct);
router.delete('/:id', protect, authorize('receptionist', 'doctor', 'developer'), deleteProduct);
router.delete('/', protect, authorize('receptionist', 'doctor', 'developer'), deleteProduct);

module.exports = router;
