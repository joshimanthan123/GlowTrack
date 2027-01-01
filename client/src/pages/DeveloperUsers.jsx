import React, { useState, useEffect, useMemo } from 'react';
import { developerService } from '../services/api';
import {
  SearchBar,
  FilterDropdown,
  LoadingSpinner,
  ConfirmationDialog
} from '../components/doctor/DoctorUI';
import {
  Users,
  Plus,
  Edit2,
  KeyRound,
  Trash2,
  Check,
  X,
  AlertCircle,
  Shield
} from 'lucide-react';

const ROLES = ['patient', 'doctor', 'receptionist', 'pharmacist', 'developer'];
const STATUSES = ['active', 'suspended', 'pending'];

export default function DeveloperUsers() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create / Edit Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobileNumber: '',
    password: '',
    role: 'receptionist',
    status: 'active'
  });
  const [saving, setSaving] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Confirmation Dialogs
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState('');

  const loadUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const list = await developerService.getUsers();
      setUsers(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${u.name || ''} ${u.email || ''} ${u.mobileNumber || ''} ${u.role || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, searchQuery]);

  const openCreateModal = (defaultRole = 'receptionist') => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      mobileNumber: '',
      password: '',
      role: defaultRole,
      status: 'active'
    });
    setShowFormModal(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      name: u.name || '',
      email: u.email || '',
      mobileNumber: u.mobileNumber || '',
      password: '',
      role: u.role || 'patient',
      status: u.status || 'active'
    });
    setShowFormModal(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingUser) {
        const updated = await developerService.updateUser(editingUser._id, {
          name: formData.name,
          email: formData.email,
          mobileNumber: formData.mobileNumber,
          role: formData.role,
          status: formData.status
        });
        setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
        flashSuccess(`Updated account for ${updated.name}.`);
      } else {
        const created = await developerService.createUser(formData);
        setUsers((prev) => [created, ...prev]);
        flashSuccess(`Created ${created.role} account for ${created.name}.`);
      }
      setShowFormModal(false);
    } catch (err) {
      setError(err.message || 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusToggle = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    setBusyId(statusTarget._id);
    setError('');
    try {
      await developerService.updateUserStatus(statusTarget._id, nextStatus);
      setUsers((prev) => prev.map((u) => (u._id === statusTarget._id ? { ...u, status: nextStatus } : u)));
      setStatusTarget(null);
      flashSuccess(`Account status updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setBusyId('');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) return;
    setBusyId(resetTarget._id);
    setError('');
    try {
      await developerService.resetUserPassword(resetTarget._id, newPassword);
      setResetTarget(null);
      setNewPassword('');
      flashSuccess(`Password reset for ${resetTarget.email}.`);
    } catch (err) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    setError('');
    try {
      await developerService.deleteUser(deleteTarget._id);
      setUsers((prev) => prev.filter((u) => u._id !== deleteTarget._id));
      setDeleteTarget(null);
      flashSuccess(`Deleted account ${deleteTarget.email}.`);
    } catch (err) {
      setError(err.message || 'Failed to delete user');
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading all platform users..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">User &amp; Role Management</h1>
          <p className="gt-secondary mt-1">
            Create doctor &amp; receptionist accounts, manage roles, reset passwords, and control account access.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openCreateModal('doctor')}
            className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Create Doctor
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('receptionist')}
            className="px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Create Receptionist
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <Check className="w-4 h-4" /> {success}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search by name, email, or phone..." />
        </div>
        <FilterDropdown
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: 'all', label: 'All Roles' },
            ...ROLES.map((r) => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))
          ]}
        />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            ...STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))
          ]}
        />
      </div>

      {/* Users Table */}
      <div className="rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
            <tr>
              <th className="px-5 py-3.5">User</th>
              <th className="px-5 py-3.5">Role</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5">Created</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5 dark:divide-white/5">
            {filtered.map((u) => (
              <tr key={u._id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                <td className="px-5 py-3.5">
                  <div className="font-bold">{u.name}</div>
                  <div className="text-xs text-gray-500">{u.email}</div>
                  {u.mobileNumber && <div className="text-xs text-gray-400">{u.mobileNumber}</div>}
                </td>
                <td className="px-5 py-3.5">
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                    {u.role === 'developer' && <Shield className="w-3 h-3" />}
                    {u.role}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      u.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : u.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-xs text-gray-500">
                  {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                </td>
                <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="px-2.5 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusTarget(u)}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold"
                  >
                    {u.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(u);
                      setNewPassword('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(u)}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">{editingUser ? 'Edit User Account' : 'Create User Account'}</h3>
              <button type="button" onClick={() => setShowFormModal(false)} className="p-1.5 rounded-lg hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-3">
              <div>
                <label className="gt-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="gt-input"
                />
              </div>
              <div>
                <label className="gt-label">Email</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="gt-input"
                />
              </div>
              <div>
                <label className="gt-label">Mobile Number</label>
                <input
                  type="text"
                  value={formData.mobileNumber}
                  onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                  className="gt-input"
                />
              </div>
              {!editingUser && (
                <div>
                  <label className="gt-label">Initial Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="gt-input"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="gt-label">Role</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="gt-input"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="gt-label">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="gt-input"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
                >
                  {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Reset User Password</h3>
              <button type="button" onClick={() => setResetTarget(null)} className="p-1.5 rounded-lg hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Setting a new password for <strong>{resetTarget.email}</strong>.
            </p>
            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="gt-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl bg-black/5 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === resetTarget._id}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Toggle Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(statusTarget)}
        title={statusTarget?.status === 'active' ? 'Deactivate Account?' : 'Activate Account?'}
        message={`Are you sure you want to ${
          statusTarget?.status === 'active' ? 'suspend' : 'activate'
        } ${statusTarget?.email}?`}
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        onConfirm={handleStatusToggle}
        onCancel={() => setStatusTarget(null)}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete User Account?"
        message={`This will permanently delete ${deleteTarget?.email} (${deleteTarget?.role}). This action cannot be undone.`}
        confirmLabel="Delete Account"
        tone="danger"
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
