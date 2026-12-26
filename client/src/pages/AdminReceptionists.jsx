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
import {
  UserCheck,
  Users,
  CheckCircle2,
  UserX,
  Clock,
  Plus,
  Edit2,
  KeyRound,
  Eye,
  X,
  Loader2,
  AlertCircle
} from 'lucide-react';

export default function AdminReceptionists() {
  const [loading, setLoading] = useState(true);
  const [receptionists, setReceptionists] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add / Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTarget, setEditingTarget] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobileNumber: '',
    password: '',
    profileImage: '',
    status: 'active'
  });
  const [saving, setSaving] = useState(false);

  // View Modal
  const [viewTarget, setViewTarget] = useState(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Status Toggle Confirmation
  const [statusTarget, setStatusTarget] = useState(null);
  const [updatingId, setUpdatingId] = useState('');

  const loadReceptionists = async () => {
    try {
      setLoading(true);
      setError('');
      const list = await adminService.getReceptionists();
      setReceptionists(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Unable to load receptionists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceptionists();
  }, []);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const metrics = useMemo(() => {
    const total = receptionists.length;
    const active = receptionists.filter((r) => r.status === 'active').length;
    const inactive = receptionists.filter((r) => r.status !== 'active').length;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = receptionists.filter((r) => new Date(r.createdAt).getTime() >= sevenDaysAgo).length;
    return { total, active, inactive, recent };
  }, [receptionists]);

  const filtered = useMemo(() => {
    return receptionists.filter((r) => {
      if (statusFilter === 'active' && r.status !== 'active') return false;
      if (statusFilter === 'inactive' && r.status === 'active') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${r.name || ''} ${r.email || ''} ${r.mobileNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [receptionists, statusFilter, searchQuery]);

  const openAddModal = () => {
    setEditingTarget(null);
    setFormData({
      name: '',
      email: '',
      mobileNumber: '',
      password: '',
      profileImage: '',
      status: 'active'
    });
    setShowFormModal(true);
  };

  const openEditModal = (rec) => {
    setEditingTarget(rec);
    setFormData({
      name: rec.name || '',
      email: rec.email || '',
      mobileNumber: rec.mobileNumber || '',
      password: '',
      profileImage: rec.profileImage || '',
      status: rec.status === 'suspended' ? 'suspended' : 'active'
    });
    setShowFormModal(true);
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editingTarget) {
        const updated = await adminService.updateReceptionist(editingTarget._id, {
          name: formData.name,
          email: formData.email,
          mobileNumber: formData.mobileNumber,
          profileImage: formData.profileImage,
          status: formData.status
        });
        setReceptionists((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
        flashSuccess('Receptionist details updated.');
      } else {
        const created = await adminService.createReceptionist(formData);
        setReceptionists((prev) => [created, ...prev]);
        flashSuccess(`Receptionist "${created.name}" added.`);
      }
      setShowFormModal(false);
    } catch (err) {
      setError(err.message || 'Failed to save receptionist');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmStatusToggle = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    setUpdatingId(statusTarget._id);
    setError('');
    try {
      await adminService.updateReceptionistStatus(statusTarget._id, nextStatus);
      setReceptionists((prev) =>
        prev.map((r) => (r._id === statusTarget._id ? { ...r, status: nextStatus } : r))
      );
      setStatusTarget(null);
      flashSuccess(`Account ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      setError(err.message || 'Failed to update account status');
    } finally {
      setUpdatingId('');
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget || newPassword.length < 6) return;
    setUpdatingId(resetTarget._id);
    setError('');
    try {
      await adminService.resetReceptionistPassword(resetTarget._id, newPassword);
      setResetTarget(null);
      setNewPassword('');
      flashSuccess('Password reset successfully.');
    } catch (err) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setUpdatingId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading receptionist accounts..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Receptionist Management</h1>
          <p className="gt-secondary mt-1">
            Add, edit, activate, or reset passwords for front-desk receptionists inside your clinic.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-5 py-3 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-sm font-bold shadow flex items-center gap-2 w-fit"
        >
          <Plus className="w-4 h-4" />
          Add Receptionist
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardStatCard title="Total Receptionists" value={metrics.total} icon={Users} tone="violet" />
        <DashboardStatCard title="Active" value={metrics.active} icon={UserCheck} tone="emerald" />
        <DashboardStatCard title="Inactive" value={metrics.inactive} icon={UserX} tone="rose" />
        <DashboardStatCard title="Added (7 Days)" value={metrics.recent} icon={Clock} tone="blue" />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search by name, email, or phone..."
          className="flex-1"
        />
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

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No receptionists found"
          description="Click 'Add Receptionist' to create a front-desk staff account."
        />
      ) : (
        <div className="rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                <tr>
                  <th className="p-4">Receptionist</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Date Created</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {filtered.map((rec) => {
                  const isActive = rec.status === 'active';
                  return (
                    <tr key={rec._id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {rec.profileImage ? (
                            <img
                              src={rec.profileImage}
                              alt={rec.name}
                              className="w-9 h-9 rounded-full object-cover border border-black/10"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                              {(rec.name || 'R').charAt(0)}
                            </div>
                          )}
                          <span className="font-bold text-day-text dark:text-night-text">{rec.name}</span>
                        </div>
                      </td>
                      <td className="p-4 text-gray-600 dark:text-slate-300">{rec.email}</td>
                      <td className="p-4 text-gray-600 dark:text-slate-300">{rec.mobileNumber || '—'}</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-gray-500 dark:text-slate-400">
                        {rec.createdAt ? new Date(rec.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewTarget(rec)}
                            title="View details"
                            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 text-gray-600 dark:text-slate-300"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            title="Edit receptionist"
                            className="p-2 rounded-xl hover:bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(rec);
                              setNewPassword('');
                            }}
                            title="Reset password"
                            className="p-2 rounded-xl hover:bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusTarget(rec)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                              isActive
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20'
                                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                            }`}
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

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleSaveForm}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 space-y-4 animate-fade-in-up"
          >
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
              <h3 className="text-lg font-bold font-poppins">
                {editingTarget ? 'Edit Receptionist' : 'Add Receptionist'}
              </h3>
              <button type="button" onClick={() => setShowFormModal(false)} className="p-1.5 rounded-xl hover:bg-black/5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="gt-label text-xs">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="gt-input text-sm"
                />
              </div>
              <div>
                <label className="gt-label text-xs">Email *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="gt-input text-sm"
                />
              </div>
              <div>
                <label className="gt-label text-xs">Phone Number</label>
                <input
                  type="tel"
                  value={formData.mobileNumber}
                  onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                  className="gt-input text-sm"
                />
              </div>
              <div>
                <label className="gt-label text-xs">Account Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="gt-input text-sm"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Inactive</option>
                </select>
              </div>
              {!editingTarget && (
                <div className="sm:col-span-2">
                  <label className="gt-label text-xs">Initial Password (min 6 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="gt-input text-sm"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="gt-label text-xs">Profile Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={formData.profileImage}
                  onChange={(e) => setFormData({ ...formData, profileImage: e.target.value })}
                  className="gt-input text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="px-4 py-2 rounded-xl border border-black/10 dark:border-white/15 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingTarget ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Modal */}
      {viewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
              <h3 className="text-lg font-bold font-poppins">Receptionist Details</h3>
              <button type="button" onClick={() => setViewTarget(null)} className="p-1.5 rounded-xl hover:bg-black/5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div><span className="text-gray-500">Name:</span> <strong>{viewTarget.name}</strong></div>
              <div><span className="text-gray-500">Email:</span> <strong>{viewTarget.email}</strong></div>
              <div><span className="text-gray-500">Phone:</span> <strong>{viewTarget.mobileNumber || '—'}</strong></div>
              <div><span className="text-gray-500">Role:</span> <strong className="uppercase">{viewTarget.role}</strong></div>
              <div><span className="text-gray-500">Status:</span> <strong>{viewTarget.status === 'active' ? 'Active' : 'Inactive'}</strong></div>
              <div><span className="text-gray-500">Created:</span> <strong>{new Date(viewTarget.createdAt).toLocaleString()}</strong></div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      <ConfirmationDialog
        open={Boolean(resetTarget)}
        title="Reset Receptionist Password"
        message={`Set a new password for ${resetTarget?.name || 'this receptionist'}.`}
        confirmLabel="Reset Password"
        tone="primary"
        loading={updatingId === resetTarget?._id}
        onConfirm={handleResetPassword}
        onCancel={() => setResetTarget(null)}
      >
        <input
          type="password"
          minLength={6}
          placeholder="New password (min 6 characters)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="gt-input text-sm"
        />
      </ConfirmationDialog>

      {/* Activate / Deactivate Confirmation */}
      <ConfirmationDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.status === 'active' ? 'Deactivate Receptionist?' : 'Activate Receptionist?'}
        message={`Are you sure you want to ${statusTarget?.status === 'active' ? 'deactivate' : 'activate'} ${statusTarget?.name || 'this account'}?`}
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        tone={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        loading={updatingId === statusTarget?._id}
        onConfirm={handleConfirmStatusToggle}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
