import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Plus, X, AlertCircle, Calendar, Sparkles, Trash2, CheckCircle2, RotateCcw } from 'lucide-react';

const categoryColors = {
  Cleanser: 'bg-blue-500/10 text-blue-500',
  Toner: 'bg-indigo-500/10 text-indigo-500',
  Serum: 'bg-purple-500/10 text-purple-500',
  Moisturizer: 'bg-pink-500/10 text-pink-500',
  Sunscreen: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  Treatment: 'bg-emerald-500/10 text-emerald-500',
  Mask: 'bg-teal-500/10 text-teal-500',
  Other: 'bg-slate-500/10 text-slate-500'
};

export default function ProductShelf() {
  const { setUser } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form Fields
  const [catalog, setCatalog] = useState([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Cleanser');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [pao, setPao] = useState(12);
  const [openedDate, setOpenedDate] = useState('');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const [shelfData, catalogData] = await Promise.all([
        productService.getProducts(),
        productService.getCatalog().catch(() => [])
      ]);
      setProducts(shelfData);
      setCatalog(catalogData);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleCatalogChange = (cid) => {
    setSelectedCatalogId(cid);
    if (cid === 'custom' || !cid) {
      setName('');
      setBrand('');
      setCategory('Cleanser');
    } else {
      const match = catalog.find(item => item._id === cid);
      if (match) {
        setName(match.name);
        setBrand(match.brand);
        setCategory(match.category);
      }
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!name || !brand || !category) {
      return setFormError('Product name, brand, and category are required');
    }

    setSubmitting(true);
    setFormError('');

    try {
      await productService.addProduct({
        name,
        brand,
        category,
        purchaseDate,
        expiryDate: expiryDate || null,
        pao: parseInt(pao, 10),
        openedDate: openedDate || null,
        notes
      });

      // Clear Form & Close Modal
      setName('');
      setBrand('');
      setCategory('Cleanser');
      setPurchaseDate(new Date().toISOString().split('T')[0]);
      setExpiryDate('');
      setPao(12);
      setOpenedDate('');
      setNotes('');
      setShowAddModal(false);

      // Reload
      await loadProducts();
    } catch (err) {
      setFormError(err.message || 'Error adding product');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusToggle = async (productId, currentStatus) => {
    try {
      const nextStatus = currentStatus === 'Active' ? 'Finished' : 'Active';
      await productService.updateProduct(productId, { status: nextStatus });
      
      // Update local state directly
      setProducts(products.map(p => p._id === productId ? { ...p, status: nextStatus } : p));
    } catch (err) {
      console.error('Error toggling product status:', err);
    }
  };

  const handleDeleteProduct = async (productId) => {
    const product = products.find(p => p._id === productId);
    const confirmMessage = product?.status === 'Cancelled'
      ? 'Are you sure you want to permanently delete this cancelled product from your shelf?'
      : 'Are you sure you want to cancel this product order? (This will refund the purchase price to your wallet)';
      
    if (!window.confirm(confirmMessage)) return;
    try {
      const result = await productService.deleteProduct(productId);
      if (result.status === 'Cancelled') {
        // Update local state to reflect cancellation
        setProducts(products.map(p => p._id === productId ? { ...p, status: 'Cancelled' } : p));
        
        // Update local user wallet balance
        if (result.walletBalance !== undefined) {
          setUser(prev => {
            if (!prev) return prev;
            const updated = { ...prev, walletBalance: result.walletBalance };
            localStorage.setItem('glowtrack_user', JSON.stringify(updated));
            return updated;
          });
        }
      } else {
        // Product removed permanently
        setProducts(products.filter(p => p._id !== productId));
      }
    } catch (err) {
      console.error('Error deleting product:', err);
    }
  };

  // Helper: calculate days remaining and visual expiration score (0-100)
  const getExpirationInfo = (product) => {
    if (product.status === 'Finished') return { daysLeft: null, score: 100, color: 'text-gray-400 bg-gray-400/10' };
    if (product.status === 'Cancelled') return { daysLeft: 'Cancelled', score: 0, color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };

    const now = new Date().getTime();
    
    // 1. Expiry Date check (hard date)
    let daysLeftByDate = Infinity;
    if (product.expiryDate) {
      const expiry = new Date(product.expiryDate).getTime();
      daysLeftByDate = Math.round((expiry - now) / (1000 * 3600 * 24));
    }

    // 2. PAO check (Period After Opening in months)
    let daysLeftByPAO = Infinity;
    if (product.openedDate && product.pao) {
      const opened = new Date(product.openedDate).getTime();
      const paoMillis = product.pao * 30 * 24 * 60 * 60 * 1000;
      daysLeftByPAO = Math.round((opened + paoMillis - now) / (1000 * 3600 * 24));
    }

    const daysLeft = Math.min(daysLeftByDate, daysLeftByPAO);

    if (daysLeft === Infinity) return { daysLeft: 'No Expiry', score: 100, color: 'text-emerald-500 bg-emerald-500/10' };
    if (daysLeft <= 0) return { daysLeft: 'Expired', score: 0, color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' };
    
    // Freshness percentage (Assume 365 days max warning span)
    const score = Math.max(0, Math.min(100, Math.round((daysLeft / 365) * 100)));
    
    let color = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    if (daysLeft <= 30) color = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
    else if (daysLeft <= 90) color = 'text-orange-500 bg-orange-500/10 border-orange-500/20';

    return { daysLeft: `${daysLeft} days left`, score, color };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Skincare Shelf</h1>
          <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Manage your skincare products and track expiration dates</p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-xs font-bold shadow-md hover:scale-[1.02] active:scale-95 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add New Product
        </button>
      </div>

      {/* Shop Promo Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-day-primary/10 via-day-secondary/5 to-day-primary/5 dark:from-night-primary/20 dark:via-night-secondary/10 dark:to-night-primary/10 border border-day-primary/15 dark:border-night-primary/20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-day-primary/10 dark:bg-night-primary/20 text-day-primary dark:text-night-primary flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-day-text dark:text-night-text">Explore the GlowStore Catalog!</h4>
            <p className="text-[10px] text-day-text/60 dark:text-night-text/60 font-medium">Purchase expert-recommended formulas with your mock balance and add them directly to your shelf.</p>
          </div>
        </div>
        <Link
          to="/shop"
          className="px-4 py-2 bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-[10px] font-bold rounded-xl shadow transition-all whitespace-nowrap"
        >
          Visit Skincare Shop
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center text-day-text/50 font-medium">Loading your shelf...</div>
      ) : products.length > 0 ? (
        /* Products Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map(prod => {
            const exp = getExpirationInfo(prod);
            return (
              <div 
                key={prod._id}
                className={`rounded-3xl bg-white dark:bg-night-card border shadow-soft p-5 flex flex-col justify-between space-y-4 hover:shadow-soft-lg hover:scale-[1.01] transition-all duration-200 ${
                  prod.status === 'Finished' || prod.status === 'Cancelled' ? 'opacity-50' : 'border-black/5 dark:border-white/5'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex gap-3 items-center">
                    {prod.image ? (
                      <img src={prod.image} alt={prod.name} className="w-12 h-12 rounded-2xl object-cover border border-black/5 dark:border-white/5 shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-day-primary/10 dark:bg-night-primary/20 text-day-primary dark:text-night-primary flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${categoryColors[prod.category] || 'bg-slate-500/10 text-slate-500'}`}>
                        {prod.category}
                      </span>
                      <h3 className="text-sm font-bold text-day-text dark:text-night-text mt-1.5 leading-snug line-clamp-1">{prod.name}</h3>
                      <p className="text-[10px] text-day-text/50 dark:text-night-text/50 font-medium">{prod.brand}</p>
                    </div>
                  </div>
                  {/* Visual freshness score gauge */}
                  {prod.status !== 'Finished' && prod.status !== 'Cancelled' && (
                    <div className="w-9 h-9 shrink-0 relative flex items-center justify-center">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="15" className="stroke-black/5 dark:stroke-white/5" strokeWidth="3" fill="none" />
                        <circle 
                          cx="18" 
                          cy="18" 
                          r="15" 
                          className={exp.score < 30 ? 'stroke-rose-500' : exp.score < 75 ? 'stroke-orange-400' : 'stroke-emerald-400'} 
                          strokeWidth="3" 
                          fill="none" 
                          strokeDasharray="94.2"
                          strokeDashoffset={94.2 - (94.2 * exp.score) / 100}
                        />
                      </svg>
                      <span className="absolute text-[8px] font-bold text-day-text dark:text-night-text">{exp.score}%</span>
                    </div>
                  )}
                </div>

                {/* Expiry / Detail lines */}
                <div className="space-y-1.5 text-xs text-day-text/75 dark:text-night-text/75">
                  {prod.expiryDate && (
                    <div className="flex justify-between">
                      <span className="opacity-60">Expiry Date:</span>
                      <span className="font-semibold">{new Date(prod.expiryDate).toLocaleDateString(undefined, {month: 'short', year: 'numeric'})}</span>
                    </div>
                  )}
                  {prod.openedDate ? (
                    <div className="flex justify-between">
                      <span className="opacity-60">Opened On:</span>
                      <span className="font-semibold">{new Date(prod.openedDate).toLocaleDateString(undefined, {day: 'numeric', month: 'short'})}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-amber-500 font-semibold text-[10px] items-center">
                      <span>Not opened yet</span>
                    </div>
                  )}
                  {prod.pao && (
                    <div className="flex justify-between">
                      <span className="opacity-60">PAO Indicator:</span>
                      <span className="font-semibold">{prod.pao} Months</span>
                    </div>
                  )}
                </div>

                {/* Status Badge & Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-black/5 dark:border-white/5 gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${exp.color}`}>
                    {exp.daysLeft}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {/* Toggle Finish/Active status */}
                    <button
                      onClick={() => handleStatusToggle(prod._id, prod.status)}
                      title={prod.status === 'Active' ? 'Mark as Finished' : 'Mark as Active'}
                      className="p-2 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-day-text/70 dark:text-night-text/70 transition-colors"
                    >
                      {prod.status === 'Active' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Delete Product */}
                    <button
                      onClick={() => handleDeleteProduct(prod._id)}
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="Delete Product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 bg-white dark:bg-night-card rounded-3xl border border-black/5 dark:border-white/5 p-8 max-w-xl mx-auto space-y-4">
          <Sparkles className="w-12 h-12 text-day-primary mx-auto" />
          <h3 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Empty Product Shelf</h3>
          <p className="text-sm text-day-text/60 dark:text-night-text/60">
            Log your serums, cleansers, and moisturizers to start tracking their expiration and compliance details.
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-6 py-2.5 rounded-2xl bg-day-primary text-white text-xs font-bold shadow hover:bg-day-hover"
          >
            Add First Product
          </button>
        </div>
      )}

      {/* Expiry Modal popup overlay */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 dark:border-white/5 space-y-6 animate-fade-in-up">
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
              <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Add Product to Shelf</h2>
              <button 
                onClick={() => setShowAddModal(false)} 
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-5 h-5 text-day-text/50" />
              </button>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddProduct} className="space-y-4">
              {/* Catalog Picker */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Select Product from Catalog</label>
                <select
                  value={selectedCatalogId}
                  onChange={(e) => handleCatalogChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none text-xs font-semibold"
                >
                  <option value="custom">-- Custom Product (Type manually below) --</option>
                  {catalog.map(item => (
                    <option key={item._id} value={item._id}>
                      {item.name} ({item.brand} - {item.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Name */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Vitamin C Serum"
                    className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>

                {/* Brand */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Brand *</label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Minimalist"
                    className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Category */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  >
                    <option value="Cleanser">Cleanser</option>
                    <option value="Toner">Toner</option>
                    <option value="Serum">Serum</option>
                    <option value="Moisturizer">Moisturizer</option>
                    <option value="Sunscreen">Sunscreen</option>
                    <option value="Treatment">Treatment</option>
                    <option value="Mask">Mask</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {/* PAO period */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">PAO Indicator (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={pao}
                    onChange={(e) => setPao(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Purchase Date */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Purchase Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>

                {/* Opened Date */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Opened Date</label>
                  <input
                    type="date"
                    value={openedDate}
                    onChange={(e) => setOpenedDate(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>

                {/* Expiration Date */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">Notes & Directions</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Apply 3-4 drops in morning, store in a dark drawer."
                  rows={2}
                  className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-1 focus:ring-day-primary text-xs font-medium"
                />
              </div>

              {/* Submit */}
              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-black/5 dark:border-white/5 text-xs font-bold hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-xs font-bold shadow-sm"
                >
                  {submitting ? 'Adding...' : 'Add to Shelf'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
