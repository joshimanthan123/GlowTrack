import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService } from '../services/api';
import {
  Truck,
  Check,
  MapPin,
  Package,
  ExternalLink,
  ArrowLeft,
  FileText,
  Clock,
  Loader2,
  ShoppingBag,
  UserCheck
} from 'lucide-react';

export default function TrackOrder() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadTracking = async () => {
      try {
        setLoading(true);
        const res = await orderService.trackOrder(id);
        setData(res);
      } catch (err) {
        setError(err.message || 'Unable to load tracking information');
      } finally {
        setLoading(false);
      }
    };
    loadTracking();
  }, [id]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Loading live order timeline...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-rose-600 font-bold">{error || 'Order not found'}</p>
        <Link to="/orders" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const { order, timeline, history, latestUpdate } = data;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/orders" className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to My Orders
        </Link>
        <Link
          to={`/orders/${order.orderId}/invoice`}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-sm font-bold flex items-center gap-1.5"
        >
          <FileText className="w-4 h-4" /> Download Invoice
        </Link>
      </div>

      {/* Prominent Latest Update Banner */}
      <div className="rounded-3xl p-6 bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-blue-100">
            <Truck className="w-4 h-4" /> Latest Delivery Update
          </div>
          <h1 className="text-2xl font-black">{order.currentStatus}</h1>
          {latestUpdate && (
            <p className="text-sm text-blue-50">
              {latestUpdate.description}
              {latestUpdate.location ? ` · ${latestUpdate.location}` : ''}
            </p>
          )}
        </div>
        <div className="bg-white/15 backdrop-blur rounded-2xl px-4 py-3 text-sm">
          <p className="text-xs text-blue-100 font-bold uppercase">Order ID</p>
          <p className="text-lg font-black">{order.orderId}</p>
          {order.expectedDeliveryDate && order.currentStatus !== 'Delivered' && order.currentStatus !== 'Cancelled' && (
            <p className="text-xs text-emerald-100 mt-1">
              Expected by {new Date(order.expectedDeliveryDate).toLocaleDateString()}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Vertical Flipkart-Style Timeline */}
        <div className="lg:col-span-2 bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-6">
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" /> Delivery Timeline
          </h2>

          <div className="relative pl-4 space-y-6">
            {timeline.map((step, index) => {
              const isCompleted = step.state === 'completed';
              const isCurrent = step.state === 'current';
              const isLast = index === timeline.length - 1;

              return (
                <div key={step.status} className="relative flex items-start gap-4">
                  {/* Connecting Line */}
                  {!isLast && (
                    <span
                      className={`absolute left-[11px] top-7 bottom-[-24px] w-0.5 ${
                        isCompleted ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-white/10'
                      }`}
                    />
                  )}

                  {/* Milestone Icon */}
                  <div
                    className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100 dark:ring-blue-500/30'
                        : 'bg-white dark:bg-night-bg border-2 border-slate-300 dark:border-white/20 text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : isCurrent ? '●' : '○'}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`text-sm sm:text-base font-extrabold ${
                          isCompleted || isCurrent ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-slate-500'
                        }`}
                      >
                        {step.status}
                      </p>
                      {step.timestamp && (
                        <span className="text-xs font-semibold text-gray-500 dark:text-slate-400">
                          {new Date(step.timestamp).toLocaleString()}
                        </span>
                      )}
                    </div>
                    {step.description && (
                      <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-300 mt-0.5">{step.description}</p>
                    )}
                    {step.location && (
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {step.location}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete Activity History Log */}
          {history.length > 0 && (
            <div className="pt-5 border-t border-slate-100 dark:border-white/10 space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-700 dark:text-slate-300">
                Complete Shipment Activity Log
              </h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {[...history].reverse().map((entry) => (
                  <div key={entry._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg text-xs space-y-0.5">
                    <div className="flex justify-between font-bold text-gray-900 dark:text-white">
                      <span>{entry.status}</span>
                      <span className="text-gray-500">{new Date(entry.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-gray-700 dark:text-slate-300">{entry.description}</p>
                    {entry.location && <p className="text-blue-600 dark:text-blue-400">Location: {entry.location}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Order, Courier & Address Info */}
        <div className="space-y-5">
          {/* Courier & Delivery Partner */}
          <div className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-900 dark:text-white">
              Shipment & Courier Details
            </h3>
            <div className="text-sm space-y-1.5 text-gray-700 dark:text-slate-300">
              <p><strong>Courier:</strong> {order.courierName || 'GlowTrack Express (Manual Verified)'}</p>
              <p><strong>AWB / Tracking #:</strong> {order.trackingNumber || 'Pending dispatch'}</p>
              {order.deliveryPartner && (
                <p className="flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span><strong>Partner:</strong> {order.deliveryPartner.name} ({order.deliveryPartner.hubLocation})</span>
                </p>
              )}
              {order.trackingUrl && (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold hover:underline pt-1"
                >
                  Open Carrier Tracking <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Delivery Address */}
          <div className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-900 dark:text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-600" /> Delivery Address
            </h3>
            <p className="font-bold text-gray-900 dark:text-white text-sm">{order.shippingAddress.fullName}</p>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-300">
              {order.shippingAddress.houseFlat}, {order.shippingAddress.streetArea}
              {order.shippingAddress.landmark ? `, Near ${order.shippingAddress.landmark}` : ''},{' '}
              {order.shippingAddress.city}, {order.shippingAddress.state} - {order.shippingAddress.pinCode}
            </p>
            <p className="text-xs text-gray-500">Mobile: {order.shippingAddress.mobileNumber}</p>
          </div>

          {/* Products Summary */}
          <div className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-900 dark:text-white flex items-center gap-1.5">
              <Package className="w-4 h-4 text-emerald-600" /> Items ({order.items.length})
            </h3>
            <div className="space-y-3">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-100 dark:border-white/10 flex items-center justify-center flex-shrink-0">
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <ShoppingBag className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity} · ${item.itemTotal.toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex justify-between text-sm font-extrabold text-gray-900 dark:text-white">
              <span>Payment ({order.paymentMethod} · {order.paymentStatus})</span>
              <span>${order.pricing.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
