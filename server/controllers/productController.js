const Product = require('../models/Product');
const User = require('../models/User');
const { uploadToCloudOrLocal } = require('../middleware/uploadMiddleware');

// @desc    Add a product
// @route   POST /product
// @access  Private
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
      description
    } = req.body;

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

    const numericPrice = price !== undefined ? Number(price) : 0.00;
    const numericMrp = mrp !== undefined && Number(mrp) > 0 ? Number(mrp) : numericPrice;
    const numericDiscount = discountPercent !== undefined
      ? Math.min(95, Math.max(0, Number(discountPercent)))
      : (numericMrp > numericPrice ? Math.round(((numericMrp - numericPrice) / numericMrp) * 100) : 0);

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
      stock: stock !== undefined ? Math.max(0, Number(stock)) : 50,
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
    const catalog = await Product.find({
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' }
    }).sort({ name: 1 });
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
    product.stock = req.body.stock !== undefined ? Math.max(0, Number(req.body.stock)) : product.stock;

    if (req.file) {
      const uploadResult = await uploadToCloudOrLocal(req.file, req);
      product.image = uploadResult.url;
    } else if (req.body.image !== undefined) {
      product.image = req.body.image;
    }

    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (error) {
    console.error('Update Product Error:', error.message);
    res.status(500).json({ message: 'Server error updating product' });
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

// @desc    Get single catalog product details
// @route   GET /product/catalog/:id
// @access  Private
const getCatalogProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(product);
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
  getWishlist,
  toggleWishlist,
  updateProduct,
  deleteProduct,
  buyProduct
};
