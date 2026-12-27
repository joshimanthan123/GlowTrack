const express = require('express');
const router = express.Router();
const {
  addProduct,
  getProducts,
  getGlobalCatalog,
  getCatalogProductById,
  getWishlist,
  toggleWishlist,
  updateProduct,
  updateProductStock,
  deleteProduct,
  buyProduct
} = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/catalog', protect, getGlobalCatalog);
router.get('/catalog/:id', protect, getCatalogProductById);
router.get('/wishlist', protect, getWishlist);
router.post('/wishlist/:id', protect, toggleWishlist);
router.post('/buy', protect, buyProduct);
router.post('/', protect, authorize('admin', 'doctor'), upload.single('image'), addProduct);
router.get('/', protect, getProducts);
router.patch('/:id/stock', protect, authorize('admin', 'doctor'), updateProductStock);
router.put('/:id', protect, authorize('admin', 'doctor'), upload.single('image'), updateProduct);
router.put('/', protect, authorize('admin', 'doctor'), upload.single('image'), updateProduct);
router.delete('/:id', protect, authorize('admin', 'doctor'), deleteProduct);
router.delete('/', protect, authorize('admin', 'doctor'), deleteProduct);

module.exports = router;
