import React, { useState, useEffect, useCallback } from 'react';
import { productService } from '../services/api';
import {
  Plus,
  Minus,
  X,
  Trash2,
  FlaskConical,
  Search,
  Pencil,
  AlertTriangle,
  PackageCheck,
  PackageX,
  History,
  Power,
  RefreshCw,
  Boxes,
  Wrench
} from 'lucide-react';

const categoryColors = {
  Cleanser: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  Toner: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  Serum: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
  Moisturizer: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
  Sunscreen: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  Treatment: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  Mask: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
  Other: 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
};

const stockStatusBadge = (status) => {
  switch (status) {
    case 'In Stock':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
    case 'Low Stock':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
    case 'Out of Stock':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30';
    case 'Inventory Setup Required':
      return 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border border-orange-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/30';
  }
};

export default function ProductDatabase() {
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    setupRequiredCount: 0,
    inactiveCount: 0
  });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // all | low_stock | out_of_stock | setup_required | inactive | history

  // Add / Edit Product Form State
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Cleanser');
  const [price, setPrice] = useState('15.00');
  const [stockQuantity, setStockQuantity] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');

  // Stock Editor Modal State
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [modalStockQty, setModalStockQty] = useState('');
  const [modalThreshold, setModalThreshold] = useState('5');
  const [modalReason, setModalReason] = useState('');
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [updatingStockId, setUpdatingStockId] = useState('');

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true);
      const data = await productService.getAdminInventory();
      setProducts(data.products || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      console.error('Error fetching admin inventory:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const data = await productService.getInventoryHistory({ limit: 150 });
      setHistory(data || []);
    } catch (err) {
      console.error('Error fetching inventory history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    }
  }, [activeTab, loadHistory]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBrand('');
    setCategory('Cleanser');
    setPrice('15.00');
    setStockQuantity('');
    setLowStockThreshold('5');
    setIsActive(true);
    setNotes('');
    setImageFile(null);
    setImagePreview('');
  };

  const handleStartEdit = (prod) => {
    setEditingId(prod._id);
    setName(prod.name || '');
    setBrand(prod.brand || '');
    setCategory(prod.category || 'Cleanser');
    setPrice(prod.price !== undefined ? String(prod.price) : '0.00');
    setStockQuantity(
      typeof prod.stockQuantity === 'number' ? String(prod.stockQuantity) : ''
    );
    setLowStockThreshold(
      typeof prod.lowStockThreshold === 'number' ? String(prod.lowStockThreshold) : '5'
    );
    setIsActive(prod.isActive !== false);
    setNotes(prod.description || prod.notes || '');
    setImageFile(null);
    setImagePreview(prod.image || '');
    setFormError('');
    setSubmitSuccess('');
  };

  const handleAddOrUpdateProduct = async (e) => {
    e.preventDefault();
    if (!name.trim() || !brand.trim() || !category) {
      return setFormError('Product name, brand, and category are required');
    }

    if (stockQuantity === '' || stockQuantity === null || stockQuantity === undefined) {
      return setFormError('Initial stock quantity is required (enter 0 only if intentionally out of stock)');
    }

    const parsedStock = Number(stockQuantity);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      return setFormError('Stock quantity must be a non-negative whole number');
    }

    const parsedThreshold = lowStockThreshold === '' ? 5 : Number(lowStockThreshold);
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      return setFormError('Low stock threshold must be a non-negative number');
    }

    setSubmitting(true);
    setFormError('');
    setSubmitSuccess('');

    try {
      const description = notes.trim() || 'Global Catalog Product';
      if (imageFile) {
        const formData = new FormData();
        formData.append('name', name.trim());
        formData.append('brand', brand.trim());
        formData.append('category', category);
        formData.append('pao', 12);
        formData.append('notes', description);
        formData.append('description', description);
        formData.append('price', parseFloat(price) || 0.0);
        formData.append('stockQuantity', parsedStock);
        formData.append('lowStockThreshold', parsedThreshold);
        formData.append('isActive', String(isActive));
        formData.append('image', imageFile);

        if (editingId) {
          await productService.updateProduct(editingId, formData);
        } else {
          await productService.addProduct(formData);
        }
      } else {
        const payload = {
          name: name.trim(),
          brand: brand.trim(),
          category,
          pao: 12,
          notes: description,
          description,
          price: parseFloat(price) || 0.0,
          stockQuantity: parsedStock,
          lowStockThreshold: parsedThreshold,
          isActive,
          status: 'Active'
        };
        if (editingId) {
          await productService.updateProduct(editingId, payload);
        } else {
          await productService.addProduct(payload);
        }
      }

      setSubmitSuccess(
        editingId
          ? 'Product & inventory updated successfully!'
          : 'Product added to catalog with inventory!'
      );
      resetForm();
      await loadInventory();
      if (activeTab === 'history') await loadHistory();
      setTimeout(() => setSubmitSuccess(''), 2500);
    } catch (err) {
      setFormError(err.message || `Error ${editingId ? 'updating' : 'adding'} product to database`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleQuickAdjustStock = async (prod, delta) => {
    if (prod.inventorySetupRequired) {
      openStockModal(prod);
      return;
    }
    setUpdatingStockId(prod._id);
    try {
      await productService.updateStock(prod._id, {
        adjustment: delta,
        reason: delta > 0 ? 'Quick restock (+1)' : 'Quick deduction (-1)'
      });
      await loadInventory();
      if (activeTab === 'history') await loadHistory();
    } catch (err) {
      alert(err.message || 'Failed to adjust stock');
    } finally {
      setUpdatingStockId('');
    }
  };

  const handleToggleActive = async (prod) => {
    setUpdatingStockId(prod._id);
    try {
      await productService.updateStock(prod._id, {
        isActive: !prod.isActive
      });
      await loadInventory();
    } catch (err) {
      alert(err.message || 'Failed to update product availability status');
    } finally {
      setUpdatingStockId('');
    }
  };

  const openStockModal = (prod) => {
    setStockModalProduct(prod);
    setModalStockQty(typeof prod.stockQuantity === 'number' ? String(prod.stockQuantity) : '');
    setModalThreshold(typeof prod.lowStockThreshold === 'number' ? String(prod.lowStockThreshold) : '5');
    setModalReason(prod.inventorySetupRequired ? 'Initial legacy inventory setup' : '');
    setModalError('');
  };

  const handleSaveStockModal = async (e) => {
    e.preventDefault();
    if (modalStockQty === '' || modalStockQty === null) {
      return setModalError('Please enter a valid stock quantity');
    }
    const parsedQty = Number(modalStockQty);
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      return setModalError('Stock quantity must be a non-negative whole number');
    }
    const parsedThresh = modalThreshold === '' ? 5 : Number(modalThreshold);
    if (!Number.isFinite(parsedThresh) || parsedThresh < 0) {
      return setModalError('Low stock threshold must be a non-negative number');
    }

    setModalSaving(true);
    setModalError('');
    try {
      await productService.updateStock(stockModalProduct._id, {
        stockQuantity: parsedQty,
        lowStockThreshold: parsedThresh,
        reason: modalReason.trim() || 'Manual stock update by Admin'
      });
      setStockModalProduct(null);
      await loadInventory();
      if (activeTab === 'history') await loadHistory();
    } catch (err) {
      setModalError(err.message || 'Failed to update stock');
    } finally {
      setModalSaving(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to remove this product from the global database?')) return;
    try {
      await productService.deleteProduct(id);
      await loadInventory();
    } catch (err) {
      console.error('Error deleting product from database:', err);
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q);

    if (!matchesSearch) return false;
    if (activeTab === 'low_stock') return p.stockStatus === 'Low Stock';
    if (activeTab === 'out_of_stock') return p.stockStatus === 'Out of Stock';
    if (activeTab === 'setup_required') return p.inventorySetupRequired;
    if (activeTab === 'inactive') return !p.isActive;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Product Catalog &amp; Inventory</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">
            Manage skincare products, live stock quantities, low-stock alerts, and audit history
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadInventory();
            if (activeTab === 'history') loadHistory();
          }}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-sm font-bold flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh Inventory
        </button>
      </div>

      {/* Inventory Dashboard Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`p-4 rounded-2xl bg-white dark:bg-night-card border text-left transition-all shadow-soft ${
            activeTab === 'all' ? 'border-violet-500 ring-2 ring-violet-500/20' : 'border-black/5 dark:border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Total Products</span>
            <Boxes className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-2xl font-black mt-1 text-day-text dark:text-night-text">{summary.totalProducts}</p>
        </button>

        <div className="p-4 rounded-2xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft">
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">In Stock</span>
            <PackageCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">{summary.inStockCount}</p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('low_stock')}
          className={`p-4 rounded-2xl bg-white dark:bg-night-card border text-left transition-all shadow-soft ${
            activeTab === 'low_stock' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-black/5 dark:border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Low Stock</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black mt-1 text-amber-600 dark:text-amber-400">{summary.lowStockCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('out_of_stock')}
          className={`p-4 rounded-2xl bg-white dark:bg-night-card border text-left transition-all shadow-soft ${
            activeTab === 'out_of_stock' ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-black/5 dark:border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Out of Stock</span>
            <PackageX className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black mt-1 text-rose-600 dark:text-rose-400">{summary.outOfStockCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('setup_required')}
          className={`p-4 rounded-2xl bg-white dark:bg-night-card border text-left transition-all shadow-soft ${
            activeTab === 'setup_required' ? 'border-orange-500 ring-2 ring-orange-500/20' : 'border-black/5 dark:border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Setup Req.</span>
            <Wrench className="w-4 h-4 text-orange-500" />
          </div>
          <p className="text-2xl font-black mt-1 text-orange-600 dark:text-orange-400">{summary.setupRequiredCount}</p>
        </button>
      </div>

      {/* Alert Banner if Low Stock, Out of Stock, or Legacy Setup Required */}
      {(summary.lowStockCount > 0 || summary.outOfStockCount > 0 || summary.setupRequiredCount > 0) && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Inventory Attention:{' '}
              {summary.lowStockCount > 0 && `${summary.lowStockCount} low-stock`}
              {summary.lowStockCount > 0 && summary.outOfStockCount > 0 && ', '}
              {summary.outOfStockCount > 0 && `${summary.outOfStockCount} out-of-stock`}
              {(summary.lowStockCount > 0 || summary.outOfStockCount > 0) && summary.setupRequiredCount > 0 && ', '}
              {summary.setupRequiredCount > 0 && `${summary.setupRequiredCount} needing initial stock setup`}
              .
            </span>
          </div>
          <div className="flex items-center gap-2">
            {summary.lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('low_stock')}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-bold"
              >
                View Low Stock
              </button>
            )}
            {summary.setupRequiredCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('setup_required')}
                className="px-3 py-1.5 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 text-orange-900 dark:text-orange-200 text-xs font-bold"
              >
                Setup Legacy Stock
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Add / Edit Product Form (Left Column) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 h-fit space-y-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/10">
            <div className="flex items-center gap-3">
              <FlaskConical className="w-5 h-5 text-violet-700 dark:text-night-primary" />
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-sm font-semibold text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text"
              >
                Cancel
              </button>
            )}
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold">
              {formError}
            </div>
          )}

          {submitSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-semibold">
              {submitSuccess}
            </div>
          )}

          <form onSubmit={handleAddOrUpdateProduct} className="space-y-4">
            <div className="space-y-1">
              <label className="gt-label">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Facial Foaming Cleanser"
                className="gt-input py-2.5 text-[15px]"
              />
            </div>

            <div className="space-y-1">
              <label className="gt-label">Brand Name *</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="CeraVe"
                className="gt-input py-2.5 text-[15px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="gt-label">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="gt-input py-2.5 text-[15px]"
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

              <div className="space-y-1">
                <label className="gt-label">Price ($) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="15.00"
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="gt-label">Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  placeholder="Enter initial qty"
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>

              <div className="space-y-1">
                <label className="gt-label">Low Stock Threshold</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  placeholder="5"
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/5 dark:bg-white/5">
              <div>
                <p className="text-sm font-bold text-day-text dark:text-night-text">Availability Status</p>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  {isActive ? 'Visible in Patient Store' : 'Hidden (Deactivated)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsActive((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isActive ? 'Active' : 'Inactive'}
              </button>
            </div>

            <div className="space-y-1">
              <label className="gt-label">Description</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Product details, usage, or clinical notes..."
                rows={2}
                className="gt-input py-2.5 text-[15px]"
              />
            </div>

            <div className="space-y-1">
              <label className="gt-label">Product Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full text-sm font-semibold text-day-text dark:text-night-text file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:uppercase file:bg-day-primary/15 file:text-violet-700 dark:file:text-night-primary file:cursor-pointer hover:file:bg-day-primary/25 transition-all"
              />
              {imagePreview && (
                <div className="mt-2 relative w-16 h-16 rounded-xl overflow-hidden border border-black/10 shadow-sm">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview('');
                    }}
                    className="absolute top-0.5 right-0.5 p-0.5 bg-black/70 text-white rounded-full hover:bg-black/90"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary text-white dark:text-slate-900 text-base font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (editingId ? 'Updating...' : 'Adding...') : editingId ? 'Update Product' : 'Add to Catalog'}
            </button>
          </form>
        </div>

        {/* Right 2 Columns: Inventory Table & History */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col min-h-[620px]">
          {/* Filter Tabs + Search */}
          <div className="flex flex-col gap-4 pb-4 border-b border-black/10 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `All (${summary.totalProducts})` },
                  { id: 'low_stock', label: `Low Stock (${summary.lowStockCount})` },
                  { id: 'out_of_stock', label: `Out of Stock (${summary.outOfStockCount})` },
                  { id: 'setup_required', label: `Setup Req. (${summary.setupRequiredCount})` },
                  { id: 'inactive', label: `Inactive (${summary.inactiveCount})` },
                  { id: 'history', label: 'Inventory History', icon: History }
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        activeTab === tab.id
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'bg-black/5 dark:bg-white/5 text-gray-700 dark:text-slate-300 hover:bg-black/10 dark:hover:bg-white/10'
                      }`}
                    >
                      {Icon && <Icon className="w-3.5 h-3.5" />}
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeTab !== 'history' && (
                <div className="relative w-full sm:w-60">
                  <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-gray-500 dark:text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="gt-input pl-10 pr-4 py-1.5 text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Content Area */}
          {activeTab === 'history' ? (
            <div className="flex-1 overflow-y-auto mt-4 pr-1">
              {historyLoading ? (
                <p className="text-center py-20 text-sm text-gray-500 dark:text-slate-400">Loading inventory history...</p>
              ) : history.length === 0 ? (
                <p className="text-center py-20 text-sm text-gray-500 dark:text-slate-400">No inventory updates recorded yet.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                      <th className="py-2.5">Date &amp; Time</th>
                      <th className="py-2.5">Product</th>
                      <th className="py-2.5">Qty Change</th>
                      <th className="py-2.5">Reason</th>
                      <th className="py-2.5">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10 dark:divide-white/10">
                    {history.map((entry) => (
                      <tr key={entry._id} className="hover:bg-black/5 dark:hover:bg-white/5">
                        <td className="py-3 text-xs text-gray-600 dark:text-slate-300 whitespace-nowrap">
                          {new Date(entry.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 font-bold text-day-text dark:text-night-text">
                          {entry.productId?.name || entry.productName || 'Product'}
                        </td>
                        <td className="py-3 whitespace-nowrap">
                          <span className="text-xs text-gray-500 dark:text-slate-400 mr-1.5">
                            {entry.previousQuantity === null ? 'Unset' : entry.previousQuantity} → {entry.updatedQuantity}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              entry.quantityDifference > 0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : entry.quantityDifference < 0
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-slate-500/15 text-slate-600'
                            }`}
                          >
                            {entry.quantityDifference > 0 ? `+${entry.quantityDifference}` : entry.quantityDifference}
                          </span>
                        </td>
                        <td className="py-3 text-xs text-gray-700 dark:text-slate-300">{entry.reason}</td>
                        <td className="py-3 text-xs text-gray-600 dark:text-slate-400">
                          {entry.updatedBy?.name || entry.updatedByRole || 'System'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-x-auto overflow-y-auto mt-4 pr-1">
              {loading ? (
                <p className="text-center py-20 text-base text-gray-600 dark:text-slate-300 font-medium">
                  Loading inventory...
                </p>
              ) : filteredProducts.length > 0 ? (
                <table className="w-full text-left text-sm font-medium text-day-text dark:text-night-text">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                      <th className="py-3">Product</th>
                      <th className="py-3">Price</th>
                      <th className="py-3">Stock</th>
                      <th className="py-3">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10 dark:divide-white/10">
                    {filteredProducts.map((prod) => (
                      <tr key={prod._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            {prod.image ? (
                              <img src={prod.image} alt={prod.name} className="w-9 h-9 rounded-lg object-cover border border-black/10 shrink-0" />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                                {prod.name.charAt(0)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-[14px] truncate">{prod.name}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-xs text-gray-500 dark:text-slate-400">{prod.brand}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${categoryColors[prod.category] || 'bg-slate-500/15 text-slate-700'}`}>
                                  {prod.category}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 font-bold text-violet-700 dark:text-night-primary font-poppins whitespace-nowrap">
                          ${(prod.price !== undefined ? prod.price : 0).toFixed(2)}
                        </td>

                        <td className="py-3.5 whitespace-nowrap">
                          {prod.inventorySetupRequired ? (
                            <button
                              type="button"
                              onClick={() => openStockModal(prod)}
                              className="px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs font-bold hover:bg-orange-500/25"
                            >
                              Set Initial Stock
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={updatingStockId === prod._id || prod.stockQuantity <= 0}
                                onClick={() => handleQuickAdjustStock(prod, -1)}
                                className="p-1 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 disabled:opacity-30"
                                title="Decrease stock by 1"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openStockModal(prod)}
                                className="min-w-[36px] px-2 py-1 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-violet-500/15 font-bold text-center"
                                title="Click to edit stock quantity & threshold"
                              >
                                {prod.stockQuantity}
                              </button>
                              <button
                                type="button"
                                disabled={updatingStockId === prod._id}
                                onClick={() => handleQuickAdjustStock(prod, 1)}
                                className="p-1 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 disabled:opacity-30"
                                title="Increase stock by 1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${stockStatusBadge(prod.stockStatus)}`}>
                              {prod.stockStatus}
                            </span>
                            {!prod.isActive && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-600 dark:text-slate-300">
                                Inactive
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={updatingStockId === prod._id}
                              onClick={() => handleToggleActive(prod)}
                              className={`p-2 rounded-lg transition-colors ${
                                prod.isActive
                                  ? 'text-emerald-600 hover:bg-emerald-500/15'
                                  : 'text-slate-400 hover:bg-slate-500/15'
                              }`}
                              title={prod.isActive ? 'Deactivate product' : 'Activate product'}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(prod)}
                              className="p-2 rounded-lg text-violet-700 dark:text-night-primary hover:bg-day-primary/15 transition-colors"
                              title="Edit Product"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod._id)}
                              className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
                              title="Delete from Catalog"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="text-center py-20 text-base text-gray-600 dark:text-slate-300">
                  No products found matching the selected filter.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stock Quantity Editor Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-day-text dark:text-night-text">Update Stock Quantity</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">{stockModalProduct.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveStockModal} className="space-y-4">
              <div className="space-y-1">
                <label className="gt-label">Available Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={modalStockQty}
                  onChange={(e) => setModalStockQty(e.target.value)}
                  className="gt-input py-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="gt-label">Low Stock Threshold</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={modalThreshold}
                  onChange={(e) => setModalThreshold(e.target.value)}
                  className="gt-input py-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="gt-label">Update Reason</label>
                <input
                  type="text"
                  value={modalReason}
                  onChange={(e) => setModalReason(e.target.value)}
                  placeholder="e.g., Supplier restock, Damaged units removed"
                  className="gt-input py-2.5"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="flex-1 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 font-bold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm disabled:opacity-50"
                >
                  {modalSaving ? 'Saving...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
