const Product = require('../models/Product');
const User = require('../models/User');
const { uploadToCloudOrLocal } = require('../middleware/uploadMiddleware');
const { computeProductStockInfo, recordInventoryHistory } = require('../utils/inventoryHelpers');

const parseBooleanFlag = (val, fallback = true) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true') return true;
    if (val.toLowerCase() === 'false') return false;
  }
  return fallback;
};

// @desc    Add a product
// @route   POST /product  |  POST /api/products
// @access  Private (Admin / Doctor)
const addProduct = async (req, res) => {
  try {
    const {
      name,
      brand,
      category,
      purchaseDate,
      expiryDate,
      pao,
      openedDate,
      notes,
      price,
      mrp,
      discountPercent,
      stock,
      stockQuantity,
      lowStockThreshold,
      isActive,
      description
    } = req.body;

    if (!name || !brand || !category) {
      return res.status(400).json({ message: 'Product name, brand, and category are required' });
    }

    const rawStock = stockQuantity !== undefined ? stockQuantity : stock;
    if (rawStock === undefined || rawStock === null || String(rawStock).trim() === '') {
      return res.status(400).json({ message: 'Initial stock quantity is required' });
    }

    const parsedStock = Number(rawStock);
    if (!Number.isFinite(parsedStock) || parsedStock < 0 || !Number.isInteger(parsedStock)) {
      return res.status(400).json({ message: 'Stock quantity must be a non-negative whole number' });
    }

    const parsedThreshold =
      lowStockThreshold !== undefined && lowStockThreshold !== null && String(lowStockThreshold).trim() !== ''
        ? Number(lowStockThreshold)
        : 5;
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      return res.status(400).json({ message: 'Low stock threshold must be a non-negative number' });
    }

    let imageUrl = '';
    if (req.file) {
      const uploadResult = await uploadToCloudOrLocal(req.file, req);
      imageUrl = uploadResult.url;
    } else if (req.body.image) {
      imageUrl = req.body.image;
    }

    const numericPrice = price !== undefined ? Number(price) : 0.00;
    const numericMrp = mrp !== undefined && Number(mrp) > 0 ? Number(mrp) : numericPrice;
    const numericDiscount = discountPercent !== undefined
      ? Math.min(95, Math.max(0, Number(discountPercent)))
      : (numericMrp > numericPrice ? Math.round(((numericMrp - numericPrice) / numericMrp) * 100) : 0);

    const now = new Date();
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
      description: description || notes || '',
      price: numericPrice,
      mrp: numericMrp,
      discountPercent: numericDiscount,
      stock: parsedStock,
      stockQuantity: parsedStock,
      lowStockThreshold: parsedThreshold,
      isActive: parseBooleanFlag(isActive, true),
      stockUpdatedAt: now,
      image: imageUrl,
      status: 'Active'
    });

    await recordInventoryHistory({
      productId: product._id,
      productName: product.name,
      previousQuantity: 0,
      updatedQuantity: parsedStock,
      reason: 'Initial product creation',
      actionType: 'INITIAL_STOCK',
      updatedBy: req.user.id,
      updatedByRole: req.user.role || 'receptionist'
    });

    res.status(201).json(computeProductStockInfo(product));
  } catch (error) {
    console.error('Add Product Error:', error.message);
    res.status(500).json({ message: 'Server error adding product' });
  }
};

