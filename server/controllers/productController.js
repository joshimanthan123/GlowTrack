const Product = require('../models/Product');
const User = require('../models/User');
const { uploadToCloudOrLocal } = require('../middleware/uploadMiddleware');

// @desc    Add a product
// @route   POST /product
// @access  Private
const addProduct = async (req, res) => {
  try {
    const { name, brand, category, purchaseDate, expiryDate, pao, openedDate, notes, price } = req.body;

    if (!name || !brand || !category) {
      return res.status(400).json({ message: 'Product name, brand, and category are required' });
    }

    let imageUrl = '';
    if (req.file) {
      const uploadResult = await uploadToCloudOrLocal(req.file, req);
      imageUrl = uploadResult.url;
    } else if (req.body.image) {
      imageUrl = req.body.image;
    }

    const product = await Product.create({
      userId: req.user.id,
      name,
      brand,
      category,
      purchaseDate: purchaseDate || Date.now(),
      expiryDate,
      pao: pao || 12,
      openedDate,
      notes,
      price: price !== undefined ? Number(price) : 0.00,
      image: imageUrl,
      status: 'Active'
    });

    res.status(201).json(product);
  } catch (error) {
    console.error('Add Product Error:', error.message);
    res.status(500).json({ message: 'Server error adding product' });
  }
};

// @desc    Get global product catalog
// @route   GET /product/catalog
// @access  Private
const getGlobalCatalog = async (req, res) => {
  try {
    const catalogUsers = await User.find({ role: { $in: ['admin', 'doctor'] } });
    const catalogUserIds = catalogUsers.map(u => u._id);
    const catalog = await Product.find({ userId: { $in: catalogUserIds } }).sort({ name: 1 });
    res.json(catalog);
  } catch (error) {
    console.error('Get Catalog Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving catalog products' });
  }
};

// @desc    Get user's products
// @route   GET /product
// @access  Private
const getProducts = async (req, res) => {
  try {
    const products = await Product.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    console.error('Get Products Error:', error.message);
    res.status(500).json({ message: 'Server error fetching products' });
  }
};

// @desc    Update a product
// @route   PUT /product/:id (also fallback to body parameter id)
// @access  Private
const updateProduct = async (req, res) => {
  try {
    const productId = req.params.id || req.body.id || req.body._id;
    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required for update' });
    }

    const product = await Product.findOne({ _id: productId, userId: req.user.id });
    if (!product) {
      return res.status(404).json({ message: 'Product not found or unauthorized' });
    }

    // Update fields if present in request body
    product.name = req.body.name !== undefined ? req.body.name : product.name;
    product.brand = req.body.brand !== undefined ? req.body.brand : product.brand;
    product.category = req.body.category !== undefined ? req.body.category : product.category;
    product.purchaseDate = req.body.purchaseDate !== undefined ? req.body.purchaseDate : product.purchaseDate;
    product.expiryDate = req.body.expiryDate !== undefined ? req.body.expiryDate : product.expiryDate;
    product.pao = req.body.pao !== undefined ? req.body.pao : product.pao;
    product.openedDate = req.body.openedDate !== undefined ? req.body.openedDate : product.openedDate;
    product.status = req.body.status !== undefined ? req.body.status : product.status;
    product.notes = req.body.notes !== undefined ? req.body.notes : product.notes;

    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (error) {
    console.error('Update Product Error:', error.message);
    res.status(500).json({ message: 'Server error updating product' });
  }
};

// @desc    Delete a product
// @route   DELETE /product/:id (also fallback to body parameter id or query parameter)
// @access  Private
const deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id || req.body.id || req.query.id;
    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required for deletion' });
    }

    const product = await Product.findOne({ _id: productId, userId: req.user.id });
    if (!product) {
      return res.status(404).json({ message: 'Product not found or unauthorized' });
    }

    // If product is not yet Cancelled, soft delete it
    if (product.status !== 'Cancelled') {
      product.status = 'Cancelled';
      await product.save();

      const user = await User.findById(req.user.id);
      if (user) {
        if (product.price && product.price > 0) {
          user.walletBalance = Number((user.walletBalance + product.price).toFixed(2));
          await user.save();
        }
        return res.json({ 
          message: 'Product cancelled successfully', 
          id: productId, 
          status: 'Cancelled',
          walletBalance: user.walletBalance
        });
      }
    }

    // If it is already Cancelled, delete it permanently
    await Product.deleteOne({ _id: productId });
    res.json({ message: 'Product removed permanently from shelf', id: productId, status: 'Deleted' });
  } catch (error) {
    console.error('Delete Product Error:', error.message);
    res.status(500).json({ message: 'Server error deleting product' });
  }
};

// @desc    Buy a product from catalog and add to user shelf
// @route   POST /product/buy
// @access  Private
const buyProduct = async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required for purchase' });
    }

    // Find the catalog product
    const catalogProduct = await Product.findById(productId);
    if (!catalogProduct) {
      return res.status(404).json({ message: 'Catalog product not found' });
    }

    // Verify user
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role !== 'patient') {
      return res.status(403).json({ message: 'Only patients can purchase products' });
    }

    const price = catalogProduct.price || 0.00;
    if (user.walletBalance < price) {
      return res.status(400).json({ message: `Insufficient funds. Balance: $${user.walletBalance.toFixed(2)}, Price: $${price.toFixed(2)}` });
    }

    // Deduct funds
    user.walletBalance = Number((user.walletBalance - price).toFixed(2));
    await user.save();

    // Add product to user's personal shelf
    const shelfProduct = await Product.create({
      userId: user._id,
      name: catalogProduct.name,
      brand: catalogProduct.brand,
      category: catalogProduct.category,
      purchaseDate: Date.now(),
      pao: catalogProduct.pao || 12,
      price: price,
      image: catalogProduct.image || '',
      notes: `Purchased from GlowTrack Shop for $${price.toFixed(2)}`,
      status: 'Active'
    });

    res.status(201).json({
      message: 'Product purchased successfully',
      walletBalance: user.walletBalance,
      product: shelfProduct
    });
  } catch (error) {
    console.error('Buy Product Error:', error.message);
    res.status(500).json({ message: 'Server error processing purchase' });
  }
};

module.exports = {
  addProduct,
  getProducts,
  getGlobalCatalog,
  updateProduct,
  deleteProduct,
  buyProduct
};
