import React, { useState, useEffect } from 'react';
import { productService } from '../services/api';
import { Plus, X, Trash2, FlaskConical, Search, CheckCircle2 } from 'lucide-react';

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

  // Add Product Form State
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Cleanser');
  const [price, setPrice] = useState('15.00');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await productService.getProducts();
      // Filter only global products (recommendedFor is undefined/null && userId matches admin user but for catalog we show all items added by admin)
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

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!name || !brand || !category) {
      return setFormError('Product name, brand, and category are required');
    }

    setSubmitting(true);
    setFormError('');
    setSubmitSuccess('');

    try {
      if (imageFile) {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('brand', brand);
        formData.append('category', category);
        formData.append('pao', 12);
        formData.append('notes', 'Global Catalog Product');
        formData.append('price', parseFloat(price) || 0.00);
        formData.append('image', imageFile);

        await productService.addProduct(formData);
      } else {
        await productService.addProduct({
          name,
          brand,
          category,
          pao: 12,
          notes: 'Global Catalog Product',
          price: parseFloat(price) || 0.00,
          status: 'Active'
        });
      }

      setSubmitSuccess('Product added to database successfully! ✓');
      setName('');
      setBrand('');
      setCategory('Cleanser');
      setPrice('15.00');
      setImageFile(null);
      setImagePreview('');

      await loadProducts();
      setTimeout(() => setSubmitSuccess(''), 2000);
    } catch (err) {
      setFormError(err.message || 'Error adding product to database');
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
        <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Global Catalog</h1>
        <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Configure skincare products available to patients and doctors</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Add Product Form (Left Column) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 h-fit space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-black/5">
            <FlaskConical className="w-5 h-5 text-day-primary" />
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Registry Product</h2>
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold">
              {formError}
            </div>
          )}

          {submitSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-semibold">
              {submitSuccess}
            </div>
          )}

          <form onSubmit={handleAddProduct} className="space-y-4">
            {/* Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Facial Foaming Cleanser"
                className="w-full px-3.5 py-2.5 rounded-xl bg-day-bg border border-black/5 focus:outline-none text-xs font-semibold"
              />
            </div>

            {/* Brand */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Brand Name *</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="CeraVe"
                className="w-full px-3.5 py-2.5 rounded-xl bg-day-bg border border-black/5 focus:outline-none text-xs font-semibold"
              />
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-day-bg border border-black/5 focus:outline-none text-xs font-semibold"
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
              <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Catalog Price ($) *</label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="15.00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-day-bg border border-black/5 focus:outline-none text-xs font-semibold"
              />
            </div>

            {/* Image */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Product Image File</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full text-xs font-semibold file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[10px] file:font-bold file:uppercase file:bg-day-primary/10 file:text-day-primary file:cursor-pointer hover:file:bg-day-primary/15 transition-all"
              />
              {imagePreview && (
                <div className="mt-2 relative w-16 h-16 rounded-xl overflow-hidden border border-black/5 shadow-sm">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview('');
                    }}
                    className="absolute top-0.5 right-0.5 p-0.5 bg-black/60 text-white rounded-full hover:bg-black/80"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-day-primary hover:bg-day-hover dark:bg-night-primary text-white text-xs font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Registering...' : 'Add to Catalog'}
            </button>
          </form>
        </div>

        {/* Global Catalog List (Right 2 Columns) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col h-[520px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-black/5 gap-3">
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Product Registry Catalog</h2>
            
            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-day-text/30" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search catalog items..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-day-bg border border-black/5 focus:outline-none text-xs font-semibold"
              />
            </div>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto mt-4 pr-1">
            {loading ? (
              <p className="text-center py-20 text-xs text-day-text/50 font-medium">Loading catalog list...</p>
            ) : filteredProducts.length > 0 ? (
              <table className="w-full text-left text-xs font-medium text-day-text dark:text-night-text">
                <thead>
                  <tr className="border-b border-black/5 text-[10px] font-bold uppercase tracking-wider text-day-text/50">
                    <th className="py-2.5">Name</th>
                    <th className="py-2.5">Brand</th>
                    <th className="py-2.5">Category</th>
                    <th className="py-2.5">Price</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {filteredProducts.map(prod => (
                    <tr key={prod._id} className="hover:bg-black/5 transition-colors font-semibold">
                      <td className="py-3 font-bold flex items-center gap-2.5">
                        {prod.image ? (
                          <img src={prod.image} alt={prod.name} className="w-8 h-8 rounded-lg object-cover border border-black/5" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-day-primary/10 text-day-primary flex items-center justify-center font-bold text-[10px] uppercase">
                            {prod.name.charAt(0)}
                          </div>
                        )}
                        <span>{prod.name}</span>
                      </td>
                      <td className="py-3 text-day-text/60">{prod.brand}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${categoryColors[prod.category] || 'bg-slate-500/10'}`}>
                          {prod.category}
                        </span>
                      </td>
                      <td className="py-3 font-bold text-day-primary dark:text-night-primary font-poppins">
                        ${(prod.price !== undefined ? prod.price : 0.00).toFixed(2)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleDeleteProduct(prod._id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                          title="Delete from Catalog"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-20 text-xs text-day-text/50">
                No catalog items found matching search filters.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
