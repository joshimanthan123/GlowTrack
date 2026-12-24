import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { orderService } from '../services/api';
import { Printer, ArrowLeft, Sparkles, Loader2 } from 'lucide-react';

export default function InvoicePage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadInvoice = async () => {
      try {
        setLoading(true);
        const data = await orderService.getInvoice(id);
        setInvoice(data);
      } catch (err) {
        setError(err.message || 'Unable to load invoice');
      } finally {
        setLoading(false);
      }
    };
    loadInvoice();
  }, [id]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-gray-600 font-medium">Generating invoice...</p>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-rose-600 font-bold">{error || 'Invoice not found'}</p>
        <Link to="/orders" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Back to My Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 space-y-5">
      <div className="flex items-center justify-between print:hidden">
        <Link to="/orders" className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to My Orders
        </Link>
        <button
          onClick={() => window.print()}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-2 shadow"
        >
          <Printer className="w-4 h-4" /> Print / Download PDF
        </button>
      </div>

      {/* Printable White Invoice Sheet */}
      <div className="bg-white text-gray-900 rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-sm space-y-8">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-start gap-6 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-blue-700">
              <Sparkles className="w-6 h-6" />
              <span className="text-2xl font-black tracking-tight">{invoice.company.name}</span>
            </div>
            <p className="text-xs text-gray-600">{invoice.company.tagline}</p>
            <p className="text-xs text-gray-600">{invoice.company.address}</p>
            <p className="text-xs text-gray-600">GSTIN: {invoice.company.gstin} · {invoice.company.supportEmail}</p>
          </div>

          <div className="text-left sm:text-right space-y-1">
            <h1 className="text-2xl font-black uppercase tracking-wider text-gray-900">Tax Invoice</h1>
            <p className="text-sm font-bold text-blue-700">Invoice #: {invoice.invoiceNumber}</p>
            <p className="text-sm font-semibold">Order ID: {invoice.orderId}</p>
            <p className="text-xs text-gray-600">Order Date: {new Date(invoice.orderDate).toLocaleString()}</p>
          </div>
        </div>

        {/* Billing & Shipping */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-xs font-extrabold uppercase text-gray-500">Billed To (Patient)</p>
            <p className="font-bold text-gray-900">{invoice.patient.name}</p>
            {invoice.patient.email && <p className="text-gray-700">{invoice.patient.email}</p>}
            {invoice.patient.mobile && <p className="text-gray-700">Mobile: {invoice.patient.mobile}</p>}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-xs font-extrabold uppercase text-gray-500">Shipped To</p>
            <p className="font-bold text-gray-900">{invoice.shippingAddress.fullName}</p>
            <p className="text-gray-700">
              {invoice.shippingAddress.houseFlat}, {invoice.shippingAddress.streetArea}
              {invoice.shippingAddress.landmark ? `, Near ${invoice.shippingAddress.landmark}` : ''}
            </p>
            <p className="text-gray-700">
              {invoice.shippingAddress.city}, {invoice.shippingAddress.state} - {invoice.shippingAddress.pinCode}
            </p>
            <p className="text-gray-700">Mobile: {invoice.shippingAddress.mobileNumber}</p>
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-slate-200 text-xs uppercase text-gray-600">
                <th className="py-3 pr-4">Product</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3 text-right">Unit Price</th>
                <th className="py-3 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-gray-900">{item.name}</p>
                    <p className="text-xs text-gray-500">{item.brand}</p>
                  </td>
                  <td className="py-3 px-3 text-gray-700">{item.category}</td>
                  <td className="py-3 px-3 text-center font-bold">{item.quantity}</td>
                  <td className="py-3 px-3 text-right">${item.unitPrice.toFixed(2)}</td>
                  <td className="py-3 pl-3 text-right font-bold">${item.itemTotal.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 border-t border-slate-200 pt-6">
          <div className="text-sm space-y-1">
            <p><strong>Payment Method:</strong> {invoice.paymentMethod}</p>
            <p><strong>Payment Status:</strong> {invoice.paymentStatus}</p>
            <p><strong>Order Status:</strong> {invoice.currentStatus}</p>
          </div>

          <div className="w-full sm:w-72 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-bold">${invoice.pricing.subtotal.toFixed(2)}</span>
            </div>
            {invoice.pricing.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-bold">-${invoice.pricing.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-600">Tax (5% GST)</span>
              <span className="font-bold">${invoice.pricing.taxAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Delivery Charges</span>
              <span className="font-bold">
                {invoice.pricing.deliveryCharges === 0 ? 'FREE' : `$${invoice.pricing.deliveryCharges.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between text-lg font-black border-t border-slate-300 pt-2">
              <span>Grand Total</span>
              <span>${invoice.pricing.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-center text-gray-500 pt-4 border-t border-slate-100">
          This is a computer-generated invoice from GlowTrack Clinical Skincare. No signature required.
        </p>
      </div>
    </div>
  );
}