// @desc    Get global product catalog
// @route   GET /product/catalog  |  GET /api/products
// @access  Private
const getGlobalCatalog = async (req, res) => {
  try {
    const catalogUsers = await User.find({ role: { $in: ['receptionist', 'doctor', 'developer'] } }).select('_id');
    const catalogUserIds = catalogUsers.map(u => u._id);

    const query = {
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' }
    };

    const isPrivileged = req.user && ['receptionist', 'doctor', 'developer'].includes(req.user.role);
    if (!isPrivileged || req.query.activeOnly === 'true') {
      query.isActive = { $ne: false };
    }

    const catalog = await Product.find(query).sort({ name: 1 });
    res.json(catalog.map(computeProductStockInfo));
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
// @route   PUT /product/:id (also fallback to body parameter id)  |  PUT /api/products/:id
// @access  Private (Admin / Doctor)
const updateProduct = async (req, res) => {
  try {
    const productId = req.params.id || req.body.id || req.body._id;
    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required for update' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const prevQty = typeof product.stockQuantity === 'number' ? product.stockQuantity : null;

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
    product.description = req.body.description !== undefined ? req.body.description : product.description;
    product.price = req.body.price !== undefined ? Number(req.body.price) : product.price;
    product.mrp = req.body.mrp !== undefined ? Number(req.body.mrp) : product.mrp;
    product.discountPercent = req.body.discountPercent !== undefined ? Number(req.body.discountPercent) : product.discountPercent;

    if (req.body.lowStockThreshold !== undefined && req.body.lowStockThreshold !== '') {
      const threshold = Number(req.body.lowStockThreshold);
      if (!Number.isFinite(threshold) || threshold < 0) {
        return res.status(400).json({ message: 'Low stock threshold must be a non-negative number' });
      }
      product.lowStockThreshold = threshold;
    }

    if (req.body.isActive !== undefined) {
      product.isActive = parseBooleanFlag(req.body.isActive, product.isActive);
    }

    let stockChanged = false;
    let nextQty = prevQty;
    const rawStock = req.body.stockQuantity !== undefined ? req.body.stockQuantity : req.body.stock;
    if (rawStock !== undefined && rawStock !== null && String(rawStock).trim() !== '') {
      const parsedStock = Number(rawStock);
      if (!Number.isFinite(parsedStock) || parsedStock < 0 || !Number.isInteger(parsedStock)) {
        return res.status(400).json({ message: 'Stock quantity must be a non-negative whole number' });
      }
      if (prevQty !== parsedStock) {
        stockChanged = true;
        nextQty = parsedStock;
        product.stockQuantity = parsedStock;
        product.stock = parsedStock;
        product.stockUpdatedAt = new Date();
      }
    }

    if (req.file) {
      const uploadResult = await uploadToCloudOrLocal(req.file, req);
      product.image = uploadResult.url;
    } else if (req.body.image !== undefined) {
      product.image = req.body.image;
    }

    const updatedProduct = await product.save();

    if (stockChanged) {
      await recordInventoryHistory({
        productId: updatedProduct._id,
        productName: updatedProduct.name,
        previousQuantity: prevQty,
        updatedQuantity: nextQty,
        reason: req.body.stockReason || (prevQty === null ? 'Legacy inventory setup' : 'Updated via product editor'),
        actionType: prevQty === null ? 'LEGACY_SETUP' : 'EDIT',
        updatedBy: req.user.id,
        updatedByRole: req.user.role || 'receptionist'
      });
    }

    res.json(computeProductStockInfo(updatedProduct));
  } catch (error) {
    console.error('Update Product Error:', error.message);
    res.status(500).json({ message: 'Server error updating product' });
  }
};

// @desc    Update product stock quantity, threshold, or active status
// @route   PATCH /product/:id/stock  |  PATCH /api/products/:id/stock
// @access  Private (Admin / Doctor)
const updateProductStock = async (req, res) => {
  try {
    const productId = req.params.id;
    const { stockQuantity, adjustment, reason, lowStockThreshold, isActive } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const prevQty = typeof product.stockQuantity === 'number' ? product.stockQuantity : null;
    let nextQty = prevQty;
    let stockModified = false;

    if (stockQuantity !== undefined && stockQuantity !== null && String(stockQuantity).trim() !== '') {
      const parsed = Number(stockQuantity);
      if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
        return res.status(400).json({ message: 'Stock quantity must be a non-negative whole number' });
      }
      nextQty = parsed;
      stockModified = prevQty !== nextQty;
    } else if (adjustment !== undefined && adjustment !== null && String(adjustment).trim() !== '') {
      if (prevQty === null) {
        return res.status(400).json({ message: 'Inventory setup required: set an initial stock quantity before adjusting' });
      }
      const delta = Number(adjustment);
      if (!Number.isFinite(delta) || !Number.isInteger(delta)) {
        return res.status(400).json({ message: 'Stock adjustment must be a whole number' });
      }
      nextQty = prevQty + delta;
      if (nextQty < 0) {
        return res.status(400).json({ message: `Stock quantity cannot be negative (current: ${prevQty})` });
      }
      stockModified = delta !== 0;
    }

    if (lowStockThreshold !== undefined && lowStockThreshold !== null && String(lowStockThreshold).trim() !== '') {
      const parsedThreshold = Number(lowStockThreshold);
      if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
        return res.status(400).json({ message: 'Low stock threshold must be a non-negative number' });
      }
      product.lowStockThreshold = parsedThreshold;
    }

    if (isActive !== undefined) {
      product.isActive = parseBooleanFlag(isActive, product.isActive);
    }

    if (stockModified) {
      product.stockQuantity = nextQty;
      product.stock = nextQty;
      product.stockUpdatedAt = new Date();
    }

    const updatedProduct = await product.save();

    if (stockModified) {
      const diff = nextQty - (prevQty === null ? 0 : prevQty);
      const actionType =
        prevQty === null
          ? 'LEGACY_SETUP'
          : diff > 0
          ? 'RESTOCK'
          : 'DEDUCTION';
      const defaultReason =
        prevQty === null
          ? 'Legacy product inventory setup'
          : diff > 0
          ? 'Manual stock increase by Admin'
          : 'Manual stock decrease by Admin';

      await recordInventoryHistory({
        productId: updatedProduct._id,
        productName: updatedProduct.name,
        previousQuantity: prevQty,
        updatedQuantity: nextQty,
        reason: (reason && String(reason).trim()) || defaultReason,
        actionType,
        updatedBy: req.user.id,
        updatedByRole: req.user.role || 'receptionist'
      });
    }

    res.json(computeProductStockInfo(updatedProduct));
  } catch (error) {
    console.error('Update Product Stock Error:', error.message);
    res.status(500).json({ message: 'Server error updating product stock' });
  }
};

