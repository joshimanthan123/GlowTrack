import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../services/api';
import {
  DashboardStatCard,
  SearchBar,
  FilterDropdown,
  LoadingSpinner,
  EmptyState,
  ConfirmationDialog
} from '../components/doctor/DoctorUI';
import { Pill, Users, UserCheck, UserX, Plus, Edit2, KeyRound, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function AdminPharmacists() {
  const [loading, setLoading] = useState(true);
  const [pharmacists, setPharmacists] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTarget, setEditingTarget] = useState(null);
  const [formData, setFormData] = useState({ name: '', email: '', mobileNumber: '', password: '', status: 'active' });
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [statusTarget, setStatusTarget] = useState(null);
  const [updatingId, setUpdatingId] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const list = await adminService.getPharmacists();
      setPharmacists(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Unable to load pharmacists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const filtered = useMemo(() => {
    return pharmacists.filter((p) => {
      if (statusFilter === 'active' && p.status !== 'active') return false;
      if (statusFilter === 'inactive' && p.status === 'active') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return `${p.name || ''} ${p.email || ''} ${p.mobileNumber || ''}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [pharmacists, statusFilter, searchQuery]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingTarget) {
        const updated = await adminService.updatePharmacist(editingTarget._id, formData);
        setPharmacists((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        flashSuccess('Pharmacist updated.');
      } else {
        const created = await adminService.createPharmacist(formData);
        setPharmacists((prev) => [created, ...prev]);
        flashSuccess(`Pharmacist "${created.name}" added.`);
      }
      setShowFormModal(false);
    } catch (err) {
      setError(err.message || 'Failed to save pharmacist');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusToggle = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    setUpdatingId(statusTarget._id);
    try {
      await adminService.updatePharmacistStatus(statusTarget._id, nextStatus);
      setPharmacists((prev) => prev.map((p) => (p._id === statusTarget._id ? { ...p, status: nextStatus } : p)));
      setStatusTarget(null);
      flashSuccess(`Account ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setUpdatingId('');
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget || newPassword.length < 6) return;
    setUpdatingId(resetTarget._id);
    try {
      await adminService.resetPharmacistPassword(resetTarget._id, newPassword);
      setResetTarget(null);
      setNewPassword('');
      flashSuccess('Password reset successfully.');
    } catch (err) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setUpdatingId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading pharmacist accounts..." />;

  const activeCount = pharmacists.filter((p) => p.status === 'active').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Pharmacist Management</h1>
          <p className="gt-secondary mt-1">Create and manage clinic pharmacist accounts.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingTarget(null);
            setFormData({ name: '', email: '', mobileNumber: '', password: '', status: 'active' });
            setShowFormModal(true);
          }}
          className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow flex items-center gap-2 w-fit"
        >
          <Plus className="w-4 h-4" />
          Add Pharmacist
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {success}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <DashboardStatCard title="Total Pharmacists" value={pharmacists.length} icon={Users} tone="violet" />
        <DashboardStatCard title="Active" value={activeCount} icon={UserCheck} tone="emerald" />
        <DashboardStatCard title="Inactive" value={pharmacists.length - activeCount} icon={UserX} tone="rose" />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search pharmacist..." className="flex-1" />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'active', label: 'Active Only' },
            { value: 'inactive', label: 'Inactive Only' }
          ]}
          className="sm:w-52"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Pill} title="No pharmacists found" description="Add a pharmacist account to enable clinic pharmacy operations." />
      ) : (
        <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500 dark:text-slate-400">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {filtered.map((ph) => {
                  const isActive = ph.status === 'active';
                  return (
                    <tr key={ph._id}>
                      <td className="p-4 font-bold">{ph.name}</td>
                      <td className="p-4 text-gray-600 dark:text-slate-300">{ph.email}</td>
                      <td className="p-4 text-gray-600 dark:text-slate-300">{ph.mobileNumber || '—'}</td>
                      <td className="p-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${isActive ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'}`}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTarget(ph);
                              setFormData({ name: ph.name, email: ph.email, mobileNumber: ph.mobileNumber || '', password: '', status: ph.status });
                              setShowFormModal(true);
                            }}
                            className="p-2 rounded-xl hover:bg-blue-500/10 text-blue-600"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => { setResetTarget(ph); setNewPassword(''); }}
                            className="p-2 rounded-xl hover:bg-amber-500/10 text-amber-600"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusTarget(ph)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${isActive ? 'bg-rose-500/10 text-rose-700' : 'bg-emerald-500/10 text-emerald-700'}`}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h3 className="text-lg font-bold font-poppins">{editingTarget ? 'Edit Pharmacist' : 'Add Pharmacist'}</h3>
              <button type="button" onClick={() => setShowFormModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="gt-label text-xs">Full Name *</label>
              <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Email *</label>
              <input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Phone</label>
              <input type="tel" value={formData.mobileNumber} onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })} className="gt-input text-sm" />
            </div>
            {!editingTarget && (
              <div>
                <label className="gt-label text-xs">Initial Password *</label>
                <input type="password" required minLength={6} value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className="gt-input text-sm" />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowFormModal(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5">
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(resetTarget)}
        title="Reset Pharmacist Password"
        message={`Enter a new password for ${resetTarget?.name}.`}
        confirmLabel="Reset Password"
        tone="primary"
        loading={updatingId === resetTarget?._id}
        onConfirm={handleResetPassword}
        onCancel={() => setResetTarget(null)}
      >
        <input type="password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 6 characters" className="gt-input text-sm" />
      </ConfirmationDialog>

      <ConfirmationDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.status === 'active' ? 'Deactivate Pharmacist?' : 'Activate Pharmacist?'}
        message={`Confirm status change for ${statusTarget?.name}.`}
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        loading={updatingId === statusTarget?._id}
        onConfirm={handleStatusToggle}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
