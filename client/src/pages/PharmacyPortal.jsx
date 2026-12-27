import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../components/ThemeProvider';
import { authService, pharmacyService } from '../services/api';
import { ProfilePhotoManager } from '../components/ProfilePhotoManager';
import {
  DashboardStatCard,
  StatusBadge,
  SearchBar,
  LoadingSpinner,
  EmptyState
} from '../components/doctor/DoctorUI';
import {
  ClipboardList,
  Pill,
  Boxes,
  AlertTriangle,
  CalendarClock,
  DollarSign,
  Plus,
  Printer,
  CheckCircle2,
  Loader2,
  X,
  Sun,
  Moon,
  Monitor,
  LogOut
} from 'lucide-react';

export default function PharmacyPortal({ view = 'overview' }) {
  const { id: routeRxId } = useParams();
  const navigate = useNavigate();
  const { user, logout, setUser } = useAuth();
  const { themeMode, setThemeMode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [bills, setBills] = useState([]);
  const [reports, setReports] = useState(null);
  const [selectedRxDetail, setSelectedRxDetail] = useState(null);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [viewMedTarget, setViewMedTarget] = useState(null);

  // Add Medicine Modal
  const [showMedModal, setShowMedModal] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [medForm, setMedForm] = useState({
    name: '',
    genericName: '',
    brand: '',
    manufacturer: '',
    category: 'Topical Retinoid',
    dosageForm: 'Cream',
    strength: '',
    description: '',
    requiresPrescription: true,
    unitPrice: 15,
    taxRate: 5,
    lowStockThreshold: 10
  });

  // Batch Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ type: 'ADJUSTMENT', quantityDelta: 0, reason: '' });

  // Add Batch Modal
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    medicineId: '',
    batchNumber: '',
    manufacturingDate: '',
    expiryDate: '',
    quantity: 50,
    costPrice: 0,
    supplier: ''
  });

  // Dispense state
  const [dispenseTarget, setDispenseTarget] = useState(null);
  const [dispenseQtys, setDispenseQtys] = useState({});
  const [dispenseBatches, setDispenseBatches] = useState({});
  const [dispenseNotes, setDispenseNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Bill payment modal & printable receipt
  const [payTarget, setPayTarget] = useState(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payStatus, setPayStatus] = useState('PAID');
  const [receiptTarget, setReceiptTarget] = useState(null);

  // Substitution modal
  const [subTarget, setSubTarget] = useState(null);
  const [subForm, setSubForm] = useState({ targetItemId: '', suggestedMedicineId: '', reason: '' });

  // Profile state
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.mobileNumber || '');
  const [profPass, setProfPass] = useState('');

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [meds, rxList, billList, rep, batchList, movList] = await Promise.all([
        pharmacyService.getMedicines().catch(() => []),
        pharmacyService.getIncomingPrescriptions().catch(() => []),
        pharmacyService.getBills().catch(() => []),
        pharmacyService.getReports({ from: dateFrom, to: dateTo }).catch(() => null),
        pharmacyService.getBatches().catch(() => []),
        pharmacyService.getStockMovements().catch(() => [])
      ]);
      setMedicines(Array.isArray(meds) ? meds : []);
      setPrescriptions(Array.isArray(rxList) ? rxList : []);
      setBills(Array.isArray(billList) ? billList : []);
      setReports(rep);
      setBatches(Array.isArray(batchList) ? batchList : []);
      setMovements(Array.isArray(movList) ? movList : []);

      if (routeRxId) {
        const det = await pharmacyService.getPrescriptionDetails(routeRxId).catch(() => null);
        setSelectedRxDetail(det);
      } else {
        setSelectedRxDetail(null);
      }
    } catch (err) {
      setError(err.message || 'Failed to load pharmacy data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [view, routeRxId, dateFrom, dateTo]);

  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editingMed) {
        await pharmacyService.updateMedicine(editingMed._id, medForm);
        flashSuccess('Medicine updated.');
      } else {
        await pharmacyService.createMedicine(medForm);
        flashSuccess('Medicine added to catalogue.');
      }
      setShowMedModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to save medicine');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await pharmacyService.addBatch(batchForm);
      setShowBatchModal(false);
      flashSuccess('Stock batch added.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to add batch');
    } finally {
      setSubmitting(false);
    }
  };

  const openDispenseModal = (rx) => {
    setDispenseTarget(rx);
    const qtys = {};
    const bMap = {};
    (rx.items || []).forEach((it) => {
      const rem = Math.max(0, (it.quantity || 1) - (it.dispensedQuantity || 0));
      qtys[it._id] = Math.min(rem, it.availableStock || 0);
      bMap[it._id] = it.batches?.[0]?._id || '';
    });
    setDispenseQtys(qtys);
    setDispenseBatches(bMap);
    setDispenseNotes('');
  };

  const handleDispenseSubmit = async (e) => {
    e.preventDefault();
    if (!dispenseTarget) return;
    const payloadItems = (dispenseTarget.items || [])
      .map((it) => ({
        prescriptionItemId: it._id,
        quantity: Number(dispenseQtys[it._id] || 0),
        batchId: dispenseBatches[it._id] || undefined
      }))
      .filter((i) => i.quantity > 0);

    if (payloadItems.length === 0) {
      setError('Enter a positive quantity for at least one item.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await pharmacyService.dispensePrescription(dispenseTarget._id, {
        items: payloadItems,
        notes: dispenseNotes
      });
      setDispenseTarget(null);
      flashSuccess(res.message || 'Dispensed and bill generated.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Dispensing failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayBill = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        paymentMethod: payMethod,
        paymentRef: payRef,
        status: payStatus
      };
      if (payAmount !== '' && Number(payAmount) > 0) {
        payload.amount = Number(payAmount);
      }
      await pharmacyService.payBill(payTarget._id, payload);
      setPayTarget(null);
      setPayRef('');
      setPayAmount('');
      setPayStatus('PAID');
      flashSuccess('Payment recorded successfully.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Payment recording failed');
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjustBatch = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await pharmacyService.adjustBatchStock(adjustTarget._id, adjustForm);
      setAdjustTarget(null);
      setAdjustForm({ type: 'ADJUSTMENT', quantityDelta: 0, reason: '' });
      flashSuccess('Batch stock adjusted.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Stock adjustment failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSubstitution = async (e) => {
    e.preventDefault();
    if (!subTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await pharmacyService.requestSubstitution(subTarget._id, subForm);
      setSubTarget(null);
      flashSuccess('Substitution request sent to prescribing doctor.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Substitution request failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = { name: profName, mobileNumber: profPhone };
      if (profPass) payload.password = profPass;
      const updated = await authService.updateProfile(payload);
      if (setUser) setUser((prev) => ({ ...(prev || {}), ...updated }));
      setProfPass('');
      flashSuccess('Profile updated.');
    } catch (err) {
      setError(err.message || 'Update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRx = useMemo(() => {
    if (!searchQuery.trim()) return prescriptions;
    const q = searchQuery.toLowerCase();
    return prescriptions.filter((r) =>
      `${r.prescriptionCode || ''} ${r.patientId?.name || ''} ${r.doctorId?.name || ''} ${r.diagnosis || ''}`.toLowerCase().includes(q)
    );
  }, [prescriptions, searchQuery]);

  const filteredMeds = useMemo(() => {
    return medicines.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return `${m.name || ''} ${m.genericName || ''} ${m.brand || ''} ${m.manufacturer || ''}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [medicines, categoryFilter, searchQuery]);

  if (loading) return <LoadingSpinner label="Loading clinic pharmacy..." />;

  const summary = reports?.summary || {};
  const pendingRx = prescriptions.filter((r) => r.status === 'FINALIZED' && ['PENDING', 'RECEIVED_BY_PHARMACY', 'PARTIALLY_DISPENSED'].includes(r.pharmacyStatus));
  const pendingBills = bills.filter((b) => ['PENDING', 'FAILED', 'PARTIALLY_PAID'].includes(b.paymentStatus));
  const paidBills = bills.filter((b) => ['PAID', 'REFUNDED'].includes(b.paymentStatus));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      {user?.mustChangePassword && view !== 'profile' && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-sm font-bold flex flex-wrap items-center justify-between gap-2">
          <span>Security Notice: You are using a temporary password assigned by Admin. Please update your password.</span>
          <button type="button" onClick={() => navigate('/pharmacy/profile')} className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold">
            Change Password Now
          </button>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X className="w-4 h-4" /></button>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {success}
        </div>
      )}

      {/* OVERVIEW */}
      {view === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="gt-page-title tracking-tight">Pharmacy Overview</h1>
              <p className="gt-secondary mt-1">Real-time prescriptions, inventory alerts, and medicine billing.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="gt-input py-1.5 text-xs w-36" title="From date" />
              <span className="text-gray-400">to</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="gt-input py-1.5 text-xs w-36" title="To date" />
              {(dateFrom || dateTo) && (
                <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className="px-2.5 py-1.5 rounded-xl border font-bold">
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <DashboardStatCard title="Rx Received Today" value={summary.rxReceivedToday || 0} icon={ClipboardList} tone="blue" onClick={() => navigate('/pharmacy/prescriptions')} />
            <DashboardStatCard title="Pending Rx" value={summary.pendingPrescriptions ?? pendingRx.length} icon={ClipboardList} tone="amber" onClick={() => navigate('/pharmacy/prescriptions')} />
            <DashboardStatCard title="Preparing" value={summary.preparingPrescriptions || 0} icon={Pill} tone="violet" onClick={() => navigate('/pharmacy/prescriptions')} />
            <DashboardStatCard title="Ready for Collection" value={summary.readyForCollection || 0} icon={CheckCircle2} tone="emerald" onClick={() => navigate('/pharmacy/dispensing')} />
            <DashboardStatCard title="Completed Dispensing" value={summary.completedDispensing || 0} icon={CheckCircle2} tone="blue" onClick={() => navigate('/pharmacy/sales')} />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardStatCard title="Today's Revenue" value={`$${(summary.todaysRevenue || 0).toFixed(2)}`} icon={DollarSign} tone="emerald" onClick={() => navigate('/pharmacy/sales')} />
            <DashboardStatCard title="Total Medicine Stock" value={`${summary.totalMedicineStock || 0} units`} icon={Boxes} tone="violet" onClick={() => navigate('/pharmacy/inventory')} />
            <DashboardStatCard title="Low Stock Medicines" value={summary.lowStockCount || 0} icon={AlertTriangle} tone="amber" onClick={() => navigate('/pharmacy/inventory')} />
            <DashboardStatCard title="Expiring Medicines" value={summary.expiringSoonCount || 0} icon={CalendarClock} tone="rose" onClick={() => navigate('/pharmacy/expiry')} />
          </div>

          <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search pending prescriptions by code, patient, or doctor..." />

          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
            <h2 className="gt-card-title">Pending Prescriptions Queue</h2>
            {pendingRx.filter((r) => !searchQuery.trim() || `${r.prescriptionCode || ''} ${r.patientId?.name || ''} ${r.doctorId?.name || ''}`.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
              <p className="text-sm text-gray-500">No pending prescriptions in queue.</p>
            ) : (
              pendingRx
                .filter((r) => !searchQuery.trim() || `${r.prescriptionCode || ''} ${r.patientId?.name || ''} ${r.doctorId?.name || ''}`.toLowerCase().includes(searchQuery.toLowerCase()))
                .slice(0, 6)
                .map((rx) => (
                <div key={rx._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm">{rx.prescriptionCode} &mdash; {rx.patientId?.name}</div>
                    <div className="text-xs text-gray-500">Dr. {rx.doctorId?.name} &bull; {rx.items?.length || 0} item(s)</div>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge status={rx.pharmacyStatus} />
                    <button type="button" onClick={() => openDispenseModal(rx)} className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                      Dispense
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* INCOMING PRESCRIPTIONS & DISPENSING */}
      {(view === 'prescriptions' || view === 'dispense') && (
        <div className="space-y-6">
          <div>
            <h1 className="gt-page-title tracking-tight">{view === 'dispense' ? 'Dispensing Counter' : 'Incoming Prescriptions'}</h1>
            <p className="gt-secondary mt-1">Verify stock, dispense full/partial quantities, or flag unavailable medicines.</p>
          </div>
          <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search prescription code, patient, or doctor..." />
          {filteredRx.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No prescriptions found" description="Finalized doctor prescriptions appear here automatically." />
          ) : (
            <div className="space-y-4">
              {filteredRx.map((rx) => (
                <div key={rx._id} className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base">{rx.prescriptionCode || rx._id.slice(-6)}</span>
                        <StatusBadge status={rx.pharmacyStatus} />
                        {rx.status === 'CANCELLED' && <StatusBadge status="CANCELLED" />}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Patient: <strong>{rx.patientId?.name}</strong> &bull; Doctor: <strong>{rx.doctorId?.name}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => navigate(`/pharmacy/prescriptions/${rx._id}`)} className="px-3 py-1.5 rounded-xl border text-xs font-bold">
                        Details
                      </button>
                      {rx.status === 'FINALIZED' && !['DISPENSED', 'CANCELLED'].includes(rx.pharmacyStatus) && (
                        <>
                          {['PENDING', 'RECEIVED_BY_PHARMACY'].includes(rx.pharmacyStatus) && (
                            <button
                              type="button"
                              onClick={async () => {
                                await pharmacyService.updatePrescriptionStatus(rx._id, 'PREPARING');
                                flashSuccess('Marked as Preparing.');
                                loadAll();
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold"
                            >
                              Preparing
                            </button>
                          )}
                          <button type="button" onClick={() => openDispenseModal(rx)} className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                            Dispense
                          </button>
                          {rx.pharmacyStatus === 'READY_FOR_COLLECTION' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await pharmacyService.markCollected(rx._id);
                                flashSuccess('Marked as collected.');
                                loadAll();
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                            >
                              Mark Collected
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await pharmacyService.markUnavailable(rx._id, { medicineName: rx.items?.[0]?.medicineName, reason: 'Out of stock' });
                              flashSuccess('Marked unavailable & notified doctor/patient.');
                              loadAll();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-700 text-xs font-bold"
                          >
                            Unavailable
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {(rx.items || []).length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                      {rx.items.map((it) => (
                        <div key={it._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 flex justify-between items-center">
                          <div>
                            <div className="font-bold">{it.substitutionApproved ? it.substituteMedicineName : it.medicineName}</div>
                            <div className="text-gray-500">Prescribed: {it.quantity} &bull; Dispensed: {it.dispensedQuantity || 0}</div>
                          </div>
                          <span className={`font-bold ${it.availableStock >= it.remainingQty ? 'text-emerald-600' : 'text-rose-600'}`}>
                            Stock: {it.availableStock}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRESCRIPTION DETAILS */}
      {view === 'prescription-detail' && selectedRxDetail && (
        <div className="space-y-6">
          <button type="button" onClick={() => navigate('/pharmacy/prescriptions')} className="text-xs font-bold text-emerald-600 hover:underline">
            &larr; Back to Incoming Prescriptions
          </button>
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-black/5 pb-3">
              <div>
                <h1 className="gt-card-title">{selectedRxDetail.prescription.prescriptionCode}</h1>
                <p className="text-xs text-gray-500">
                  Patient: {selectedRxDetail.prescription.patientId?.name} &bull; Doctor: {selectedRxDetail.prescription.doctorId?.name}
                </p>
              </div>
              <StatusBadge status={selectedRxDetail.prescription.pharmacyStatus} />
            </div>
            <div className="space-y-2 text-sm">
              {(selectedRxDetail.prescription.items || []).map((it) => (
                <div key={it._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{it.medicineName} {it.dosage}</div>
                    <div className="text-xs text-gray-500">{it.frequency} &bull; {it.duration} &bull; Qty: {it.quantity} (Dispensed: {it.dispensedQuantity || 0})</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">Available: {it.availableStock}</span>
                    {it.availableStock < it.remainingQty && medicines.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubTarget(selectedRxDetail.prescription);
                          setSubForm({ targetItemId: it._id, suggestedMedicineId: medicines[0]._id, reason: 'Out of stock; requesting substitute' });
                        }}
                        className="px-3 py-1 rounded-xl bg-amber-500/15 text-amber-800 text-xs font-bold"
                      >
                        Request Substitution
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MEDICINE CATALOGUE & INVENTORY */}
      {(view === 'catalogue' || view === 'inventory') && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="gt-page-title tracking-tight">{view === 'catalogue' ? 'Medicine Catalogue' : 'Medicine Inventory'}</h1>
              <p className="gt-secondary mt-1">Manage clinic medicines, pricing, and real-time non-expired stock levels.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingMed(null);
                  setMedForm({
                    name: '',
                    genericName: '',
                    brand: '',
                    manufacturer: '',
                    category: 'Topical Retinoid',
                    dosageForm: 'Cream',
                    strength: '',
                    description: '',
                    requiresPrescription: true,
                    unitPrice: 15,
                    taxRate: 5,
                    lowStockThreshold: 10
                  });
                  setShowMedModal(true);
                }}
                className="px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Medicine
              </button>
              <button
                type="button"
                onClick={() => {
                  setBatchForm({ medicineId: medicines[0]?._id || '', batchNumber: '', expiryDate: '', quantity: 50, costPrice: 0, supplier: '' });
                  setShowBatchModal(true);
                }}
                className="px-4 py-2.5 rounded-2xl bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Boxes className="w-4 h-4" /> Add Stock Batch
              </button>
            </div>
          </div>

          {view === 'inventory' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <DashboardStatCard title="Total Stock Units" value={summary.totalMedicineStock || 0} icon={Boxes} tone="violet" />
              <DashboardStatCard title="Inventory Cost Value" value={`$${(summary.inventoryCostValue || 0).toFixed(2)}`} icon={DollarSign} tone="blue" />
              <DashboardStatCard title="Inventory Retail Value" value={`$${(summary.inventoryRetailValue || 0).toFixed(2)}`} icon={DollarSign} tone="emerald" />
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search medicine, generic name, brand, manufacturer..." className="flex-1" />
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="gt-input sm:w-52 text-sm">
              <option value="ALL">All Categories</option>
              {['Topical Retinoid', 'Cleanser', 'Antibiotic', 'Antifungal', 'Sunscreen', 'Moisturizer', 'Serum', 'Steroid Cream', 'Oral Medication', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
                <tr>
                  <th className="p-4">Medicine</th>
                  <th className="p-4">Category / Form</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Available Stock</th>
                  <th className="p-4">Earliest Expiry</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {filteredMeds.map((m) => (
                  <tr key={m._id}>
                    <td className="p-4">
                      <div className="font-bold">{m.name} {m.strength}</div>
                      <div className="text-xs text-gray-500">{m.genericName || m.brand || '—'}</div>
                    </td>
                    <td className="p-4 text-xs">{m.category} &bull; {m.dosageForm}</td>
                    <td className="p-4 font-bold">${Number(m.unitPrice || 0).toFixed(2)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${m.isLowStock ? 'bg-amber-500/15 text-amber-800' : 'bg-emerald-500/15 text-emerald-700'}`}>
                        {m.availableStock} units {m.isLowStock ? '(Low)' : ''}
                      </span>
                    </td>
                    <td className="p-4 text-xs">{m.earliestExpiry ? new Date(m.earliestExpiry).toLocaleDateString() : '—'}</td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setViewMedTarget(m)}
                        className="text-xs font-bold text-emerald-600 hover:underline mr-3"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMed(m);
                          setMedForm({ ...m });
                          setShowMedModal(true);
                        }}
                        className="text-xs font-bold text-blue-600 hover:underline mr-3"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await pharmacyService.archiveMedicine(m._id, true);
                          flashSuccess('Medicine archived.');
                          loadAll();
                        }}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BATCH & EXPIRY */}
      {(view === 'batches' || view === 'expiry') && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="gt-page-title tracking-tight">{view === 'expiry' ? 'Expiry Management' : 'Batch Management'}</h1>
              <p className="gt-secondary mt-1">Track multi-batch stock, manufacturing/expiry dates, and blocked expired batches.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBatchForm({ medicineId: medicines[0]?._id || '', batchNumber: '', manufacturingDate: '', expiryDate: '', quantity: 50, costPrice: 0, supplier: '' });
                setShowBatchModal(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold"
            >
              + Add Batch
            </button>
          </div>
          <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
                <tr>
                  <th className="p-4">Medicine</th>
                  <th className="p-4">Batch #</th>
                  <th className="p-4">Quantity</th>
                  <th className="p-4">Mfg Date</th>
                  <th className="p-4">Expiry Date</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {batches.map((b) => {
                  const expired = new Date(b.expiryDate) <= new Date();
                  return (
                    <tr key={b._id}>
                      <td className="p-4 font-bold">{b.medicineId?.name || 'Medicine'}</td>
                      <td className="p-4">{b.batchNumber}</td>
                      <td className="p-4 font-bold">{b.quantity}</td>
                      <td className="p-4 text-xs">{b.manufacturingDate ? new Date(b.manufacturingDate).toLocaleDateString() : '—'}</td>
                      <td className="p-4 text-xs">{new Date(b.expiryDate).toLocaleDateString()}</td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${expired ? 'bg-rose-500/15 text-rose-700' : 'bg-emerald-500/15 text-emerald-700'}`}>
                          {expired ? 'Expired (Blocked)' : 'Valid'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTarget(b);
                            setAdjustForm({ type: expired ? 'EXPIRED_WRITE_OFF' : 'ADJUSTMENT', quantityDelta: expired ? -b.quantity : 0, reason: '' });
                          }}
                          className="text-xs font-bold text-blue-600 hover:underline"
                        >
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STOCK MOVEMENTS */}
      {view === 'stock-movements' && (
        <div className="space-y-6">
          <div>
            <h1 className="gt-page-title tracking-tight">Stock Movements</h1>
            <p className="gt-secondary mt-1">Complete audit trail of restocks, FEFO dispensings, adjustments, and write-offs.</p>
          </div>
          <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Medicine</th>
                  <th className="p-4">Batch #</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Delta</th>
                  <th className="p-4">Balance</th>
                  <th className="p-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {movements.map((mv) => (
                  <tr key={mv._id}>
                    <td className="p-4 text-xs">{new Date(mv.createdAt).toLocaleString()}</td>
                    <td className="p-4 font-bold">{mv.medicineId?.name || '—'}</td>
                    <td className="p-4 text-xs">{mv.batchId?.batchNumber || mv.referenceId || '—'}</td>
                    <td className="p-4 text-xs font-bold">{mv.type}</td>
                    <td className={`p-4 font-bold ${mv.quantityDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {mv.quantityDelta >= 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                    </td>
                    <td className="p-4 font-bold">{mv.balanceAfter}</td>
                    <td className="p-4 text-xs text-gray-600 dark:text-slate-300">{mv.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BILLING & SALES HISTORY */}
      {(view === 'billing' || view === 'sales') && (
        <div className="space-y-6">
          <div>
            <h1 className="gt-page-title tracking-tight">{view === 'billing' ? 'Medicine Billing' : 'Sales History'}</h1>
            <p className="gt-secondary mt-1">Collect Cash, UPI, or Online payments and print pharmacy receipts.</p>
          </div>
          <div className="space-y-3">
            {(view === 'billing' ? pendingBills : paidBills).map((b) => (
              <div key={b._id} className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{b.billNumber}</span>
                    <StatusBadge status={b.paymentStatus} />
                    <StatusBadge status={b.dispenseStatus} />
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    Patient: {b.patientId?.name} &bull; Rx: {b.prescriptionId?.prescriptionCode || '—'} &bull; Total: <strong>${Number(b.totalAmount || 0).toFixed(2)}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setReceiptTarget(b)} className="px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5" /> Receipt
                  </button>
                  {['PENDING', 'FAILED', 'PARTIALLY_PAID'].includes(b.paymentStatus) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayTarget(b);
                        setPayMethod('CASH');
                        setPayRef('');
                        setPayAmount(String(Math.max(0, Number(b.totalAmount || 0) - Number(b.paidAmount || 0))));
                        setPayStatus('PAID');
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Record Payment
                    </button>
                  )}
                  {['PAID', 'PARTIALLY_PAID'].includes(b.paymentStatus) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await pharmacyService.refundBill(b._id, 'Refunded from sales history');
                        flashSuccess('Bill refunded.');
                        loadAll();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-500/10 text-rose-700 text-xs font-bold"
                    >
                      Refund
                    </button>
                  )}
                </div>
              </div>
            ))}
            {(view === 'billing' ? pendingBills : paidBills).length === 0 && (
              <EmptyState icon={Pill} title="No bills in this list" description="Bills are generated automatically when prescriptions are dispensed." />
            )}
          </div>
        </div>
      )}

      {/* REPORTS */}
      {view === 'reports' && (
        <div className="space-y-6">
          <div>
            <h1 className="gt-page-title tracking-tight">Pharmacy Reports &amp; Audit</h1>
            <p className="gt-secondary mt-1">Sales summary, stock movements, and compliance audit trail.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardStatCard title="Total Sales" value={`$${(summary.totalSales || 0).toFixed(2)}`} icon={DollarSign} tone="emerald" />
            <DashboardStatCard title="Pending Bills" value={`$${(summary.pendingPayments || 0).toFixed(2)}`} icon={CalendarClock} tone="amber" />
            <DashboardStatCard title="Stock Movements" value={movements.length} icon={Boxes} tone="blue" />
            <DashboardStatCard title="Expired Batches" value={summary.expiredCount || 0} icon={AlertTriangle} tone="rose" />
          </div>
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
            <h2 className="gt-card-title">Recent Audit Logs</h2>
            {(reports?.auditLogs || []).slice(0, 15).map((log) => (
              <div key={log._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 text-xs flex justify-between">
                <span><strong>{log.action}</strong> ({log.entityType}) by {log.actorId?.name || log.actorRole}</span>
                <span className="text-gray-500">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROFILE */}
      {view === 'profile' && (
        <div className="max-w-3xl space-y-6">
          <h1 className="gt-page-title tracking-tight">Pharmacist Profile &amp; Settings</h1>
          <ProfilePhotoManager />
          <form onSubmit={handleSaveProfile} className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
            <div><label className="gt-label text-xs">Name</label><input type="text" value={profName} onChange={(e) => setProfName(e.target.value)} className="gt-input text-sm" /></div>
            <div><label className="gt-label text-xs">Phone</label><input type="tel" value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="gt-input text-sm" /></div>
            <div><label className="gt-label text-xs">New Password (Optional)</label><input type="password" value={profPass} onChange={(e) => setProfPass(e.target.value)} className="gt-input text-sm" /></div>
            <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Profile</button>
          </form>
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-wrap gap-3 items-center justify-between">
            <div className="flex gap-2">
              {[{ id: 'auto', icon: Monitor, l: 'Auto' }, { id: 'light', icon: Sun, l: 'Light' }, { id: 'dark', icon: Moon, l: 'Dark' }].map((t) => {
                const I = t.icon;
                return (
                  <button key={t.id} type="button" onClick={() => setThemeMode(t.id)} className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${themeMode === t.id ? 'border-emerald-600 text-emerald-700' : ''}`}>
                    <I className="w-3.5 h-3.5" /> {t.l}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => { logout(); navigate('/pharmacy/login'); }} className="px-4 py-2 rounded-xl bg-rose-500/10 text-rose-700 text-xs font-bold flex items-center gap-1.5">
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* MODALS */}
      {showMedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleSaveMedicine} className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">{editingMed ? 'Edit Medicine' : 'Add Medicine'}</h3><button type="button" onClick={() => setShowMedModal(false)}><X className="w-4 h-4" /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required placeholder="Medicine Name *" value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} className="gt-input text-sm col-span-2" />
              <input type="text" placeholder="Generic Name" value={medForm.genericName || ''} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} className="gt-input text-sm" />
              <input type="text" placeholder="Brand" value={medForm.brand || ''} onChange={(e) => setMedForm({ ...medForm, brand: e.target.value })} className="gt-input text-sm" />
              <input type="text" placeholder="Manufacturer" value={medForm.manufacturer || ''} onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })} className="gt-input text-sm" />
              <input type="text" placeholder="Strength (e.g. 0.025%)" value={medForm.strength || ''} onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })} className="gt-input text-sm" />
              <select value={medForm.category || 'Other'} onChange={(e) => setMedForm({ ...medForm, category: e.target.value })} className="gt-input text-sm">
                {['Topical Retinoid', 'Cleanser', 'Antibiotic', 'Antifungal', 'Sunscreen', 'Moisturizer', 'Serum', 'Steroid Cream', 'Oral Medication', 'Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={medForm.dosageForm || 'Cream'} onChange={(e) => setMedForm({ ...medForm, dosageForm: e.target.value })} className="gt-input text-sm">
                {['Cream', 'Gel', 'Ointment', 'Tablet', 'Capsule', 'Lotion', 'Serum', 'Solution', 'Wash', 'Other'].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <input type="number" min="0" step="0.01" required placeholder="Unit Price" value={medForm.unitPrice} onChange={(e) => setMedForm({ ...medForm, unitPrice: Number(e.target.value) })} className="gt-input text-sm" />
              <input type="number" min="0" placeholder="Low Stock Threshold" value={medForm.lowStockThreshold} onChange={(e) => setMedForm({ ...medForm, lowStockThreshold: Number(e.target.value) })} className="gt-input text-sm" />
              <textarea rows={2} placeholder="Description" value={medForm.description || ''} onChange={(e) => setMedForm({ ...medForm, description: e.target.value })} className="gt-input text-sm col-span-2" />
              <label className="col-span-2 flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={medForm.requiresPrescription !== false} onChange={(e) => setMedForm({ ...medForm, requiresPrescription: e.target.checked })} />
                Requires Doctor Prescription
              </label>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowMedModal(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save</button></div>
          </form>
        </div>
      )}

      {viewMedTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card p-6 space-y-3 text-sm">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-lg">{viewMedTarget.name} {viewMedTarget.strength}</h3>
              <button type="button" onClick={() => setViewMedTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div><strong>Generic Name:</strong> {viewMedTarget.genericName || '—'}</div>
            <div><strong>Brand / Manufacturer:</strong> {viewMedTarget.brand || '—'} / {viewMedTarget.manufacturer || '—'}</div>
            <div><strong>Category / Form:</strong> {viewMedTarget.category} &bull; {viewMedTarget.dosageForm}</div>
            <div><strong>Unit Price:</strong> ${Number(viewMedTarget.unitPrice || 0).toFixed(2)} (Tax: {viewMedTarget.taxRate ?? 5}%)</div>
            <div><strong>Available Stock:</strong> {viewMedTarget.availableStock} units</div>
            <div><strong>Prescription Required:</strong> {viewMedTarget.requiresPrescription ? 'Yes' : 'No'}</div>
            {viewMedTarget.description && <div className="text-xs text-gray-600 dark:text-slate-300">{viewMedTarget.description}</div>}
          </div>
        </div>
      )}

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAdjustBatch} className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">Adjust Stock ({adjustTarget.batchNumber})</h3><button type="button" onClick={() => setAdjustTarget(null)}><X className="w-4 h-4" /></button></div>
            <div className="text-xs font-bold text-gray-500">Current Quantity: {adjustTarget.quantity}</div>
            <select value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })} className="gt-input text-sm">
              <option value="ADJUSTMENT">Manual Stock Adjustment</option>
              <option value="EXPIRED_WRITE_OFF">Expired Write-Off</option>
              <option value="RETURN">Supplier / Patient Return</option>
            </select>
            <input type="number" required placeholder="Quantity Delta (e.g. -5 or +10)" value={adjustForm.quantityDelta} onChange={(e) => setAdjustForm({ ...adjustForm, quantityDelta: Number(e.target.value) })} className="gt-input text-sm" />
            <input type="text" required placeholder="Reason for adjustment *" value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })} className="gt-input text-sm" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAdjustTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Apply Adjustment</button></div>
          </form>
        </div>
      )}

      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleAddBatch} className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">Add Stock Batch</h3><button type="button" onClick={() => setShowBatchModal(false)}><X className="w-4 h-4" /></button></div>
            <select required value={batchForm.medicineId} onChange={(e) => setBatchForm({ ...batchForm, medicineId: e.target.value })} className="gt-input text-sm">
              <option value="">Select medicine...</option>
              {medicines.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
            </select>
            <input type="text" required placeholder="Batch Number *" value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })} className="gt-input text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-[11px] font-bold text-gray-500">Mfg Date</label><input type="date" value={batchForm.manufacturingDate} onChange={(e) => setBatchForm({ ...batchForm, manufacturingDate: e.target.value })} className="gt-input text-sm" /></div>
              <div><label className="text-[11px] font-bold text-gray-500">Expiry Date *</label><input type="date" required value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} className="gt-input text-sm" /></div>
            </div>
            <input type="number" min="1" required placeholder="Quantity *" value={batchForm.quantity} onChange={(e) => setBatchForm({ ...batchForm, quantity: Number(e.target.value) })} className="gt-input text-sm" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowBatchModal(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Add Batch</button></div>
          </form>
        </div>
      )}

      {dispenseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleDispenseSubmit} className="w-full max-w-xl rounded-3xl bg-white dark:bg-night-card p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">Dispense {dispenseTarget.prescriptionCode}</h3><button type="button" onClick={() => setDispenseTarget(null)}><X className="w-4 h-4" /></button></div>
            {(dispenseTarget.items || []).map((it) => {
              const rem = Math.max(0, (it.quantity || 1) - (it.dispensedQuantity || 0));
              return (
                <div key={it._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-2 text-xs">
                  <div className="flex justify-between font-bold"><span>{it.medicineName}</span><span>Remaining: {rem} | Stock: {it.availableStock}</span></div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min="0" max={Math.min(rem, it.availableStock || 0)} value={dispenseQtys[it._id] ?? 0} onChange={(e) => setDispenseQtys({ ...dispenseQtys, [it._id]: Number(e.target.value) })} className="gt-input py-1.5 text-xs" />
                    <select value={dispenseBatches[it._id] || ''} onChange={(e) => setDispenseBatches({ ...dispenseBatches, [it._id]: e.target.value })} className="gt-input py-1.5 text-xs">
                      <option value="">Auto FEFO Batch</option>
                      {(it.batches || []).map((b) => <option key={b._id} value={b._id}>{b.batchNumber} (Qty: {b.quantity})</option>)}
                    </select>
                  </div>
                </div>
              );
            })}
            <input type="text" placeholder="Dispensing notes..." value={dispenseNotes} onChange={(e) => setDispenseNotes(e.target.value)} className="gt-input text-sm" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setDispenseTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">{submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Confirm Dispense</button></div>
          </form>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handlePayBill} className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">Record Payment ({payTarget.billNumber})</h3><button type="button" onClick={() => setPayTarget(null)}><X className="w-4 h-4" /></button></div>
            <div className="text-sm font-bold">
              Remaining Due: ${Math.max(0, Number(payTarget.totalAmount || 0) - Number(payTarget.paidAmount || 0)).toFixed(2)} (Total: ${Number(payTarget.totalAmount || 0).toFixed(2)})
            </div>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="gt-input text-sm">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="ONLINE">Online</option>
            </select>
            <input type="number" min="0.01" step="0.01" placeholder="Amount (leave full for complete payment)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="gt-input text-sm" />
            <input type="text" placeholder="Transaction / Reference ID (optional)" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="gt-input text-sm" />
            <select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} className="gt-input text-sm">
              <option value="PAID">Mark Transaction Successful</option>
              <option value="FAILED">Record Failed Transaction</option>
            </select>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Submit</button></div>
          </form>
        </div>
      )}

      {receiptTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3"><h3 className="font-bold text-lg">GlowTrack Pharmacy Receipt</h3><button type="button" onClick={() => setReceiptTarget(null)}><X className="w-4 h-4" /></button></div>
            <div className="text-xs space-y-1">
              <div><strong>Bill #:</strong> {receiptTarget.billNumber}</div>
              <div><strong>Patient:</strong> {receiptTarget.patientId?.name}</div>
              <div><strong>Payment:</strong> {receiptTarget.paymentStatus} ({receiptTarget.paymentMethod})</div>
            </div>
            <div className="divide-y text-xs">
              {(receiptTarget.items || []).map((i, idx) => (
                <div key={idx} className="py-2 flex justify-between">
                  <span>{i.medicineName} &times; {i.dispensedQty} (Batch {i.batchNumber})</span>
                  <span className="font-bold">${Number(i.lineTotal || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t pt-2 flex justify-between font-bold text-sm">
              <span>Total (incl. tax)</span>
              <span>${Number(receiptTarget.totalAmount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Print PDF</button><button type="button" onClick={() => setReceiptTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Close</button></div>
          </div>
        </div>
      )}

      {subTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleRequestSubstitution} className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card p-6 space-y-4">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg">Request Doctor Substitution</h3><button type="button" onClick={() => setSubTarget(null)}><X className="w-4 h-4" /></button></div>
            <select required value={subForm.suggestedMedicineId} onChange={(e) => setSubForm({ ...subForm, suggestedMedicineId: e.target.value })} className="gt-input text-sm">
              {medicines.map((m) => <option key={m._id} value={m._id}>{m.name} (Stock: {m.availableStock})</option>)}
            </select>
            <textarea rows={3} required placeholder="Reason for substitution..." value={subForm.reason} onChange={(e) => setSubForm({ ...subForm, reason: e.target.value })} className="gt-input text-sm" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setSubTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button><button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">Send Request</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