// @desc    Delete a product
// @route   DELETE /product/:id (also fallback to body parameter id or query parameter)
// @access  Private (Admin / Doctor)
const deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id || req.body.id || req.query.id;
    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required for deletion' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await Product.deleteOne({ _id: productId });
    res.json({ message: 'Product removed permanently from catalog', id: productId, status: 'Deleted' });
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
    if (!catalogProduct || catalogProduct.isActive === false || catalogProduct.status === 'Cancelled') {
      return res.status(404).json({ message: 'Catalog product not found or unavailable' });
    }

    if (typeof catalogProduct.stockQuantity !== 'number' || catalogProduct.stockQuantity <= 0) {
      return res.status(400).json({ message: `${catalogProduct.name} is currently out of stock` });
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
      return res.status(400).json({ message: `Insufficient funds. Balance: ₹${user.walletBalance.toFixed(2)}, Price: ₹${price.toFixed(2)}` });
    }

    // Atomically decrement stock
    const decremented = await Product.findOneAndUpdate(
      { _id: productId, isActive: { $ne: false }, stockQuantity: { $gte: 1 } },
      { $inc: { stockQuantity: -1, stock: -1 }, $set: { stockUpdatedAt: new Date() } },
      { new: true }
    );
    if (!decremented) {
      return res.status(400).json({ message: `${catalogProduct.name} is currently out of stock` });
    }

    // Deduct funds
    user.walletBalance = Number((user.walletBalance - price).toFixed(2));
    await user.save();

    await recordInventoryHistory({
      productId: decremented._id,
      productName: decremented.name,
      previousQuantity: decremented.stockQuantity + 1,
      updatedQuantity: decremented.stockQuantity,
      reason: 'Direct patient purchase',
      actionType: 'ORDER_PURCHASE',
      updatedBy: user._id,
      updatedByRole: 'patient'
    });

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
      notes: `Purchased from GlowTrack Shop for ₹${price.toFixed(2)}`,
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

// @desc    Get single catalog product details
// @route   GET /product/catalog/:id  |  GET /api/products/:id
// @access  Private
const getCatalogProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(computeProductStockInfo(product));
  } catch (error) {
    console.error('Get Catalog Product Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving product details' });
  }
};

// @desc    Get user's wishlist
// @route   GET /product/wishlist
// @access  Private
const getWishlist = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('wishlist');
    res.json(user?.wishlist || []);
  } catch (error) {
    console.error('Get Wishlist Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving wishlist' });
  }
};

// @desc    Toggle product in user's wishlist
// @route   POST /product/wishlist/:id
// @access  Private
const toggleWishlist = async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const index = user.wishlist.findIndex((id) => id.toString() === productId);
    let wishlisted = false;
    if (index > -1) {
      user.wishlist.splice(index, 1);
      wishlisted = false;
    } else {
      user.wishlist.push(productId);
      wishlisted = true;
    }

    await user.save();
    res.json({
      wishlisted,
      wishlist: user.wishlist,
      message: wishlisted ? 'Added to wishlist' : 'Removed from wishlist'
    });
  } catch (error) {
    console.error('Toggle Wishlist Error:', error.message);
    res.status(500).json({ message: 'Server error updating wishlist' });
  }
};

module.exports = {
  addProduct,
  getProducts,
  getGlobalCatalog,
  getCatalogProductById,
  updateProduct,
  updateProductStock,
  deleteProduct
};
