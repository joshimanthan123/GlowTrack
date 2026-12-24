import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { cartService, addressService, orderService } from '../services/api';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  ShoppingBag,
  CreditCard,
  Banknote,
  Wallet,
  ShieldCheck,
  Loader2,
  ArrowRight,
  PackageCheck,
  Truck
} from 'lucide-react';

const emptyAddressForm = {
  fullName: '',
  mobileNumber: '',
  houseFlat: '',
  streetArea: '',
  landmark: '',
  city: '',
  state: '',
  pinCode: '',
  deliveryInstructions: '',
  addressType: 'Home',
  isDefault: false
};

export default function CheckoutPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Address, 2: Summary, 3: Payment, 4: Confirmation
  const [cart, setCart] = useState({ items: [], itemCount: 0, pricing: { subtotal: 0, discount: 0, deliveryCharges: 0, taxAmount: 0, totalAmount: 0 } });
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Address Form
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState('');
  const [addressForm, setAddressForm] = useState(emptyAddressForm);
  const [savingAddress, setSavingAddress] = useState(false);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [idempotencyKey] = useState(() => `gt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  // Sandbox Online Payment Modal
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [authorizingPayment, setAuthorizingPayment] = useState(false);

  // Confirmation
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    const loadCheckout = async () => {
      try {
        setLoading(true);
        const [cartData, addrList] = await Promise.all([
          cartService.getCart(),
          addressService.getAddresses()
        ]);
        setCart(cartData);
        setAddresses(addrList);
        const def = addrList.find((a) => a.isDefault) || addrList[0];
        if (def) setSelectedAddressId(def._id);
        else setShowAddressForm(true);
      } catch (err) {
        setError(err.message || 'Failed to load checkout');
      } finally {
        setLoading(false);
      }
    };
    loadCheckout();
  }, []);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setSavingAddress(true);
    setError('');
    try {
      if (editingAddressId) {
        const updated = await addressService.updateAddress(editingAddressId, addressForm);
        setAddresses((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
        setSelectedAddressId(updated._id);
      } else {
        const created = await addressService.addAddress(addressForm);
        setAddresses((prev) => [created, ...prev]);
        setSelectedAddressId(created._id);
      }
      setShowAddressForm(false);
      setEditingAddressId('');
      setAddressForm(emptyAddressForm);
    } catch (err) {
      setError(err.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await addressService.deleteAddress(id);
      const remaining = addresses.filter((a) => a._id !== id);
      setAddresses(remaining);
      if (selectedAddressId === id) {
        setSelectedAddressId(remaining[0]?._id || '');
      }
    } catch (err) {
      setError(err.message || 'Failed to delete address');
    }
  };

  const handleStartEditAddress = (addr) => {
    setEditingAddressId(addr._id);
    setAddressForm({
      fullName: addr.fullName || '',
      mobileNumber: addr.mobileNumber || '',
      houseFlat: addr.houseFlat || '',
      streetArea: addr.streetArea || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pinCode: addr.pinCode || '',
      deliveryInstructions: addr.deliveryInstructions || '',
      addressType: addr.addressType || 'Home',
      isDefault: Boolean(addr.isDefault)
    });
    setShowAddressForm(true);
  };

  const finalizeOrder = async (paymentDetails = null) => {
    setPlacingOrder(true);
    setError('');
    try {
      const result = await orderService.placeOrder({
        addressId: selectedAddressId,
        paymentMethod,
        paymentDetails,
        idempotencyKey
      });

      if (result.walletBalance !== undefined) {
        setUser((prev) => ({ ...prev, walletBalance: result.walletBalance }));
      }
      window.dispatchEvent(new Event('glowtrack_cart_updated'));
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
      setConfirmedOrder(result.order);
      setStep(4);
    } catch (err) {
      setError(err.message || 'Order placement failed');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handlePlaceOrderClick = async () => {
    if (!selectedAddressId) {
      setStep(1);
      return setError('Please select a delivery address');
    }

    if (paymentMethod === 'COD' || paymentMethod === 'WALLET') {
      return finalizeOrder();
    }

    // Online Payment Flow
    setPlacingOrder(true);
    setError('');
    try {
      const gatewayOrder = await orderService.createPaymentOrder();
      if (gatewayOrder.gateway === 'razorpay' && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: gatewayOrder.keyId,
          amount: Math.round(gatewayOrder.amount * 100),
          currency: gatewayOrder.currency || 'INR',
          name: 'GlowTrack Clinical Skincare',
          description: 'Skincare Order Payment',
          order_id: gatewayOrder.gatewayOrderId,
          handler: async (response) => {
            await finalizeOrder({
              gateway: 'razorpay',
              gatewayOrderId: response.razorpay_order_id,
              gatewayPaymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature
            });
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: user?.mobileNumber || ''
          },
          theme: { color: '#2563EB' }
        });
        rzp.open();
        setPlacingOrder(false);
      } else {
        setSandboxOrder(gatewayOrder);
        setPlacingOrder(false);
      }
    } catch (err) {
      setError(err.message || 'Unable to start online payment');
      setPlacingOrder(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxOrder) return;
    setAuthorizingPayment(true);
    try {
      const signed = await orderService.authorizeSandboxPayment(sandboxOrder.gatewayOrderId);
      setSandboxOrder(null);
      await finalizeOrder({
        gateway: 'glowtrack_sandbox',
        ...signed
      });
    } catch (err) {
      setError(err.message || 'Payment authorization failed');
    } finally {
      setAuthorizingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Preparing checkout...</p>
      </div>
    );
  }

  if (step === 4 && confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 pb-24">
        <div className="bg-white dark:bg-night-card rounded-3xl p-8 border border-emerald-200 dark:border-emerald-500/30 shadow-lg text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 mx-auto flex items-center justify-center">
            <PackageCheck className="w-9 h-9" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold uppercase">
              Order Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-3">
              Thank you for your order!
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300 mt-1">
              Your GlowTrack order has been placed and saved. You will receive delivery updates via notifications.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-night-bg rounded-2xl p-5 text-left grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border border-slate-200 dark:border-white/10">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase">Order ID</p>
              <p className="text-lg font-black text-blue-600 dark:text-blue-400">{confirmedOrder.orderId}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase">Invoice Number</p>
              <p className="font-bold text-gray-900 dark:text-white">{confirmedOrder.invoiceNumber}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase">Payment</p>
              <p className="font-bold text-gray-900 dark:text-white">
                {confirmedOrder.paymentMethod} · {confirmedOrder.paymentStatus}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase">Total Paid / Payable</p>
              <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                ${confirmedOrder.pricing?.totalAmount?.toFixed(2)}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-bold text-gray-500 uppercase">Delivering To</p>
              <p className="font-semibold text-gray-900 dark:text-white">
                {confirmedOrder.shippingAddress.fullName} ({confirmedOrder.shippingAddress.mobileNumber}) —{' '}
                {confirmedOrder.shippingAddress.houseFlat}, {confirmedOrder.shippingAddress.streetArea},{' '}
                {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state} - {confirmedOrder.shippingAddress.pinCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center pt-2">
            <Link
              to={`/orders/${confirmedOrder.orderId}/track`}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center gap-2"
            >
              <Truck className="w-4 h-4" /> Track Order
            </Link>
            <Link
              to="/orders"
              className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white font-bold text-sm"
            >
              Go to My Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 mx-auto text-gray-400" />
        <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">No items to checkout</h2>
        <Link to="/shop" className="inline-block px-6 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Return to Shop
        </Link>
      </div>
    );
  }

  const selectedAddress = addresses.find((a) => a._id === selectedAddressId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      {/* Stepper Header */}
      <div className="bg-white dark:bg-night-card rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white">GlowTrack Checkout</h1>
        <div className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm font-bold">
          {[
            { num: 1, label: 'Delivery Address' },
            { num: 2, label: 'Order Summary' },
            { num: 3, label: 'Payment' }
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => s.num < step && setStep(s.num)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors ${
                step === s.num
                  ? 'bg-blue-600 text-white'
                  : step > s.num
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-slate-100 text-gray-500 dark:bg-white/5 dark:text-slate-400'
              }`}
            >
              <span>{step > s.num ? '✓' : s.num}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Main Steps */}
        <div className="lg:col-span-2 space-y-5">
          {/* STEP 1: DELIVERY ADDRESS */}
          <div className="bg-white dark:bg-night-card rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-blue-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5 font-extrabold">
                <span className="w-6 h-6 rounded-lg bg-white text-blue-600 text-xs flex items-center justify-center">1</span>
                <span>DELIVERY ADDRESS</span>
              </div>
              {step !== 1 && selectedAddress && (
                <button onClick={() => setStep(1)} className="text-xs font-bold underline">
                  Change
                </button>
              )}
            </div>

            {step === 1 ? (
              <div className="p-6 space-y-4">
                {addresses.map((addr) => (
                  <div
                    key={addr._id}
                    onClick={() => setSelectedAddressId(addr._id)}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start justify-between gap-3 ${
                      selectedAddressId === addr._id
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-500/10'
                        : 'border-slate-200 dark:border-white/10 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        checked={selectedAddressId === addr._id}
                        onChange={() => setSelectedAddressId(addr._id)}
                        className="mt-1 accent-blue-600"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-gray-900 dark:text-white">{addr.fullName}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-[11px] font-bold uppercase text-gray-700 dark:text-slate-300">
                            {addr.addressType}
                          </span>
                          <span className="text-sm font-bold text-gray-700 dark:text-slate-300">{addr.mobileNumber}</span>
                        </div>
                        <p className="text-sm text-gray-700 dark:text-slate-300">
                          {addr.houseFlat}, {addr.streetArea}
                          {addr.landmark ? `, Near ${addr.landmark}` : ''}, {addr.city}, {addr.state} -{' '}
                          <span className="font-bold">{addr.pinCode}</span>
                        </p>
                        {addr.deliveryInstructions && (
                          <p className="text-xs text-gray-500 dark:text-slate-400">Note: {addr.deliveryInstructions}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEditAddress(addr);
                        }}
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-gray-600 dark:text-slate-300"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAddress(addr._id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {!showAddressForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddressId('');
                      setAddressForm(emptyAddressForm);
                      setShowAddressForm(true);
                    }}
                    className="w-full py-3 rounded-2xl border-2 border-dashed border-blue-300 dark:border-blue-500/40 text-blue-600 dark:text-blue-400 font-bold text-sm flex items-center justify-center gap-2 hover:bg-blue-50/50 dark:hover:bg-blue-500/5"
                  >
                    <Plus className="w-4 h-4" /> Add a New Delivery Address
                  </button>
                ) : (
                  <form onSubmit={handleSaveAddress} className="p-5 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-4">
                    <h3 className="font-extrabold text-gray-900 dark:text-white">
                      {editingAddressId ? 'Edit Address' : 'Add New Address'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        placeholder="Full Name *"
                        value={addressForm.fullName}
                        onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="Mobile Number *"
                        value={addressForm.mobileNumber}
                        onChange={(e) => setAddressForm({ ...addressForm, mobileNumber: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="House / Flat / Building No. *"
                        value={addressForm.houseFlat}
                        onChange={(e) => setAddressForm({ ...addressForm, houseFlat: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="Street / Area / Colony *"
                        value={addressForm.streetArea}
                        onChange={(e) => setAddressForm({ ...addressForm, streetArea: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="Landmark (Optional)"
                        value={addressForm.landmark}
                        onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="PIN Code *"
                        value={addressForm.pinCode}
                        onChange={(e) => setAddressForm({ ...addressForm, pinCode: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="City *"
                        value={addressForm.city}
                        onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                      <input
                        placeholder="State *"
                        value={addressForm.state}
                        onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                        required
                        className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                      />
                    </div>
                    <input
                      placeholder="Delivery Instructions (Optional, e.g. Call on arrival)"
                      value={addressForm.deliveryInstructions}
                      onChange={(e) => setAddressForm({ ...addressForm, deliveryInstructions: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex gap-2">
                        {['Home', 'Work', 'Other'].map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setAddressForm({ ...addressForm, addressType: t })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                              addressForm.addressType === t
                                ? 'bg-blue-600 text-white'
                                : 'bg-white dark:bg-night-card text-gray-700 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAddressForm(false)}
                            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-gray-800 dark:text-white text-sm font-bold"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={savingAddress}
                          className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
                        >
                          {savingAddress ? 'Saving...' : 'Save & Use Address'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {selectedAddress && !showAddressForm && (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2"
                  >
                    Deliver Here <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : selectedAddress ? (
              <div className="px-6 py-4 text-sm text-gray-700 dark:text-slate-300 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" />
                <span>
                  <strong>{selectedAddress.fullName}</strong> · {selectedAddress.houseFlat}, {selectedAddress.streetArea},{' '}
                  {selectedAddress.city}, {selectedAddress.state} - {selectedAddress.pinCode}
                </span>
              </div>
            ) : null}
          </div>

          {/* STEP 2: ORDER SUMMARY */}
          <div className="bg-white dark:bg-night-card rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
            <div className={`px-6 py-4 flex items-center justify-between ${step === 2 ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-gray-900 dark:text-white'}`}>
              <div className="flex items-center gap-2.5 font-extrabold">
                <span className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center ${step === 2 ? 'bg-white text-blue-600' : 'bg-blue-600 text-white'}`}>2</span>
                <span>ORDER SUMMARY</span>
              </div>
              {step > 2 && (
                <button onClick={() => setStep(2)} className="text-xs font-bold text-blue-600 dark:text-blue-400 underline">
                  Review
                </button>
              )}
            </div>

            {step === 2 && (
              <div className="p-6 space-y-4">
                <div className="divide-y divide-slate-100 dark:divide-white/10">
                  {cart.items.map((item) => (
                    <div key={item.productId} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-50 dark:bg-night-bg border border-slate-100 dark:border-white/10 flex items-center justify-center">
                          {item.image ? (
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <ShoppingBag className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">{item.name}</p>
                          <p className="text-xs text-gray-600 dark:text-slate-400">
                            Qty: {item.quantity} × ${item.unitPrice.toFixed(2)}
                            {item.discountPercent > 0 ? ` (${item.discountPercent}% off)` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-extrabold text-gray-900 dark:text-white">${item.itemTotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-2"
                >
                  Continue to Payment <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* STEP 3: PAYMENT OPTIONS */}
          <div className="bg-white dark:bg-night-card rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
            <div className={`px-6 py-4 flex items-center gap-2.5 font-extrabold ${step === 3 ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-gray-900 dark:text-white'}`}>
              <span className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center ${step === 3 ? 'bg-white text-blue-600' : 'bg-blue-600 text-white'}`}>3</span>
              <span>PAYMENT OPTIONS</span>
            </div>

            {step === 3 && (
              <div className="p-6 space-y-4">
                {[
                  {
                    id: 'COD',
                    title: 'Cash on Delivery (COD)',
                    desc: 'Pay in cash or UPI when your skincare package arrives.',
                    icon: Banknote
                  },
                  {
                    id: 'ONLINE',
                    title: 'Online Payment (Card / UPI / NetBanking)',
                    desc: 'Instant verified payment via Razorpay / GlowTrack Secure Gateway.',
                    icon: CreditCard
                  },
                  {
                    id: 'WALLET',
                    title: `GlowTrack Wallet (Balance: $${(user?.walletBalance ?? 0).toFixed(2)})`,
                    desc: 'Pay instantly using your GlowTrack wallet credits.',
                    icon: Wallet
                  }
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <label
                      key={opt.id}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer flex items-start gap-3 transition-all ${
                        paymentMethod === opt.id
                          ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-500/10'
                          : 'border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === opt.id}
                        onChange={() => setPaymentMethod(opt.id)}
                        className="mt-1 accent-blue-600"
                      />
                      <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-base">{opt.title}</p>
                        <p className="text-xs text-gray-600 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                      </div>
                    </label>
                  );
                })}

                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handlePlaceOrderClick}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-md"
                >
                  {placingOrder ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                  {paymentMethod === 'COD'
                    ? `Place Order (COD · $${cart.pricing.totalAmount.toFixed(2)})`
                    : `Pay $${cart.pricing.totalAmount.toFixed(2)} & Place Order`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Price Summary */}
        <div className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4 sticky top-24">
          <h2 className="text-base font-extrabold text-gray-900 dark:text-white uppercase tracking-wide border-b border-slate-100 dark:border-white/10 pb-3">
            Order Summary ({cart.itemCount} items)
          </h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-gray-700 dark:text-slate-300">
              <span>Subtotal</span>
              <span className="font-bold text-gray-900 dark:text-white">${cart.pricing.subtotal.toFixed(2)}</span>
            </div>
            {cart.pricing.discount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span className="font-bold">-${cart.pricing.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-700 dark:text-slate-300">
              <span>Tax (5%)</span>
              <span className="font-bold text-gray-900 dark:text-white">${cart.pricing.taxAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-700 dark:text-slate-300">
              <span>Delivery Charges</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {cart.pricing.deliveryCharges === 0 ? 'FREE' : `$${cart.pricing.deliveryCharges.toFixed(2)}`}
              </span>
            </div>
          </div>
          <div className="border-t border-dashed border-slate-200 dark:border-white/15 pt-3 flex justify-between items-center">
            <span className="font-extrabold text-gray-900 dark:text-white">Total Payable</span>
            <span className="text-2xl font-black text-gray-900 dark:text-white">${cart.pricing.totalAmount.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>100% Authentic Skincare · Cryptographically Verified Checkout</span>
          </div>
        </div>
      </div>

      {/* Secure Online Payment Gateway Modal (when live Razorpay keys aren't set) */}
      {sandboxOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-blue-600">GlowTrack Payment Gateway</p>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Authorize Online Payment</h3>
              </div>
              <span className="text-xl font-black text-emerald-600">${sandboxOrder.amount.toFixed(2)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg text-xs text-gray-700 dark:text-slate-300 space-y-1">
              <p><strong>Gateway Order ID:</strong> {sandboxOrder.gatewayOrderId}</p>
              <p><strong>Verification:</strong> HMAC-SHA256 Server Signature Verification</p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSandboxOrder(null)}
                className="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-white/10 text-gray-800 dark:text-white font-bold text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={authorizingPayment}
                onClick={handleConfirmSandboxPayment}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {authorizingPayment && <Loader2 className="w-4 h-4 animate-spin" />}
                Authorize & Pay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
