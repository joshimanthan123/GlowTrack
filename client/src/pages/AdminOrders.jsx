import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { orderService, deliveryPartnerService } from '../services/api';
import {
  Truck,
  Package,
  Users,
  RotateCcw,
  DollarSign,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileText,
  Edit3,
  Trash2
} from 'lucide-react';

const ALL_STATUSES = [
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
  'Cancellation Requested',
  'Cancelled',
  'Returned',
  'Refund Initiated',
  'Refunded'
];

export default function AdminOrders() {
  const [activeTab, setActiveTab] = useState('orders'); // orders | partners | returns | refunds
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Orders
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingOrder, setEditingOrder] = useState(null);
  const [orderForm, setOrderForm] = useState({
    status: 'Order Confirmed',
    description: '',
    location: '',
    courierName: '',
    trackingNumber: '',
    trackingUrl: '',
    expectedDeliveryDate: '',
    deliveryPartnerId: '',
    confirmationRef: '',
    proofImage: ''
  });
  const [savingOrder, setSavingOrder] = useState(false);

  // Partners
  const [partners, setPartners] = useState([]);
  const [partnerForm, setPartnerForm] = useState({
    name: '',
    contactNumber: '',
    vehicleNumber: '',
    hubLocation: 'Central Skincare Hub',
    status: 'Available'
  });
  const [savingPartner, setSavingPartner] = useState(false);

  // Returns & Refunds
  const [returns, setReturns] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [confirmRefundModal, setConfirmRefundModal] = useState(null);
  const [refundGatewayId, setRefundGatewayId] = useState('');
  const [refundConfirmCheck, setRefundConfirmCheck] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      const [ordersData, partnersData, returnsData, refundsData] = await Promise.all([
        orderService.getAllOrders({ status: statusFilter, search: searchQuery }),
        deliveryPartnerService.getPartners(),
        orderService.getReturnRequests(),
        orderService.getRefunds()
      ]);
      setOrders(ordersData);
      setPartners(partnersData);
      setReturns(returnsData);
      setRefunds(refundsData);
    } catch (err) {
      showToast(err.message || 'Failed to load admin order data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  const openOrderModal = (order) => {
    setEditingOrder(order);
    setOrderForm({
      status: order.currentStatus,
      description: '',
      location: '',
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      trackingUrl: order.trackingUrl || '',
      expectedDeliveryDate: order.expectedDeliveryDate ? order.expectedDeliveryDate.slice(0, 10) : '',
      deliveryPartnerId: order.deliveryPartnerId?._id || order.deliveryPartnerId || '',
      confirmationRef: order.deliveryConfirmation?.confirmationRef || '',
      proofImage: order.deliveryConfirmation?.proofImage || ''
    });
  };

  const handleSaveOrderUpdate = async (e) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    try {
      await orderService.updateOrderStatus(editingOrder.orderId, orderForm);
      setEditingOrder(null);
      showToast(`Order ${editingOrder.orderId} updated to ${orderForm.status}`);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Update failed', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCreatePartner = async (e) => {
    e.preventDefault();
    setSavingPartner(true);
    try {
      await deliveryPartnerService.createPartner(partnerForm);
      setPartnerForm({
        name: '',
        contactNumber: '',
        vehicleNumber: '',
        hubLocation: 'Central Skincare Hub',
        status: 'Available'
      });
      showToast('Delivery partner added');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to add partner', 'error');
    } finally {
      setSavingPartner(false);
    }
  };

  const handleDeletePartner = async (id) => {
    if (!window.confirm('Remove this delivery partner?')) return;
    try {
      await deliveryPartnerService.deletePartner(id);
      showToast('Delivery partner removed');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete partner', 'error');
    }
  };

  const handleProcessReturn = async (returnId, status) => {
    try {
      await orderService.processReturnRequest(returnId, {
        status,
        adminNotes: `Marked ${status} by Admin`
      });
      showToast(`Return request ${status}`);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to process return', 'error');
    }
  };

  const handleCompleteRefund = async (e) => {
    e.preventDefault();
    if (!confirmRefundModal) return;
    try {
      await orderService.updateRefundStatus(confirmRefundModal._id, {
        status: 'Completed',
        gatewayRefundId: refundGatewayId,
        confirmActualRefund: refundConfirmCheck,
        notes: 'Confirmed by Admin'
      });
      setConfirmRefundModal(null);
      setRefundGatewayId('');
      setRefundConfirmCheck(false);
      showToast('Refund marked as Completed');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to complete refund', 'error');
    }
  };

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
            <Truck className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            Admin Delivery & Order Management
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
            Confirm orders, assign delivery partners, update shipment milestones, and process returns & refunds.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'partners', label: `Partners (${partners.length})`, icon: Users },
            { id: 'returns', label: `Returns (${returns.length})`, icon: RotateCcw },
            { id: 'refunds', label: `Refunds (${refunds.length})`, icon: DollarSign }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors ${
                  activeTab === t.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-gray-800 dark:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Loading delivery operations...</p>
        </div>
      ) : activeTab === 'orders' ? (
        <div className="space-y-4">
          {/* Search & Filter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadAll();
            }}
            className="bg-white dark:bg-night-card rounded-3xl p-4 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Order ID, customer, city, or AWB..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-semibold text-gray-900 dark:text-white"
            >
              <option value="All">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">
              Filter
            </button>
          </form>

          {/* Orders List */}
          {orders.length === 0 ? (
            <div className="bg-white dark:bg-night-card rounded-3xl p-10 text-center border border-slate-200 dark:border-white/10 text-gray-500">
              No orders found.
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order._id}
                  className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg font-black text-blue-600 dark:text-blue-400">{order.orderId}</span>
                      <span className="px-3 py-0.5 rounded-full text-xs font-extrabold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30">
                        {order.currentStatus}
                      </span>
                      <span className="text-xs font-bold text-gray-500">
                        {order.paymentMethod} · {order.paymentStatus} · ${order.pricing.totalAmount.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {order.shippingAddress.fullName} ({order.shippingAddress.mobileNumber}) — {order.shippingAddress.city}, {order.shippingAddress.state}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-slate-400">
                      {order.items.length} item(s): {order.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                    </p>
                    {(order.courierName || order.trackingNumber || order.deliveryPartnerId) && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                        {order.courierName && `Courier: ${order.courierName} `}
                        {order.trackingNumber && `· AWB: ${order.trackingNumber} `}
                        {order.deliveryPartnerId?.name && `· Partner: ${order.deliveryPartnerId.name}`}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openOrderModal(order)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                    >
                      <Edit3 className="w-4 h-4" /> Update Delivery
                    </button>
                    <Link
                      to={`/orders/${order.orderId}/track`}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-xs sm:text-sm font-bold"
                    >
                      Timeline
                    </Link>
                    <Link
                      to={`/orders/${order.orderId}/invoice`}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-xs sm:text-sm font-bold flex items-center gap-1"
                    >
                      <FileText className="w-4 h-4" /> Invoice
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'partners' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Add Partner Form */}
          <form
            onSubmit={handleCreatePartner}
            className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-blue-600" /> Add Delivery Partner
            </h2>
            <input
              placeholder="Partner Full Name *"
              value={partnerForm.name}
              onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
            />
            <input
              placeholder="Contact Number *"
              value={partnerForm.contactNumber}
              onChange={(e) => setPartnerForm({ ...partnerForm, contactNumber: e.target.value })}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
            />
            <input
              placeholder="Vehicle Number (optional)"
              value={partnerForm.vehicleNumber}
              onChange={(e) => setPartnerForm({ ...partnerForm, vehicleNumber: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
            />
            <input
              placeholder="Hub Location"
              value={partnerForm.hubLocation}
              onChange={(e) => setPartnerForm({ ...partnerForm, hubLocation: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={savingPartner}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
            >
              {savingPartner ? 'Adding...' : 'Add Delivery Partner'}
            </button>
          </form>

          {/* Partners List */}
          <div className="lg:col-span-2 space-y-3">
            {partners.map((p) => (
              <div
                key={p._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-gray-900 dark:text-white">{p.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {p.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-slate-400 mt-1">
                    Contact: {p.contactNumber} · Hub: {p.hubLocation} · Active Orders: {p.activeOrdersCount || 0}
                  </p>
                </div>
                <button
                  onClick={() => handleDeletePartner(p._id)}
                  className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === 'returns' ? (
        <div className="space-y-4">
          {returns.length === 0 ? (
            <div className="bg-white dark:bg-night-card rounded-3xl p-10 text-center border border-slate-200 dark:border-white/10 text-gray-500">
              No return or replacement requests.
            </div>
          ) : (
            returns.map((ret) => (
              <div
                key={ret._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-blue-600">{ret.orderId}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800">{ret.type}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-gray-800">{ret.status}</span>
                  </div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white mt-1">Reason: {ret.reason}</p>
                  {ret.comments && <p className="text-xs text-gray-600 dark:text-slate-400">{ret.comments}</p>}
                </div>
                {ret.status === 'Requested' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleProcessReturn(ret._id, 'Approved')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleProcessReturn(ret._id, 'Rejected')}
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {refunds.length === 0 ? (
            <div className="bg-white dark:bg-night-card rounded-3xl p-10 text-center border border-slate-200 dark:border-white/10 text-gray-500">
              No refunds recorded.
            </div>
          ) : (
            refunds.map((ref) => (
              <div
                key={ref._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-blue-600">{ref.orderId}</span>
                    <span className="text-base font-black text-gray-900 dark:text-white">${ref.amount.toFixed(2)}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">{ref.status}</span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-slate-400 mt-1">
                    Payment: {ref.paymentMethod} → Refund via {ref.refundMethod}
                    {ref.gatewayRefundId ? ` · Ref: ${ref.gatewayRefundId}` : ''}
                  </p>
                </div>
                {ref.status !== 'Completed' && (
                  <button
                    onClick={() => setConfirmRefundModal(ref)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Confirm Actual Refund
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Update Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-2xl w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-blue-600">Update Order & Shipment</p>
                <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{editingOrder.orderId}</h3>
              </div>
              <button onClick={() => setEditingOrder(null)} className="p-2 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrderUpdate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Order Status *</label>
                  <select
                    value={orderForm.status}
                    onChange={(e) => setOrderForm({ ...orderForm, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white"
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Assign Delivery Partner</label>
                  <select
                    value={orderForm.deliveryPartnerId}
                    onChange={(e) => setOrderForm({ ...orderForm, deliveryPartnerId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white"
                  >
                    <option value="">-- Unassigned --</option>
                    {partners.map((p) => (
                      <option key={p._id} value={p._id}>{p.name} ({p.hubLocation})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Courier Company</label>
                  <input
                    value={orderForm.courierName}
                    onChange={(e) => setOrderForm({ ...orderForm, courierName: e.target.value })}
                    placeholder="e.g. BlueDart, Delhivery, GlowTrack Express"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Tracking / AWB Number</label>
                  <input
                    value={orderForm.trackingNumber}
                    onChange={(e) => setOrderForm({ ...orderForm, trackingNumber: e.target.value })}
                    placeholder="e.g. AWB987654321"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Courier Tracking URL (Optional)</label>
                  <input
                    value={orderForm.trackingUrl}
                    onChange={(e) => setOrderForm({ ...orderForm, trackingUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={orderForm.expectedDeliveryDate}
                    onChange={(e) => setOrderForm({ ...orderForm, expectedDeliveryDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Current Shipment Location</label>
                <input
                  value={orderForm.location}
                  onChange={(e) => setOrderForm({ ...orderForm, location: e.target.value })}
                  placeholder="e.g. Mumbai Central Hub / Local Delivery Center"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Status Update Description</label>
                <input
                  value={orderForm.description}
                  onChange={(e) => setOrderForm({ ...orderForm, description: e.target.value })}
                  placeholder="e.g. Package scanned and dispatched from Mumbai Hub"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                />
              </div>

              {orderForm.status === 'Delivered' && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-3">
                  <p className="text-xs font-extrabold uppercase text-emerald-800 dark:text-emerald-300">
                    Delivery Confirmation Details
                  </p>
                  <input
                    value={orderForm.confirmationRef}
                    onChange={(e) => setOrderForm({ ...orderForm, confirmationRef: e.target.value })}
                    placeholder="Confirmation Reference / POD Code (optional)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-night-bg border border-emerald-200 text-sm"
                  />
                  <input
                    value={orderForm.proofImage}
                    onChange={(e) => setOrderForm({ ...orderForm, proofImage: e.target.value })}
                    placeholder="Proof-of-Delivery Image URL (optional)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-night-bg border border-emerald-200 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={savingOrder}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {savingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                Save & Notify Patient
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Actual Refund Modal */}
      {confirmRefundModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                Confirm Refund ({confirmRefundModal.orderId})
              </h3>
              <button onClick={() => setConfirmRefundModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCompleteRefund} className="space-y-4">
              <p className="text-sm text-gray-700 dark:text-slate-300">
                Amount: <strong>${confirmRefundModal.amount.toFixed(2)}</strong> via <strong>{confirmRefundModal.refundMethod}</strong>
              </p>
              <input
                value={refundGatewayId}
                onChange={(e) => setRefundGatewayId(e.target.value)}
                placeholder="Gateway / Bank / UPI Refund Reference ID"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
              <label className="flex items-start gap-2.5 text-xs text-gray-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={refundConfirmCheck}
                  onChange={(e) => setRefundConfirmCheck(e.target.checked)}
                  required
                  className="mt-0.5 accent-emerald-600"
                />
                <span>I confirm that the actual refund transfer has been verified and completed.</span>
              </label>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
              >
                Mark Refund Completed
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
