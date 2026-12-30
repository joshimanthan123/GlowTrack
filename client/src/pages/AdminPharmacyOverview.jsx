import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { pharmacyService } from '../services/api';
import { DashboardStatCard, LoadingSpinner, StatusBadge } from '../components/doctor/DoctorUI';
import {
  Pill,
  DollarSign,
  AlertTriangle,
  CalendarClock,
  Receipt,
  Boxes,
  ClipboardList,
  Users,
  BarChart3
} from 'lucide-react';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'catalogue', label: 'Catalogue' },
  { id: 'inventory', label: 'Inventory & Batches' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'sales', label: 'Sales & Transactions' },
  { id: 'alerts', label: 'Stock & Expiry Alerts' },
  { id: 'reports', label: 'Reports & Audit' }
];

export default function AdminPharmacyOverview() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [reports, setReports] = useState(null);
  const [bills, setBills] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [rep, billList, medList, batchList, rxList] = await Promise.all([
          pharmacyService.getReports(),
          pharmacyService.getBills().catch(() => []),
          pharmacyService.getMedicines().catch(() => []),
          pharmacyService.getBatches().catch(() => []),
          pharmacyService.getIncomingPrescriptions().catch(() => [])
        ]);
        setReports(rep);
        setBills(Array.isArray(billList) ? billList : []);
        setMedicines(Array.isArray(medList) ? medList : []);
        setBatches(Array.isArray(batchList) ? batchList : []);
        setPrescriptions(Array.isArray(rxList) ? rxList : []);
      } catch (err) {
        setError(err.message || 'Unable to load pharmacy overview');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading pharmacy analytics..." />;

  const s = reports?.summary || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Admin Pharmacy Monitoring</h1>
          <p className="gt-secondary mt-1">Monitor catalogue, stock valuation, prescriptions, sales, alerts, and staff.</p>
        </div>
        <Link
          to="/admin/pharmacists"
          className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 w-fit"
        >
          <Users className="w-4 h-4" /> Manage Pharmacy Staff
        </Link>
      </div>

      {error && <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-700 text-sm font-bold">{error}</div>}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
              tab === t.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-night-card border border-black/5 dark:border-white/5 text-gray-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardStatCard title="Total Sales" value={`₹${(s.totalSales || 0).toFixed(2)}`} icon={DollarSign} tone="emerald" />
            <DashboardStatCard title="Today's Revenue" value={`₹${(s.todaysRevenue || 0).toFixed(2)}`} icon={DollarSign} tone="blue" />
            <DashboardStatCard title="Catalogue Items" value={s.totalMedicines || 0} icon={Pill} tone="violet" />
            <DashboardStatCard title="Total Stock Units" value={s.totalMedicineStock || 0} icon={Boxes} tone="amber" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardStatCard title="Pending Rx" value={s.pendingPrescriptions || 0} icon={ClipboardList} tone="blue" />
            <DashboardStatCard title="Low Stock Alerts" value={s.lowStockCount || 0} icon={AlertTriangle} tone="amber" />
            <DashboardStatCard title="Expiring Soon" value={s.expiringSoonCount || 0} icon={CalendarClock} tone="rose" />
            <DashboardStatCard title="Inventory Retail Value" value={`₹${(s.inventoryRetailValue || 0).toFixed(2)}`} icon={BarChart3} tone="emerald" />
          </div>
        </div>
      )}

      {tab === 'catalogue' && (
        <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
              <tr>
                <th className="p-4">Medicine</th>
                <th className="p-4">Category / Form</th>
                <th className="p-4">Price</th>
                <th className="p-4">Available Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {medicines.map((m) => (
                <tr key={m._id}>
                  <td className="p-4 font-bold">{m.name} {m.strength}</td>
                  <td className="p-4 text-xs">{m.category} &bull; {m.dosageForm}</td>
                  <td className="p-4 font-bold">₹{Number(m.unitPrice || 0).toFixed(2)}</td>
                  <td className="p-4">{m.availableStock} units</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
              <tr>
                <th className="p-4">Medicine</th>
                <th className="p-4">Batch #</th>
                <th className="p-4">Qty</th>
                <th className="p-4">Expiry</th>
                <th className="p-4">Supplier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {batches.map((b) => (
                <tr key={b._id}>
                  <td className="p-4 font-bold">{b.medicineId?.name || '—'}</td>
                  <td className="p-4">{b.batchNumber}</td>
                  <td className="p-4 font-bold">{b.quantity}</td>
                  <td className="p-4 text-xs">{new Date(b.expiryDate).toLocaleDateString()}</td>
                  <td className="p-4 text-xs">{b.supplier || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="space-y-3">
          {prescriptions.map((rx) => (
            <div key={rx._id} className="p-4 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-wrap justify-between items-center gap-2 text-sm">
              <div>
                <div className="font-bold">{rx.prescriptionCode} &mdash; {rx.patientId?.name}</div>
                <div className="text-xs text-gray-500">Dr. {rx.doctorId?.name} &bull; {rx.items?.length || 0} item(s)</div>
              </div>
              <StatusBadge status={rx.pharmacyStatus} />
            </div>
          ))}
        </div>
      )}

      {tab === 'sales' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
          <h2 className="gt-card-title flex items-center gap-2"><Receipt className="w-4 h-4" /> Pharmacy Transactions</h2>
          {bills.length === 0 ? (
            <p className="text-sm text-gray-500">No pharmacy bills yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {bills.map((b) => (
                <div key={b._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 flex justify-between items-center">
                  <div>
                    <div className="font-bold">{b.billNumber} &bull; {b.patientId?.name}</div>
                    <div className="text-gray-500">{b.paymentMethod} &bull; {new Date(b.createdAt).toLocaleDateString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">₹{Number(b.totalAmount || 0).toFixed(2)}</div>
                    <div className={b.paymentStatus === 'PAID' ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>{b.paymentStatus}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
            <h2 className="gt-card-title">Low Stock Alerts</h2>
            {(reports?.lowStockAlerts || []).length === 0 ? (
              <p className="text-sm text-gray-500">All medicines are adequately stocked.</p>
            ) : (
              reports.lowStockAlerts.map((a) => (
                <div key={a._id} className="p-3 rounded-2xl bg-amber-500/10 flex justify-between text-sm">
                  <span className="font-bold">{a.name}</span>
                  <span className="text-amber-800 dark:text-amber-300 font-bold">Stock: {a.stock} (Min: {a.threshold})</span>
                </div>
              ))
            )}
          </div>
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
            <h2 className="gt-card-title">Expiring Soon &amp; Expired Batches</h2>
            {(reports?.expiringSoonAlerts || []).concat(reports?.expiredBatches || []).length === 0 ? (
              <p className="text-sm text-gray-500">No expiring or expired batches.</p>
            ) : (
              (reports?.expiringSoonAlerts || []).concat(reports?.expiredBatches || []).map((b) => (
                <div key={b._id} className="p-3 rounded-2xl bg-rose-500/10 flex justify-between text-sm">
                  <span className="font-bold">{b.medicineId?.name} ({b.batchNumber})</span>
                  <span className="text-rose-700 dark:text-rose-300 font-bold">Exp: {new Date(b.expiryDate).toLocaleDateString()} &bull; Qty: {b.quantity}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-3">
          <h2 className="gt-card-title">Pharmacy Audit Trail</h2>
          {(reports?.auditLogs || []).slice(0, 20).map((log) => (
            <div key={log._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 text-xs flex justify-between">
              <span><strong>{log.action}</strong> ({log.entityType}) by {log.actorId?.name || log.actorRole}</span>
              <span className="text-gray-500">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
