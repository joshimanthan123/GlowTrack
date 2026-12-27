const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const { calculateOrderPricing } = require('../utils/orderHelpers');
const { computeProductStockInfo } = require('../utils/inventoryHelpers');

const buildCartResponse = async (cartDoc) => {
  if (!cartDoc) {
    return {
      items: [],
      itemCount: 0,
      pricing: calculateOrderPricing([])
    };
  }

  await cartDoc.populate('items.productId');
  const validItems = cartDoc.items.filter(
    (i) => i.productId && i.productId.status !== 'Cancelled' && i.productId.isActive !== false
  );

  const formattedItems = validItems.map((item) => {
    const p = computeProductStockInfo(item.productId);
    const unitPrice = Number(p.price || 0);
    const mrp = Number(p.mrp && p.mrp > unitPrice ? p.mrp : unitPrice);
    const stock = typeof p.stockQuantity === 'number' ? p.stockQuantity : 0;
    return {
      _id: item._id,
      productId: p._id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      image: p.image || '',
      unitPrice,
      mrp,
      discountPercent: p.discountPercent || (mrp > unitPrice ? Math.round(((mrp - unitPrice) / mrp) * 100) : 0),
      stock,
      stockQuantity: stock,
      stockStatus: p.stockStatus,
      lowStockThreshold: p.lowStockThreshold,
      quantity: item.quantity,
      itemTotal: Math.round(unitPrice * item.quantity * 100) / 100
    };
  });

  const pricing = calculateOrderPricing(formattedItems);
  const itemCount = formattedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    items: formattedItems,
    itemCount,
    pricing
  };
};

// @desc    Get current user's cart
// @route   GET /cart
// @access  Private
const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.id });
    const response = await buildCartResponse(cart);
    res.json(response);
  } catch (error) {
    console.error('Get Cart Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving cart' });
  }
};

// @desc    Add product to cart
// @route   POST /cart/add
// @access  Private
const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);

    if (!productId) {
      return res.status(400).json({ message: 'Product ID is required' });
    }

    const catalogUsers = await User.find({ role: { $in: ['admin', 'doctor'] } }).select('_id');
    const catalogUserIds = catalogUsers.map((u) => u._id);

    const product = await Product.findOne({
      _id: productId,
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' },
      isActive: { $ne: false }
    });

    if (!product) {
      return res.status(404).json({ message: 'Catalog product not found' });
    }

    if (typeof product.stockQuantity !== 'number') {
      return res.status(400).json({ message: `${product.name} is currently unavailable` });
    }

    const availableStock = product.stockQuantity;
    if (availableStock <= 0) {
      return res.status(400).json({ message: `${product.name} is currently out of stock` });
    }

    let cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      cart = new Cart({ userId: req.user.id, items: [] });
    }

    const existingIndex = cart.items.findIndex((i) => i.productId.toString() === productId);
    if (existingIndex > -1) {
      const nextQty = cart.items[existingIndex].quantity + qty;
      if (nextQty > availableStock) {
        return res.status(400).json({ message: `Only ${availableStock} unit(s) available in stock` });
      }
      cart.items[existingIndex].quantity = nextQty;
    } else {
      if (qty > availableStock) {
        return res.status(400).json({ message: `Only ${availableStock} unit(s) available in stock` });
      }
      cart.items.push({ productId, quantity: qty });
    }

    await cart.save();
    const response = await buildCartResponse(cart);
    res.status(200).json(response);
  } catch (error) {
    console.error('Add To Cart Error:', error.message);
    res.status(500).json({ message: 'Server error adding product to cart' });
  }
};

// @desc    Update cart item quantity
// @route   PUT /cart/update
// @access  Private
const updateCartItem = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const qty = parseInt(quantity, 10);

    if (!productId || isNaN(qty)) {
      return res.status(400).json({ message: 'Product ID and valid quantity are required' });
    }

    const cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    if (qty <= 0) {
      cart.items = cart.items.filter((i) => i.productId.toString() !== productId);
    } else {
      const product = await Product.findById(productId);
      if (!product || product.isActive === false || product.status === 'Cancelled') {
        return res.status(404).json({ message: 'Product not found' });
      }
      if (typeof product.stockQuantity !== 'number') {
        return res.status(400).json({ message: `${product.name} is currently unavailable` });
      }
      const availableStock = product.stockQuantity;
      if (qty > availableStock) {
        return res.status(400).json({ message: `Only ${availableStock} unit(s) available in stock` });
      }

      const item = cart.items.find((i) => i.productId.toString() === productId);
      if (!item) {
        return res.status(404).json({ message: 'Item not in cart' });
      }
      item.quantity = qty;
    }

    await cart.save();
    const response = await buildCartResponse(cart);
    res.json(response);
  } catch (error) {
    console.error('Update Cart Error:', error.message);
    res.status(500).json({ message: 'Server error updating cart' });
  }
};

// @desc    Remove item from cart
// @route   DELETE /cart/remove/:productId
// @access  Private
const removeCartItem = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.id });
    if (!cart) {
      return res.json(await buildCartResponse(null));
    }

    cart.items = cart.items.filter((i) => i.productId.toString() !== req.params.productId);
    await cart.save();
    const response = await buildCartResponse(cart);
    res.json(response);
  } catch (error) {
    console.error('Remove Cart Item Error:', error.message);
    res.status(500).json({ message: 'Server error removing item from cart' });
  }
};

// @desc    Clear cart
// @route   DELETE /cart/clear
// @access  Private
const clearCart = async (req, res) => {
  try {
    await Cart.findOneAndUpdate({ userId: req.user.id }, { $set: { items: [] } });
    res.json(await buildCartResponse(null));
  } catch (error) {
    console.error('Clear Cart Error:', error.message);
    res.status(500).json({ message: 'Server error clearing cart' });
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart
};
