import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { productService, authService, cartService } from '../services/api';
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  Wallet,
  Plus,
  Minus,
  X,
  Heart,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Package,
  Filter,
  Eye,
  Zap
} from 'lucide-react';

const categoryColors = {
  Cleanser: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  Toner: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  Serum: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Moisturizer: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
  Sunscreen: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  Treatment: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
  Mask: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  Other: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30'
};

export default function ProductShop() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [cart, setCart] = useState({ items: [], itemCount: 0, pricing: { subtotal: 0, totalAmount: 0 } });
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [priceFilter, setPriceFilter] = useState('All');
  const [wishlistOnly, setWishlistOnly] = useState(false);

  // Per-card quantity
  const [quantities, setQuantities] = useState({});
  const [addingId, setAddingId] = useState('');
  const [toast, setToast] = useState(null);

  // Product Detail Modal
  const [detailProduct, setDetailProduct] = useState(null);

  // Wallet Recharge Modal
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('');
  const [recharging, setRecharging] = useState(false);
  const [rechargeSuccess, setRechargeSuccess] = useState(false);
  const [rechargeError, setRechargeError] = useState('');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadShopData = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const [catalogData, wishlistData, cartData] = await Promise.all([
        productService.getCatalog(),
        productService.getWishlist().catch(() => []),
        cartService.getCart().catch(() => ({ items: [], itemCount: 0, pricing: { subtotal: 0, totalAmount: 0 } }))
      ]);
      setCatalog(catalogData);
      setWishlistIds((wishlistData || []).map((p) => (typeof p === 'string' ? p : p._id)));
      setCart(cartData);
      setDetailProduct((prev) =>
        prev ? catalogData.find((p) => p._id === prev._id) || prev : null
      );
    } catch (err) {
      console.error('Error loading shop:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadShopData();

    const handleRefresh = () => {
      if (document.visibilityState === 'visible') {
        loadShopData({ silent: true });
      }
    };
    const handleFocus = () => loadShopData({ silent: true });

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleRefresh);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleRefresh);
    };
  }, []);

  const brands = useMemo(() => {
    const set = new Set(catalog.map((p) => p.brand).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [catalog]);

  const categories = ['All', 'Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Treatment', 'Mask', 'Other'];

  const filteredCatalog = useMemo(() => {
    return catalog.filter((item) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        (item.description || item.notes || '').toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesBrand = selectedBrand === 'All' || item.brand === selectedBrand;
      const matchesWishlist = !wishlistOnly || wishlistIds.includes(item._id);

      const price = Number(item.price || 0);
      let matchesPrice = true;
      if (priceFilter === 'under15') matchesPrice = price < 15;
      else if (priceFilter === '15to30') matchesPrice = price >= 15 && price <= 30;
      else if (priceFilter === 'over30') matchesPrice = price > 30;

      return matchesSearch && matchesCategory && matchesBrand && matchesPrice && matchesWishlist;
    });
  }, [catalog, searchQuery, selectedCategory, selectedBrand, priceFilter, wishlistOnly, wishlistIds]);

  const getQty = (id) => quantities[id] || 1;
  const setQty = (id, next) => {
    setQuantities((prev) => ({ ...prev, [id]: Math.max(1, next) }));
  };

  const handleAddToCart = async (product, goToCheckout = false) => {
    const qty = getQty(product._id);
    setAddingId(product._id);
    try {
      const updatedCart = await cartService.addToCart(product._id, qty);
      setCart(updatedCart);
      window.dispatchEvent(new Event('glowtrack_cart_updated'));
      if (goToCheckout) {
        navigate('/checkout');
      } else {
        showToast(`Added ${qty} × ${product.name} to your cart`);
      }
    } catch (err) {
      showToast(err.message || 'Could not add to cart', 'error');
    } finally {
      setAddingId('');
    }
  };

  const handleToggleWishlist = async (productId) => {
    try {
      const res = await productService.toggleWishlist(productId);
      setWishlistIds(res.wishlist.map((id) => id.toString()));
      showToast(res.wishlisted ? 'Saved to Wishlist' : 'Removed from Wishlist');
    } catch (err) {
      showToast(err.message || 'Wishlist update failed', 'error');
    }
  };

  const handleRecharge = async (e) => {
    e.preventDefault();
    const amount = parseFloat(rechargeAmount);
    if (isNaN(amount) || amount <= 0) {
      return setRechargeError('Please enter a valid positive amount.');
    }

    setRecharging(true);
    setRechargeError('');
    setRechargeSuccess(false);

    try {
      const result = await authService.rechargeWallet(amount);
      setUser((prev) => ({ ...prev, walletBalance: result.walletBalance }));
      setRechargeSuccess(true);
      setRechargeAmount('');
      setTimeout(() => {
        setRechargeSuccess(false);
        setShowRechargeModal(false);
      }, 1200);
    } catch (err) {
      setRechargeError(err.message || 'Error adding funds.');
    } finally {
      setRecharging(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      {/* Toast Banner */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-sm font-bold animate-fade-in-up ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      {/* Header + Quick Cart & Wallet Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <div className="lg:col-span-2 bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <ShoppingBag className="w-5 h-5" />
                <span className="text-xs font-extrabold uppercase tracking-widest">GlowTrack Store</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1">
                Clinical Skincare Marketplace
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300 mt-1">
                Dermatologist-approved products with fast doorstep delivery and live order tracking.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Link
                to="/orders"
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-900 dark:text-white text-sm font-bold flex items-center gap-2 transition-colors"
              >
                <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                My Orders
              </Link>
              <Link
                to="/cart"
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                Cart ({cart.itemCount || 0})
                {cart.pricing?.subtotal > 0 && (
                  <span className="ml-1 px-2 py-0.5 rounded-lg bg-white/20 text-xs">
                    ${cart.pricing.subtotal.toFixed(2)}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-3.5 w-4 h-4 text-gray-500 dark:text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cleansers, serums, sunscreens, or brands..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm sm:text-base"
            />
          </div>
        </div>

        {/* Wallet Card */}
        <div className="relative overflow-hidden rounded-3xl p-6 bg-gradient-to-br from-blue-600 to-emerald-600 text-white shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">GlowTrack Wallet</span>
            </div>
            <Sparkles className="w-4 h-4 text-emerald-200" />
          </div>
          <div>
            <p className="text-xs text-blue-100 font-medium">Available Balance</p>
            <p className="text-3xl font-black tracking-tight mt-0.5">
              ${(user?.walletBalance !== undefined ? user.walletBalance : 100.0).toFixed(2)}
            </p>
          </div>
          <button
            onClick={() => setShowRechargeModal(true)}
            className="w-full py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm flex items-center justify-center gap-1.5 shadow transition-colors"
          >
            <Plus className="w-4 h-4" />
            Top Up Wallet
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-night-card rounded-3xl p-4 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
            <Filter className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Filters</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Brand Filter */}
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-semibold text-gray-900 dark:text-white"
            >
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Brands' : b}
                </option>
              ))}
            </select>

            {/* Price Filter */}
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-semibold text-gray-900 dark:text-white"
            >
              <option value="All">Any Price</option>
              <option value="under15">Under $15</option>
              <option value="15to30">$15 – $30</option>
              <option value="over30">Over $30</option>
            </select>

            {/* Wishlist Toggle */}
            <button
              onClick={() => setWishlistOnly((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold border flex items-center gap-1.5 transition-colors ${
                wishlistOnly
                  ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-500/20 dark:border-rose-500/40 dark:text-rose-300'
                  : 'bg-slate-50 border-slate-200 text-gray-700 dark:bg-night-bg dark:border-white/10 dark:text-slate-300'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlistOnly ? 'fill-rose-600 text-rose-600' : ''}`} />
              Wishlist ({wishlistIds.length})
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-gray-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="text-base text-gray-600 dark:text-slate-300 mt-3 font-medium">Loading skincare catalog...</p>
        </div>
      ) : filteredCatalog.length === 0 ? (
        <div className="bg-white dark:bg-night-card rounded-3xl p-12 text-center border border-slate-200 dark:border-white/10">
          <ShoppingBag className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">No matching products found</h3>
          <p className="text-sm text-gray-600 dark:text-slate-400 mt-1">
            Try clearing your search or switching category/brand filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredCatalog.map((item) => {
            const isWishlisted = wishlistIds.includes(item._id);
            const hasStockQty = typeof item.stockQuantity === 'number' && !item.inventorySetupRequired;
            const stock = hasStockQty ? item.stockQuantity : 0;
            const outOfStock = !hasStockQty || stock <= 0;
            const statusLabel = item.stockStatus === 'Inventory Setup Required' ? 'Out of Stock' : (item.stockStatus || (outOfStock ? 'Out of Stock' : 'In Stock'));
            const isLowStock = statusLabel === 'Low Stock';
            const price = Number(item.price || 0);
            const mrp = Number(item.mrp && item.mrp > price ? item.mrp : price);
            const discountPct = item.discountPercent || (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
            const qty = Math.min(getQty(item._id), Math.max(1, stock));

            return (
              <div
                key={item._id}
                className="bg-white dark:bg-night-card rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Row: Category + Wishlist */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${categoryColors[item.category] || categoryColors.Other}`}>
                      {item.category}
                    </span>
                    <button
                      onClick={() => handleToggleWishlist(item._id)}
                      title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                      className="p-1.5 rounded-full hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                    >
                      <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-gray-400'}`} />
                    </button>
                  </div>

                  {/* Image */}
                  <button
                    type="button"
                    onClick={() => setDetailProduct(item)}
                    className="w-full h-44 rounded-2xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-100 dark:border-white/5 flex items-center justify-center relative group"
                  >
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <ShoppingBag className="w-10 h-10 text-gray-400" />
                    )}
                    <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 text-gray-900 dark:text-white text-xs font-bold flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shadow">
                      <Eye className="w-3.5 h-3.5" /> Details
                    </span>
                  </button>

                  {/* Title & Brand */}
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {item.brand}
                    </p>
                    <h3
                      onClick={() => setDetailProduct(item)}
                      className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-snug line-clamp-2 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 mt-0.5"
                    >
                      {item.name}
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-slate-400 line-clamp-2 mt-1">
                      {item.description || item.notes || 'Dermatologist-curated clinical skincare formula.'}
                    </p>
                  </div>

                  {/* Price & Stock */}
                  <div className="flex items-baseline justify-between gap-2 pt-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-black text-gray-900 dark:text-white">${price.toFixed(2)}</span>
                      {mrp > price && (
                        <span className="text-xs text-gray-400 line-through">${mrp.toFixed(2)}</span>
                      )}
                      {discountPct > 0 && (
                        <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          {discountPct}% off
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          outOfStock
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : isLowStock
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                        {outOfStock ? 'Currently unavailable' : `${stock} available`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quantity & Actions */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-600 dark:text-slate-400">Quantity</span>
                    <div className="flex items-center gap-2 bg-slate-100 dark:bg-night-bg rounded-xl p-1">
                      <button
                        type="button"
                        disabled={qty <= 1 || outOfStock}
                        onClick={() => setQty(item._id, qty - 1)}
                        className="p-1 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-40 text-gray-900 dark:text-white"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold text-gray-900 dark:text-white">{qty}</span>
                      <button
                        type="button"
                        disabled={qty >= stock || outOfStock}
                        onClick={() => setQty(item._id, qty + 1)}
                        className="p-1 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-40 text-gray-900 dark:text-white"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={outOfStock || addingId === item._id}
                      onClick={() => handleAddToCart(item, false)}
                      className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {addingId === item._id ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      disabled={outOfStock || addingId === item._id}
                      onClick={() => handleAddToCart(item, true)}
                      className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Zap className="w-4 h-4" />
                      Buy Now
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Detail Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${categoryColors[detailProduct.category] || categoryColors.Other}`}>
                  {detailProduct.category}
                </span>
                <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white mt-2">{detailProduct.name}</h2>
                <p className="text-sm font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{detailProduct.brand}</p>
              </div>
              <button
                onClick={() => setDetailProduct(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-gray-600 dark:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="h-60 rounded-2xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 flex items-center justify-center">
                {detailProduct.image ? (
                  <img src={detailProduct.image} alt={detailProduct.name} className="w-full h-full object-cover" />
                ) : (
                  <ShoppingBag className="w-12 h-12 text-gray-400" />
                )}
              </div>
              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl font-black text-gray-900 dark:text-white">
                      ${Number(detailProduct.price || 0).toFixed(2)}
                    </span>
                    {detailProduct.mrp > detailProduct.price && (
                      <span className="text-sm text-gray-400 line-through">${Number(detailProduct.mrp).toFixed(2)}</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-700 dark:text-slate-300 leading-relaxed">
                    {detailProduct.description || detailProduct.notes || 'Clinically formulated skincare product.'}
                  </p>
                  <div className="text-xs text-gray-600 dark:text-slate-400 space-y-1">
                    <p><strong>PAO:</strong> {detailProduct.pao || 12} months after opening</p>
                    <p>
                      <strong>Availability:</strong>{' '}
                      {typeof detailProduct.stockQuantity === 'number' && detailProduct.stockQuantity > 0
                        ? `${detailProduct.stockStatus || 'In Stock'} (${detailProduct.stockQuantity} units available)`
                        : 'Out of Stock'}
                    </p>
                    <p><strong>Delivery:</strong> Free shipping on orders over $50</p>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button
                    onClick={() => {
                      handleAddToCart(detailProduct, false);
                      setDetailProduct(null);
                    }}
                    disabled={typeof detailProduct.stockQuantity !== 'number' || detailProduct.stockQuantity <= 0}
                    className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-sm"
                  >
                    Add to Cart
                  </button>
                  <button
                    onClick={() => {
                      handleAddToCart(detailProduct, true);
                      setDetailProduct(null);
                    }}
                    disabled={typeof detailProduct.stockQuantity !== 'number' || detailProduct.stockQuantity <= 0}
                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-sm"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wallet Recharge Modal */}
      {showRechargeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Top Up GlowTrack Wallet</h3>
              <button onClick={() => setShowRechargeModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-5 h-5 text-gray-600 dark:text-slate-300" />
              </button>
            </div>
            <form onSubmit={handleRecharge} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 dark:text-slate-300 mb-1.5">Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                  placeholder="e.g. 50.00"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-gray-900 dark:text-white"
                  required
                />
              </div>
              {rechargeError && <p className="text-sm text-rose-600 font-semibold">{rechargeError}</p>}
              {rechargeSuccess && <p className="text-sm text-emerald-600 font-semibold">Wallet recharged successfully!</p>}
              <button
                type="submit"
                disabled={recharging}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {recharging && <Loader2 className="w-4 h-4 animate-spin" />}
                Add Funds
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
