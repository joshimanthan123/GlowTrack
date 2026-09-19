const express = require('express');
const router = express.Router();
const { addProduct, getProducts, getGlobalCatalog, updateProduct, deleteProduct, buyProduct } = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/catalog', protect, getGlobalCatalog);
router.post('/buy', protect, buyProduct);
router.post('/', protect, upload.single('image'), addProduct);
router.get('/', protect, getProducts);
router.put('/:id', protect, updateProduct);
router.put('/', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);
router.delete('/', protect, deleteProduct);

module.exports = router;
