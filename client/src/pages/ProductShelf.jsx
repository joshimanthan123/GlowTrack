import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productService } from '../services/api';
import { Sparkles } from 'lucide-react';

const categoryColors = {
  Cleanser: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  Toner: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  Serum: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  Moisturizer: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  Sunscreen: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  Treatment: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Mask: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  Other: 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
};

export default function ProductShelf() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const shelfData = await productService.getProducts();
      setProducts(shelfData);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // Helper: calculate days remaining and visual expiration score (0-100)
  const getExpirationInfo = (product) => {
    if (product.status === 'Finished') return { daysLeft: null, score: 100, color: 'text-gray-600 dark:text-gray-300 bg-gray-400/15' };
    if (product.status === 'Cancelled') return { daysLeft: 'Cancelled', score: 0, color: 'text-rose-700 dark:text-rose-300 bg-rose-500/15 border-rose-500/30' };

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

    if (daysLeft === Infinity) return { daysLeft: 'No Expiry', score: 100, color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15' };
    if (daysLeft <= 0) return { daysLeft: 'Expired', score: 0, color: 'text-rose-700 dark:text-rose-300 bg-rose-500/15 border-rose-500/30' };
    
    // Freshness percentage (Assume 365 days max warning span)
    const score = Math.max(0, Math.min(100, Math.round((daysLeft / 365) * 100)));
    
    let color = 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/30';
    if (daysLeft <= 30) color = 'text-rose-700 dark:text-rose-300 bg-rose-500/15 border-rose-500/30';
    else if (daysLeft <= 90) color = 'text-orange-700 dark:text-orange-300 bg-orange-500/15 border-orange-500/30';

    return { daysLeft: `${daysLeft} days left`, score, color };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Skincare Shelf</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">View your purchased skincare products and track expiration dates</p>
        </div>
      </div>

      {/* Shop Promo Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-day-primary/15 via-day-secondary/10 to-day-primary/10 dark:from-night-primary/20 dark:via-night-secondary/10 dark:to-night-primary/10 border border-day-primary/25 dark:border-night-primary/20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-day-primary/15 dark:bg-night-primary/20 text-violet-700 dark:text-night-primary flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-bold text-day-text dark:text-night-text">Explore the GlowStore Catalog!</h4>
            <p className="text-sm text-gray-600 dark:text-slate-300 font-medium">Purchase expert-recommended formulas with your mock balance and add them directly to your shelf.</p>
          </div>
        </div>
        <Link
          to="/shop"
          className="px-5 py-2.5 bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-[15px] font-bold rounded-xl shadow transition-all whitespace-nowrap"
        >
          Visit Skincare Shop
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Loading your shelf...</div>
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
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${categoryColors[prod.category] || 'bg-slate-500/15 text-slate-700'}`}>
                        {prod.category}
                      </span>
                      <h3 className="text-base font-bold text-day-text dark:text-night-text mt-1.5 leading-snug line-clamp-1">{prod.name}</h3>
                      <p className="text-sm text-gray-600 dark:text-slate-300 font-medium">{prod.brand}</p>
                    </div>
                  </div>
                  {/* Visual freshness score gauge */}
                  {prod.status !== 'Finished' && prod.status !== 'Cancelled' && (
                    <div className="w-10 h-10 shrink-0 relative flex items-center justify-center">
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
                      <span className="absolute text-[10px] font-bold text-day-text dark:text-night-text">{exp.score}%</span>
                    </div>
                  )}
                </div>

                {/* Expiry / Detail lines */}
                <div className="space-y-1.5 text-sm text-day-text dark:text-night-text">
                  {prod.expiryDate && (
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-300">Expiry Date:</span>
                      <span className="font-semibold">{new Date(prod.expiryDate).toLocaleDateString(undefined, {month: 'short', year: 'numeric'})}</span>
                    </div>
                  )}
                  {prod.openedDate ? (
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-300">Opened On:</span>
                      <span className="font-semibold">{new Date(prod.openedDate).toLocaleDateString(undefined, {day: 'numeric', month: 'short'})}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-amber-700 dark:text-amber-300 font-semibold text-sm items-center">
                      <span>Not opened yet</span>
                    </div>
                  )}
                  {prod.pao && (
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-300">PAO Indicator:</span>
                      <span className="font-semibold">{prod.pao} Months</span>
                    </div>
                  )}
                </div>

                {/* Status Badge */}
                <div className="flex items-center justify-between pt-3 border-t border-black/5 dark:border-white/5 gap-2">
                  <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase border ${exp.color}`}>
                    {exp.daysLeft}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 bg-white dark:bg-night-card rounded-3xl border border-black/5 dark:border-white/5 p-8 max-w-xl mx-auto space-y-4">
          <Sparkles className="w-12 h-12 text-violet-700 dark:text-night-primary mx-auto" />
          <h3 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">Empty Product Shelf</h3>
          <p className="text-base text-gray-600 dark:text-slate-300">
            Purchase serums, cleansers, and moisturizers from the GlowStore to start tracking their expiration and compliance details.
          </p>
          <Link
            to="/shop"
            className="inline-block px-6 py-3 rounded-2xl bg-day-hover text-white text-[15px] font-bold shadow hover:bg-violet-700"
          >
            Visit Skincare Shop
          </Link>
        </div>
      )}
    </div>
  );
}
