import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { productService, authService } from '../services/api';
import { 
  ShoppingBag, 
  Search, 
  Wallet, 
  Plus, 
  X, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Sparkles,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';
import { Link } from 'react-router-dom';

const categoryColors = {
  Cleanser: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25',
  Toner: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  Serum: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/25',
  Moisturizer: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/25',
  Sunscreen: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25',
  Treatment: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  Mask: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25',
  Other: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/25'
};

export default function ProductShop() {
  const { user, setUser } = useAuth();
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Purchase Modal State
  const [confirmProduct, setConfirmProduct] = useState(null);
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState(null);
  const [purchaseError, setPurchaseError] = useState('');

  // Recharge Modal State
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('');
  const [recharging, setRecharging] = useState(false);
  const [rechargeSuccess, setRechargeSuccess] = useState(false);
  const [rechargeError, setRechargeError] = useState('');

  const loadCatalog = async () => {
    try {
      setLoading(true);
      const data = await productService.getCatalog();
      setCatalog(data);
    } catch (err) {
      console.error('Error fetching catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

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
      
      // Update AuthContext user state
      setUser(prev => ({
        ...prev,
        walletBalance: result.walletBalance
      }));

      setRechargeSuccess(true);
      setRechargeAmount('');
      setTimeout(() => {
        setRechargeSuccess(false);
        setShowRechargeModal(false);
      }, 1500);
    } catch (err) {
      setRechargeError(err.message || 'Error adding funds. Please try again.');
    } finally {
      setRecharging(false);
    }
  };

  const handleBuyProduct = async () => {
    if (!confirmProduct) return;

    setPurchasing(true);
    setPurchaseError('');
    setPurchaseSuccess(null);

    try {
      const result = await productService.buyProduct(confirmProduct._id);
      
      // Update AuthContext user state
      setUser(prev => ({
        ...prev,
        walletBalance: result.walletBalance
      }));

      setPurchaseSuccess(result.product);
      setTimeout(() => {
        setPurchaseSuccess(null);
        setConfirmProduct(null);
      }, 2000);
    } catch (err) {
      setPurchaseError(err.message || 'Purchase failed. Please try again.');
    } finally {
      setPurchasing(false);
    }
  };

  const categories = ['All', 'Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Treatment', 'Mask', 'Other'];

  const filteredCatalog = catalog.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.brand.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title & Wallet Panel Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        
        {/* Title Info */}
        <div className="md:col-span-2 space-y-1.5">
          <div className="flex items-center gap-2 text-violet-700 dark:text-night-primary">
            <ShoppingBag className="w-6 h-6" />
            <span className="text-sm uppercase font-extrabold tracking-widest font-poppins">GlowStore</span>
          </div>
          <h1 className="gt-page-title tracking-tight">Skincare Apothecary</h1>
          <p className="text-base text-gray-600 dark:text-slate-300">
            Browse and purchase clinical-grade products added by our expert dermatologists and administrators.
          </p>
        </div>

        {/* Wallet Balance Widget */}
        <div className="relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-day-hover to-pink-600 dark:from-night-primary dark:to-night-secondary text-white dark:text-slate-900 shadow-soft-lg border border-white/10 flex flex-col justify-between h-fit gap-4">
          <div className="absolute -right-4 -top-4 w-20 h-20 bg-white/10 rounded-full blur-lg" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Your Skincare Balance</span>
            </div>
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
          </div>
          <div>
            <span className="text-sm font-semibold">$</span>
            <span className="text-3xl font-black font-poppins tracking-tight">
              {(user?.walletBalance !== undefined ? user.walletBalance : 100.00).toFixed(2)}
            </span>
          </div>
          <button
            onClick={() => setShowRechargeModal(true)}
            className="w-full py-2.5 bg-white text-violet-700 dark:bg-slate-900 dark:text-white hover:bg-white/95 rounded-xl text-[15px] font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Top Up Wallet
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5">
        
        {/* Search */}
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-600 dark:text-slate-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brand, name, or formula..."
            className="gt-input pl-10 pr-4 py-2.5 text-[15px]"
          />
        </div>

        {/* Categories Carousel / Tabs */}
        <div className="flex gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0 scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-day-hover text-white dark:bg-night-primary dark:text-slate-900 shadow-sm'
                  : 'text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Catalog Grid */}
      {loading ? (
        <div className="py-24 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-violet-700 dark:text-night-primary" />
          <p className="text-base text-gray-600 dark:text-slate-300 mt-2 font-medium">Assembling product showroom...</p>
        </div>
      ) : filteredCatalog.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredCatalog.map(item => (
            <div 
              key={item._id}
              className="rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft p-5 flex flex-col justify-between space-y-4 hover:shadow-soft-lg hover:scale-[1.01] transition-all duration-200"
            >
              {/* Top Row: Category Badge & Price Tag */}
              <div className="flex items-center justify-between">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase border ${categoryColors[item.category] || 'bg-slate-500/15 text-slate-700'}`}>
                  {item.category}
                </span>
                <span className="text-base font-black text-violet-700 dark:text-night-primary font-poppins">
                  ${(item.price !== undefined ? item.price : 0.00).toFixed(2)}
                </span>
              </div>

              {/* Product Image */}
              <div className="w-full h-36 rounded-2xl overflow-hidden bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 dark:border-white/5 relative flex items-center justify-center">
                {item.image ? (
                  <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                ) : (
                  <ShoppingBag className="w-8 h-8 text-gray-600 dark:text-slate-300" />
                )}
              </div>

              {/* Product Info */}
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-day-text dark:text-night-text leading-snug line-clamp-1">{item.name}</h3>
                <p className="text-sm text-gray-600 dark:text-slate-300 font-bold uppercase tracking-wider">{item.brand}</p>
              </div>

              {/* Details summary */}
              <div className="text-sm text-day-text dark:text-night-text bg-day-bg/60 dark:bg-night-bg/30 p-3 rounded-xl border border-black/10 dark:border-white/10 line-clamp-2 leading-relaxed">
                {item.notes || 'No description logged by physician.'}
              </div>

              {/* Purchase Trigger */}
              <button
                onClick={() => {
                  setPurchaseError('');
                  setConfirmProduct(item);
                }}
                className="w-full py-3 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-[15px] font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Buy Product
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-white dark:bg-night-card rounded-3xl border border-black/5 dark:border-white/5 p-8 max-w-xl mx-auto space-y-4">
          <ShoppingBag className="w-12 h-12 text-violet-700/60 mx-auto" />
          <h3 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">No Products in Store</h3>
          <p className="text-base text-gray-600 dark:text-slate-300 max-w-md mx-auto">
            We currently don't have any products available matching your filter criteria. Check back soon for dermatologist selections!
          </p>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => setSelectedCategory('All')}
              className="px-5 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 text-sm font-bold text-day-text dark:text-night-text transition-all"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Purchase Confirmation Modal */}
      {confirmProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 dark:border-white/5 space-y-5 animate-fade-in-up">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Confirm Skincare Order</h2>
              <button 
                onClick={() => !purchasing && setConfirmProduct(null)} 
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                disabled={purchasing}
              >
                <X className="w-5 h-5 text-gray-600 dark:text-slate-300" />
              </button>
            </div>

            {/* Error Box */}
            {purchaseError && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{purchaseError}</span>
              </div>
            )}

            {/* Success Box */}
            {purchaseSuccess ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-500/20 text-emerald-600 rounded-full flex items-center justify-center mx-auto scale-110 transition-transform">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-base text-day-text dark:text-night-text">Order Dispatched!</h4>
                <p className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                  <strong>{purchaseSuccess.name}</strong> has been purchased and loaded into your Skincare Shelf.
                </p>
              </div>
            ) : (
              /* Confirmation Invoice details */
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-slate-300 font-semibold">Product Name:</span>
                    <span className="font-bold text-day-text dark:text-night-text">{confirmProduct.name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-slate-300 font-semibold">Brand/Mfg:</span>
                    <span className="font-bold text-day-text dark:text-night-text">{confirmProduct.brand}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-slate-300 font-semibold">Price:</span>
                    <span className="font-black text-violet-700 dark:text-night-primary font-poppins">${(confirmProduct.price || 0.00).toFixed(2)}</span>
                  </div>
                </div>

                <div className="space-y-2 text-sm font-semibold">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-slate-300">Current Wallet Balance:</span>
                    <span className="text-day-text dark:text-night-text">${(user?.walletBalance || 0.00).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-black/10 dark:border-white/10 pt-2 font-bold">
                    <span className="text-day-text dark:text-night-text">Remaining Balance:</span>
                    <span className={(user?.walletBalance || 0) < (confirmProduct.price || 0) ? 'text-rose-600 dark:text-rose-400 font-extrabold' : 'text-emerald-700 dark:text-emerald-400'}>
                      ${((user?.walletBalance || 0) - (confirmProduct.price || 0)).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Submit buttons */}
                <div className="flex gap-3 justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => setConfirmProduct(null)}
                    disabled={purchasing}
                    className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 text-[15px] font-bold text-day-text dark:text-night-text hover:bg-black/5 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyProduct}
                    disabled={purchasing || (user?.walletBalance || 0) < (confirmProduct.price || 0)}
                    className="px-6 py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-[15px] font-bold shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {purchasing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {purchasing ? 'Processing Order...' : 'Confirm Order'}
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Wallet Recharge Modal */}
      {showRechargeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 dark:border-white/5 space-y-5 animate-fade-in-up">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Top Up Wallet</h2>
              </div>
              <button 
                onClick={() => !recharging && setShowRechargeModal(false)} 
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                disabled={recharging}
              >
                <X className="w-5 h-5 text-gray-600 dark:text-slate-300" />
              </button>
            </div>

            {/* Error Box */}
            {rechargeError && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{rechargeError}</span>
              </div>
            )}

            {/* Success Box */}
            {rechargeSuccess ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-500/20 text-emerald-600 rounded-full flex items-center justify-center mx-auto scale-110 transition-transform">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-base text-day-text dark:text-night-text">Funds Added!</h4>
                <p className="text-sm text-gray-600 dark:text-slate-300">
                  Your wallet has been topped up successfully.
                </p>
              </div>
            ) : (
              /* Input Form */
              <form onSubmit={handleRecharge} className="space-y-4">
                <div className="space-y-1">
                  <label className="gt-label">Enter Amount ($) *</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-600 dark:text-slate-300" />
                    <input
                      type="number"
                      required
                      min="1"
                      max="1000"
                      step="any"
                      value={rechargeAmount}
                      onChange={(e) => setRechargeAmount(e.target.value)}
                      placeholder="50.00"
                      disabled={recharging}
                      className="gt-input pl-10 pr-4"
                    />
                  </div>
                </div>

                {/* Presets */}
                <div className="space-y-1.5">
                  <label className="gt-label">Select Quick Preset</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[10, 20, 50, 100].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRechargeAmount(val.toString())}
                        disabled={recharging}
                        className="py-2.5 border border-gray-300 dark:border-white/15 hover:border-violet-700 dark:hover:border-night-primary rounded-xl text-sm font-bold text-day-text dark:text-night-text hover:bg-day-primary/10 cursor-pointer disabled:opacity-50"
                      >
                        +${val}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit buttons */}
                <div className="flex gap-3 justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => setShowRechargeModal(false)}
                    disabled={recharging}
                    className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 text-[15px] font-bold text-day-text dark:text-night-text hover:bg-black/5 cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={recharging || !rechargeAmount}
                    className="px-6 py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-[15px] font-bold shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {recharging && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {recharging ? 'Adding...' : 'Add Funds'}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
