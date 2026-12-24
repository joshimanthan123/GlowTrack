import React, { useState, useEffect } from 'react';
import { productService } from '../services/api';
import { Plus, X, Trash2, FlaskConical, Search, CheckCircle2, Pencil } from 'lucide-react';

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

export default function ProductDatabase() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add / Edit Product Form State
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Cleanser');
  const [price, setPrice] = useState('15.00');
  const [notes, setNotes] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await productService.getCatalog();
      setProducts(data);
    } catch (err) {
      console.error('Error fetching catalog products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setBrand('');
    setCategory('Cleanser');
    setPrice('15.00');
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
    setNotes(prod.notes || '');
    setImageFile(null);
    setImagePreview(prod.image || '');
    setFormError('');
    setSubmitSuccess('');
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!name || !brand || !category) {
      return setFormError('Product name, brand, and category are required');
    }

    setSubmitting(true);
    setFormError('');
    setSubmitSuccess('');

    try {
      const description = notes.trim() || 'Global Catalog Product';
      if (imageFile) {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('brand', brand);
        formData.append('category', category);
        formData.append('pao', 12);
        formData.append('notes', description);
        formData.append('price', parseFloat(price) || 0.00);
        formData.append('image', imageFile);

        if (editingId) {
          await productService.updateProduct(editingId, formData);
        } else {
          await productService.addProduct(formData);
        }
      } else {
        const payload = {
          name,
          brand,
          category,
          pao: 12,
          notes: description,
          price: parseFloat(price) || 0.00,
          status: 'Active'
        };
        if (editingId) {
          await productService.updateProduct(editingId, payload);
        } else {
          await productService.addProduct(payload);
        }
      }

      setSubmitSuccess(editingId ? 'Product updated successfully! ✓' : 'Product added to database successfully! ✓');
      resetForm();

      await loadProducts();
      setTimeout(() => setSubmitSuccess(''), 2000);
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

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to remove this product from the global database?')) return;
    try {
      await productService.deleteProduct(id);
      setProducts(products.filter(p => p._id !== id));
    } catch (err) {
      console.error('Error deleting product from database:', err);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="gt-page-title tracking-tight">Global Catalog</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Configure skincare products available to patients and doctors</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Add Product Form (Left Column) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 h-fit space-y-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/10">
            <div className="flex items-center gap-3">
              <FlaskConical className="w-5 h-5 text-violet-700 dark:text-night-primary" />
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">
                {editingId ? 'Edit Product' : 'Registry Product'}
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

          <form onSubmit={handleAddProduct} className="space-y-4">
            {/* Name */}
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

            {/* Brand */}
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

            {/* Category */}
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

            {/* Price */}
            <div className="space-y-1">
              <label className="gt-label">Catalog Price ($) *</label>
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

            {/* Description */}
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

            {/* Image */}
            <div className="space-y-1">
              <label className="gt-label">Product Image File</label>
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
              {submitting ? (editingId ? 'Updating...' : 'Registering...') : (editingId ? 'Update Product' : 'Add to Catalog')}
            </button>
          </form>
        </div>

        {/* Global Catalog List (Right 2 Columns) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col h-[560px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-black/10 dark:border-white/10 gap-3">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Product Registry Catalog</h2>
            
            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-600 dark:text-slate-300" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search catalog items..."
                className="gt-input pl-10 pr-4 py-2 text-sm"
              />
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto mt-4 pr-1">
            {loading ? (
              <p className="text-center py-20 text-base text-gray-600 dark:text-slate-300 font-medium">Loading catalog list...</p>
            ) : filteredProducts.length > 0 ? (
              <table className="w-full text-left text-sm font-medium text-day-text dark:text-night-text">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                    <th className="py-3">Name</th>
                    <th className="py-3">Brand</th>
                    <th className="py-3">Category</th>
                    <th className="py-3">Price</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {filteredProducts.map(prod => (
                    <tr key={prod._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors font-semibold">
                      <td className="py-3.5 font-bold flex items-center gap-2.5">
                        {prod.image ? (
                          <img src={prod.image} alt={prod.name} className="w-9 h-9 rounded-lg object-cover border border-black/10" />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center font-bold text-xs uppercase">
                            {prod.name.charAt(0)}
                          </div>
                        )}
                        <span className="text-[15px]">{prod.name}</span>
                      </td>
                      <td className="py-3.5 text-gray-600 dark:text-slate-300">{prod.brand}</td>
                      <td className="py-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${categoryColors[prod.category] || 'bg-slate-500/15 text-slate-700'}`}>
                          {prod.category}
                        </span>
                      </td>
                      <td className="py-3.5 font-bold text-violet-700 dark:text-night-primary font-poppins">
                        ${(prod.price !== undefined ? prod.price : 0.00).toFixed(2)}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleStartEdit(prod)}
                            className="p-2 rounded-lg text-violet-700 dark:text-night-primary hover:bg-day-primary/15 transition-colors"
                            title="Edit Product"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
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
                No catalog items found matching search filters.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
