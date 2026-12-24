import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { orderService } from '../services/api';
import {
  Package,
  Search,
  Truck,
  FileText,
  RotateCcw,
  XCircle,
  RefreshCw,
  Eye,
  ShoppingBag,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

const statusBadgeClass = (status) => {
  if (status === 'Delivered' || status === 'Refunded') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
  }
  if (status === 'Cancelled' || status === 'Delivery Attempted') {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
  }
  if (status === 'Returned' || status === 'Refund Initiated') {
    return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30';
};

const NON_CANCELLABLE = [
  'Shipped',
  'In Transit',
  'Reached Nearest Delivery Hub',
  'Out for Delivery',
  'Delivered',
  'Cancellation Requested',
  'Cancelled',
  'Returned',
  'Refund Initiated',
  'Refunded'
];

export default function MyOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Modals
  const [detailData, setDetailData] = useState(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [returnOrderTarget, setReturnOrderTarget] = useState(null);
  const [returnType, setReturnType] = useState('Return');
  const [returnReason, setReturnReason] = useState('');
  const [returnComments, setReturnComments] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadOrders = async () => {
    try {
      setLoading(true);
      const data = await orderService.getMyOrders({
        tab: activeTab,
        status: statusFilter,
        search: searchQuery
      });
      setOrders(data);
    } catch (err) {
      console.error('Load orders error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [activeTab, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadOrders();
  };

  const handleViewDetails = async (orderId) => {
    try {
      const data = await orderService.getOrderDetails(orderId);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Could not load order details', 'error');
    }
  };

  const handleCancelOrder = async (e) => {
    e.preventDefault();
    if (!cancelOrderTarget || !cancelReason.trim()) return;
    setSubmittingAction(true);
    try {
      await orderService.cancelOrder(cancelOrderTarget.orderId, cancelReason.trim());
      setCancelOrderTarget(null);
      setCancelReason('');
      showToast('Order cancelled successfully');
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
      loadOrders();
    } catch (err) {
      showToast(err.message || 'Cancellation failed', 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRequestReturn = async (e) => {
    e.preventDefault();
    if (!returnOrderTarget || !returnReason.trim()) return;
    setSubmittingAction(true);
    try {
      await orderService.requestReturn(returnOrderTarget.orderId, {
        type: returnType,
        reason: returnReason.trim(),
        comments: returnComments.trim()
      });
      setReturnOrderTarget(null);
      setReturnReason('');
      setReturnComments('');
      showToast(`${returnType} request submitted`);
      loadOrders();
    } catch (err) {
      showToast(err.message || 'Return request failed', 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReorder = async (orderId) => {
    try {
      await orderService.reorder(orderId);
      window.dispatchEvent(new Event('glowtrack_cart_updated'));
      navigate('/cart');
    } catch (err) {
      showToast(err.message || 'Reorder failed', 'error');
    }
  };

  const tabs = [
    { id: 'all', label: 'All Orders' },
    { id: 'active', label: 'Active Orders' },
    { id: 'delivered', label: 'Delivered Orders' },
    { id: 'cancelled', label: 'Cancelled Orders' },
    { id: 'returned', label: 'Returned Orders' }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-xl border flex items-center gap-2 text-sm font-bold ${
            toast.type === 'error' ? 'bg-rose-600 text-white border-rose-500' : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
            <Package className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            My Orders
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
            Track deliveries, download invoices, manage cancellations, or reorder your skincare essentials.
          </p>
        </div>
        <Link
          to="/shop"
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-2"
        >
          <ShoppingBag className="w-4 h-4" /> Shop More
        </Link>
      </div>

      {/* Tabs + Search & Filter */}
      <div className="bg-white dark:bg-night-card rounded-3xl p-4 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-gray-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID (e.g. GT10245) or product name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-semibold text-gray-900 dark:text-white"
          >
            <option value="All">All Statuses</option>
            {[
              'Order Placed',
              'Order Confirmed',
              'Seller Processing',
              'Packed',
              'Shipped',
              'In Transit',
              'Reached Nearest Delivery Hub',
              'Out for Delivery',
              'Delivered',
              'Delivery Attempted',
              'Cancelled',
              'Returned',
              'Refund Initiated',
              'Refunded'
            ].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
          >
            Search
          </button>
        </form>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white dark:bg-night-card rounded-3xl p-12 text-center border border-slate-200 dark:border-white/10 space-y-3">
          <Package className="w-12 h-12 mx-auto text-gray-400" />
          <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">No orders found</h3>
          <p className="text-sm text-gray-600 dark:text-slate-400">
            You have no orders matching the selected filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const canCancel = !NON_CANCELLABLE.includes(order.currentStatus);
            const canReturn = order.currentStatus === 'Delivered';

            return (
              <div
                key={order._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-base font-black text-blue-600 dark:text-blue-400">{order.orderId}</span>
                    <span className="text-xs text-gray-500 dark:text-slate-400">
                      Placed on {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${statusBadgeClass(order.currentStatus)}`}>
                      {order.currentStatus}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-gray-900 dark:text-white">
                      ${order.pricing?.totalAmount?.toFixed(2)}
                    </span>
                    <span className="ml-2 text-xs font-bold text-gray-500 dark:text-slate-400">
                      ({order.paymentMethod} · {order.paymentStatus})
                    </span>
                  </div>
                </div>

                {/* Items Preview */}
                <div className="space-y-2.5">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-100 dark:border-white/10 flex items-center justify-center flex-shrink-0">
                          {item.image ? (
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <ShoppingBag className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">{item.name}</p>
                          <p className="text-xs text-gray-600 dark:text-slate-400">
                            {item.brand} · Qty: {item.quantity} · ${item.unitPrice.toFixed(2)} each
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-gray-900 dark:text-white text-sm">${item.itemTotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-white/10">
                  <Link
                    to={`/orders/${order.orderId}/track`}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                  >
                    <Truck className="w-4 h-4" /> Track Order
                  </Link>
                  <button
                    onClick={() => handleViewDetails(order.orderId)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" /> Details
                  </button>
                  <Link
                    to={`/orders/${order.orderId}/invoice`}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" /> Invoice
                  </Link>
                  <button
                    onClick={() => handleReorder(order.orderId)}
                    className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4" /> Reorder
                  </button>
                  {canCancel && (
                    <button
                      onClick={() => setCancelOrderTarget(order)}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" /> Cancel Order
                    </button>
                  )}
                  {canReturn && (
                    <button
                      onClick={() => setReturnOrderTarget(order)}
                      className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-bold flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" /> Return / Replace
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-blue-600">Order Details</p>
                <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{detailData.order.orderId}</h3>
              </div>
              <button onClick={() => setDetailData(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-5 h-5 text-gray-600 dark:text-slate-300" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 dark:bg-night-bg p-4 rounded-2xl">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Delivery Address</p>
                <p className="font-bold text-gray-900 dark:text-white mt-1">{detailData.order.shippingAddress.fullName}</p>
                <p className="text-gray-700 dark:text-slate-300">
                  {detailData.order.shippingAddress.houseFlat}, {detailData.order.shippingAddress.streetArea},{' '}
                  {detailData.order.shippingAddress.city}, {detailData.order.shippingAddress.state} - {detailData.order.shippingAddress.pinCode}
                </p>
                <p className="text-xs text-gray-500 mt-1">Phone: {detailData.order.shippingAddress.mobileNumber}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Payment & Pricing</p>
                <p className="text-gray-700 dark:text-slate-300 mt-1">Subtotal: ${detailData.order.pricing.subtotal.toFixed(2)}</p>
                <p className="text-gray-700 dark:text-slate-300">Tax: ${detailData.order.pricing.taxAmount.toFixed(2)}</p>
                <p className="text-gray-700 dark:text-slate-300">Delivery: ${detailData.order.pricing.deliveryCharges.toFixed(2)}</p>
                <p className="font-black text-gray-900 dark:text-white mt-1">Total: ${detailData.order.pricing.totalAmount.toFixed(2)}</p>
              </div>
            </div>

            {detailData.returnRequests?.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-sm">
                <p className="font-extrabold text-amber-800 dark:text-amber-300">
                  Return Request: {detailData.returnRequests[0].type} ({detailData.returnRequests[0].status})
                </p>
                <p className="text-amber-700 dark:text-amber-200 text-xs mt-1">Reason: {detailData.returnRequests[0].reason}</p>
              </div>
            )}

            {detailData.refunds?.length > 0 && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-sm">
                <p className="font-extrabold text-emerald-800 dark:text-emerald-300">
                  Refund Status: {detailData.refunds[0].status} (${detailData.refunds[0].amount.toFixed(2)})
                </p>
                <p className="text-emerald-700 dark:text-emerald-200 text-xs mt-1">
                  Method: {detailData.refunds[0].refundMethod}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {cancelOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Cancel Order {cancelOrderTarget.orderId}</h3>
              <button onClick={() => setCancelOrderTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCancelOrder} className="space-y-4">
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Please tell us why you want to cancel this order..."
                required
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submittingAction}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                {submittingAction ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Return / Replacement Modal */}
      {returnOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Return / Replacement ({returnOrderTarget.orderId})</h3>
              <button onClick={() => setReturnOrderTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRequestReturn} className="space-y-4">
              <div className="flex gap-2">
                {['Return', 'Replacement'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReturnType(t)}
                    className={`flex-1 py-2 rounded-xl text-sm font-bold ${
                      returnType === t ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-white/10 text-gray-800 dark:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Reason (e.g. Damaged packaging, wrong item) *"
                required
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
              <textarea
                rows={2}
                value={returnComments}
                onChange={(e) => setReturnComments(e.target.value)}
                placeholder="Additional comments (optional)"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submittingAction}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm"
              >
                {submittingAction ? 'Submitting...' : `Submit ${returnType} Request`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
