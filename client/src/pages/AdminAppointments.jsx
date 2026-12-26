import React, { useState, useEffect } from 'react';
import { appointmentService } from '../services/api';
import {
  Calendar,
  DollarSign,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileText,
  CreditCard,
  RotateCcw
} from 'lucide-react';

export default function AdminAppointments() {
  const [activeTab, setActiveTab] = useState('pending_clinic'); // pending_clinic | appointments | transactions | refunds
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [appointments, setAppointments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [summary, setSummary] = useState({
    dailyRevenue: 0,
    totalOnlineRevenue: 0,
    totalClinicRevenue: 0,
    pendingClinicCount: 0,
    refundPendingCount: 0
  });

  // Filters
  const [patientSearch, setPatientSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [payStatusFilter, setPayStatusFilter] = useState('All');

  // Collect Clinic Payment Modal
  const [collectTarget, setCollectTarget] = useState(null);
  const [collectionMethod, setCollectionMethod] = useState('CASH');
  const [transactionRef, setTransactionRef] = useState('');
  const [collectionNotes, setCollectionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Refund Modal
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundIdInput, setRefundIdInput] = useState('');
  const [confirmRefundCheck, setConfirmRefundCheck] = useState(false);

  // Receipt Modal
  const [receiptModal, setReceiptModal] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await appointmentService.getAdminOverview({
        date: dateFilter,
        doctorId: doctorFilter,
        patientSearch,
        paymentMethod: methodFilter,
        paymentStatus: payStatusFilter
      });
      setAppointments(data.appointments || []);
      setTransactions(data.transactions || []);
      setDoctors(data.doctors || []);
      setSummary(data.summary || {});
    } catch (err) {
      showToast(err.message || 'Failed to load clinic appointments', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateFilter, doctorFilter, methodFilter, payStatusFilter]);

  const handleCollectPayment = async (e) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      await appointmentService.collectClinicPayment(collectTarget._id, {
        collectionMethod,
        transactionRef,
        notes: collectionNotes
      });
      setCollectTarget(null);
      setTransactionRef('');
      setCollectionNotes('');
      showToast('Clinic payment collected (PAID_AT_CLINIC) & receipt generated');
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to collect payment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setSubmitting(true);
    try {
      await appointmentService.processRefund(refundTarget._id, {
        refundId: refundIdInput,
        confirmRefund: confirmRefundCheck
      });
      setRefundTarget(null);
      setRefundIdInput('');
      setConfirmRefundCheck(false);
      showToast('Refund marked as REFUNDED');
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to process refund', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReceipt = async (apptId) => {
    try {
      const receipt = await appointmentService.getReceipt(apptId);
      setReceiptModal(receipt);
    } catch (err) {
      showToast(err.message || 'Receipt unavailable', 'error');
    }
  };

  const pendingClinicList = appointments.filter(
    (a) => ['CONFIRMED', 'COMPLETED'].includes((a.status || '').toUpperCase()) && (a.paymentStatus || '').toUpperCase() === 'PENDING'
  );
  const refundPendingList = appointments.filter((a) => (a.paymentStatus || '').toUpperCase() === 'REFUND_PENDING');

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

      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
          <CreditCard className="w-7 h-7 text-blue-600" />
          Clinic Appointments &amp; Reception Payments
        </h1>
        <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
          Collect Pay-at-Clinic fees, monitor online transactions, process refunds, and view daily clinic revenue.
        </p>
      </div>

      {/* Revenue & Queue Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Today's Revenue", val: `$${(summary.dailyRevenue || 0).toFixed(2)}`, tone: 'text-emerald-600' },
          { label: 'Online Revenue', val: `$${(summary.totalOnlineRevenue || 0).toFixed(2)}`, tone: 'text-blue-600' },
          { label: 'Clinic Collections', val: `$${(summary.totalClinicRevenue || 0).toFixed(2)}`, tone: 'text-indigo-600' },
          { label: 'Pending Clinic Pay', val: summary.pendingClinicCount || 0, tone: 'text-amber-600' },
          { label: 'Refunds Pending', val: summary.refundPendingCount || 0, tone: 'text-rose-600' }
        ].map((card) => (
          <div key={card.label} className="bg-white dark:bg-night-card rounded-2xl p-4 border border-slate-200 dark:border-white/10 shadow-sm">
            <p className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">{card.label}</p>
            <p className={`text-2xl font-black mt-1 ${card.tone}`}>{card.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'pending_clinic', label: `Pending Clinic Collections (${pendingClinicList.length})` },
          { id: 'appointments', label: `All Appointments (${appointments.length})` },
          { id: 'transactions', label: `Transactions & Receipts (${transactions.length})` },
          { id: 'refunds', label: `Refunds (${refundPendingList.length})` }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              activeTab === t.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-gray-800 dark:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadData();
        }}
        className="bg-white dark:bg-night-card rounded-3xl p-4 border border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-500" />
          <input
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder="Search patient name, email, or Appointment ID..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
        />
        <select
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
        >
          <option value="All">All Doctors</option>
          {doctors.map((d) => (
            <option key={d._id} value={d._id}>Dr. {d.name}</option>
          ))}
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
        >
          <option value="All">All Methods</option>
          <option value="ONLINE">ONLINE</option>
          <option value="PAY_AT_CLINIC">PAY AT CLINIC</option>
        </select>
        <div className="flex gap-2">
          <select
            value={payStatusFilter}
            onChange={(e) => setPayStatusFilter(e.target.value)}
            className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
          >
            <option value="All">All Pay Status</option>
            {['NOT_INITIATED', 'PENDING', 'PAID', 'FAILED', 'PAID_AT_CLINIC', 'REFUND_PENDING', 'REFUNDED'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">
            Go
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        </div>
      ) : activeTab === 'pending_clinic' ? (
        <div className="space-y-3">
          {pendingClinicList.length === 0 ? (
            <div className="bg-white dark:bg-night-card rounded-3xl p-10 text-center border border-slate-200 dark:border-white/10 text-gray-500">
              No pending clinic payments right now.
            </div>
          ) : (
            pendingClinicList.map((appt) => (
              <div
                key={appt._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-gray-900 dark:text-white">{appt.patientId?.name || 'Patient'}</span>
                    <span className="text-xs text-gray-500">ID: {appt._id}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-50 text-amber-800">
                      {appt.paymentStatus}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-slate-300">
                    Dr. {appt.doctorId?.name} · {appt.date} at {appt.time} · Fee: <strong>${(appt.consultationFee ?? 50).toFixed(2)}</strong>
                  </p>
                </div>
                <button
                  onClick={() => setCollectTarget(appt)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5"
                >
                  <DollarSign className="w-4 h-4" /> Collect Payment
                </button>
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'appointments' ? (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt._id}
              className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-gray-900 dark:text-white">{appt.patientId?.name}</span>
                  <span className="text-xs text-gray-500">with Dr. {appt.doctorId?.name}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700">{appt.status}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-gray-800">{appt.paymentStatus}</span>
                </div>
                <p className="text-xs text-gray-600 dark:text-slate-400">
                  {appt.date} at {appt.time} · {appt.consultationType} · Fee: ${(appt.consultationFee ?? 50).toFixed(2)} · Method: {appt.paymentMethod || 'NONE'}
                </p>
              </div>
              <div className="flex gap-2">
                {['CONFIRMED', 'COMPLETED'].includes(appt.status) && appt.paymentStatus === 'PENDING' && (
                  <button
                    onClick={() => setCollectTarget(appt)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Collect at Clinic
                  </button>
                )}
                {['PAID', 'PAID_AT_CLINIC'].includes(appt.paymentStatus) && (
                  <button
                    onClick={() => handleViewReceipt(appt._id)}
                    className="px-4 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" /> Receipt
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : activeTab === 'transactions' ? (
        <div className="space-y-3">
          {transactions.map((tx) => (
            <div
              key={tx._id}
              className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-blue-600">{tx.receiptNumber || tx.gatewayOrderId}</span>
                  <span className="font-bold text-gray-900 dark:text-white">${tx.amount.toFixed(2)}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">{tx.status}</span>
                </div>
                <p className="text-xs text-gray-600 dark:text-slate-400 mt-1">
                  Patient: {tx.patientId?.name} · Doctor: Dr. {tx.doctorId?.name} · {tx.paymentMethod} ({tx.collectionMethod})
                  {tx.collectedBy?.name ? ` · Collected by: ${tx.collectedBy.name}` : ''}
                </p>
              </div>
              {['PAID', 'PAID_AT_CLINIC'].includes(tx.status) && (
                <button
                  onClick={() => handleViewReceipt(tx.appointmentId)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-gray-900 text-xs font-bold flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" /> View Receipt
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {refundPendingList.length === 0 ? (
            <div className="bg-white dark:bg-night-card rounded-3xl p-10 text-center border border-slate-200 dark:border-white/10 text-gray-500">
              No pending appointment refunds.
            </div>
          ) : (
            refundPendingList.map((appt) => (
              <div
                key={appt._id}
                className="bg-white dark:bg-night-card rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p className="font-extrabold text-gray-900 dark:text-white">
                    {appt.patientId?.name} — ${(appt.consultationFee ?? 50).toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-slate-400">
                    Cancelled Appointment ({appt.date} at {appt.time}) · Status: {appt.paymentStatus}
                  </p>
                </div>
                <button
                  onClick={() => setRefundTarget(appt)}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Process Refund
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Collect Clinic Payment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Collect Clinic Payment</h3>
              <button onClick={() => setCollectTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-700 dark:text-slate-300">
              Patient: <strong>{collectTarget.patientId?.name}</strong> · Amount: <strong>${(collectTarget.consultationFee ?? 50).toFixed(2)}</strong>
            </p>
            <form onSubmit={handleCollectPayment} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {['CASH', 'UPI', 'CARD'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCollectionMethod(m)}
                    className={`py-2.5 rounded-xl text-xs font-extrabold ${
                      collectionMethod === m ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-white/10 text-gray-800 dark:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                required={collectionMethod !== 'CASH'}
                placeholder={collectionMethod === 'CASH' ? 'Receipt / Cash Note (optional)' : `${collectionMethod} Transaction Reference *`}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm"
              />
              <input
                value={collectionNotes}
                onChange={(e) => setCollectionNotes(e.target.value)}
                placeholder="Reception notes (optional)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
              >
                {submitting ? 'Recording...' : 'Confirm Collection & Generate Receipt'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Confirm Consultation Refund</h3>
              <button onClick={() => setRefundTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleProcessRefund} className="space-y-4">
              <input
                value={refundIdInput}
                onChange={(e) => setRefundIdInput(e.target.value)}
                required
                placeholder="Gateway / Bank Refund Reference ID *"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm"
              />
              <label className="flex items-start gap-2 text-xs text-gray-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmRefundCheck}
                  onChange={(e) => setConfirmRefundCheck(e.target.checked)}
                  required
                  className="mt-0.5 accent-emerald-600"
                />
                <span>I confirm the refund of ${(refundTarget.consultationFee ?? 50).toFixed(2)} has been transferred.</span>
              </label>
              <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-rose-600 text-white font-bold text-sm">
                Complete Refund
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-emerald-600">Clinic Payment Receipt</p>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{receiptModal.receiptNumber}</h3>
              </div>
              <button onClick={() => setReceiptModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-gray-700 dark:text-slate-300">
              <p><strong>Patient:</strong> {receiptModal.patient?.name}</p>
              <p><strong>Doctor:</strong> Dr. {receiptModal.doctor?.name}</p>
              <p><strong>Slot:</strong> {receiptModal.date} at {receiptModal.time}</p>
              <p><strong>Amount:</strong> ${Number(receiptModal.amount).toFixed(2)} ({receiptModal.paymentStatus})</p>
              <p><strong>Method:</strong> {receiptModal.paymentMethod} ({receiptModal.collectionMethod})</p>
              <p><strong>Ref:</strong> {receiptModal.gatewayPaymentId}</p>
            </div>
            <button onClick={() => window.print()} className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
              Print Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
