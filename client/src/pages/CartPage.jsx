import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cartService } from '../services/api';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Loader2,
  Truck
} from 'lucide-react';

export default function CartPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState({ items: [], itemCount: 0, pricing: { subtotal: 0, discount: 0, deliveryCharges: 0, taxAmount: 0, totalAmount: 0 } });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');

  const loadCart = async () => {
    try {
      setLoading(true);
      const data = await cartService.getCart();
      setCart(data);
    } catch (err) {
      setError(err.message || 'Failed to load cart');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
  }, []);

  const handleUpdateQty = async (productId, nextQty) => {
    setUpdatingId(productId);
    setError('');
    try {
      const updated = await cartService.updateCartItem(productId, nextQty);
      setCart(updated);
      window.dispatchEvent(new Event('glowtrack_cart_updated'));
    } catch (err) {
      setError(err.message || 'Unable to update quantity');
    } finally {
      setUpdatingId('');
    }
  };

  const handleRemove = async (productId) => {
    setUpdatingId(productId);
    try {
      const updated = await cartService.removeCartItem(productId);
      setCart(updated);
      window.dispatchEvent(new Event('glowtrack_cart_updated'));
    } catch (err) {
      setError(err.message || 'Unable to remove item');
    } finally {
      setUpdatingId('');
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Loading your cart...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
            <ShoppingCart className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            My Shopping Cart ({cart.itemCount})
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
            Review your skincare items before proceeding to Flipkart-style checkout.
          </p>
        </div>
        <Link
          to="/shop"
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-sm font-bold"
        >
          Continue Shopping
        </Link>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="bg-white dark:bg-night-card rounded-3xl p-12 text-center border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <ShoppingBag className="w-14 h-14 mx-auto text-gray-400" />
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">Your GlowTrack cart is empty</h2>
          <p className="text-sm text-gray-600 dark:text-slate-400">
            Explore dermatologist-curated cleansers, serums, and sunscreens in our store.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            Browse Products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-100 dark:border-white/10 flex-shrink-0 flex items-center justify-center">
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <ShoppingBag className="w-7 h-7 text-gray-400" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">{item.brand} · {item.category}</p>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">{item.name}</h3>
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-black text-gray-900 dark:text-white">${item.unitPrice.toFixed(2)}</span>
                      {item.mrp > item.unitPrice && (
                        <span className="text-xs text-gray-400 line-through">${item.mrp.toFixed(2)}</span>
                      )}
                      {item.discountPercent > 0 && (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{item.discountPercent}% off</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-night-bg rounded-xl p-1">
                    <button
                      disabled={updatingId === item.productId || item.quantity <= 1}
                      onClick={() => handleUpdateQty(item.productId, item.quantity - 1)}
                      className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-40 text-gray-900 dark:text-white"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-gray-900 dark:text-white">{item.quantity}</span>
                    <button
                      disabled={updatingId === item.productId || item.quantity >= item.stock}
                      onClick={() => handleUpdateQty(item.productId, item.quantity + 1)}
                      className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-40 text-gray-900 dark:text-white"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-right min-w-[72px]">
                    <p className="text-base font-black text-gray-900 dark:text-white">${item.itemTotal.toFixed(2)}</p>
                  </div>

                  <button
                    disabled={updatingId === item.productId}
                    onClick={() => handleRemove(item.productId)}
                    title="Remove item"
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Price Summary */}
          <div className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-5 sticky top-24">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white uppercase tracking-wide border-b border-slate-100 dark:border-white/10 pb-3">
              Price Details
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-gray-700 dark:text-slate-300">
                <span>Price ({cart.itemCount} item{cart.itemCount > 1 ? 's' : ''})</span>
                <span className="font-bold text-gray-900 dark:text-white">${cart.pricing.subtotal.toFixed(2)}</span>
              </div>
              {cart.pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Product Discount</span>
                  <span className="font-bold">-${cart.pricing.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-700 dark:text-slate-300">
                <span>Estimated Tax (5%)</span>
                <span className="font-bold text-gray-900 dark:text-white">${cart.pricing.taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-blue-600" /> Delivery Charges
                </span>
                {cart.pricing.deliveryCharges === 0 ? (
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">FREE</span>
                ) : (
                  <span className="font-bold text-gray-900 dark:text-white">${cart.pricing.deliveryCharges.toFixed(2)}</span>
                )}
              </div>
            </div>

            <div className="border-t border-dashed border-slate-200 dark:border-white/15 pt-4 flex justify-between items-center">
              <span className="text-base font-extrabold text-gray-900 dark:text-white">Total Amount</span>
              <span className="text-2xl font-black text-gray-900 dark:text-white">${cart.pricing.totalAmount.toFixed(2)}</span>
            </div>

            {cart.pricing.deliveryCharges > 0 && (
              <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                Add ${(50 - cart.pricing.subtotal).toFixed(2)} more for FREE delivery!
              </p>
            )}

            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-md transition-colors"
            >
              Proceed to Buy <ArrowRight className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Safe and secure payments. Authentic dermatologist-verified products.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
