import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { receptionistService, appointmentService } from '../services/api';
import ReceptionistDesk from './ReceptionistDesk';
import {
  Users,
  Calendar,
  Clock,
  Check,
  X,
  AlertCircle,
  Megaphone,
  Edit2,
  Search,
  Loader2,
  Stethoscope,
  UserCheck
} from 'lucide-react';

export default function ReceptionistDashboard({ activeTab: initialTab = 'stats' }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    patients: 0,
    activeDoctors: 0,
    pendingDoctors: 0,
    appointments: 0,
    products: 0
  });

  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Notice Broadcast State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState('Announcement');
  const [broadcastStatus, setBroadcastStatus] = useState('');

  // Edit Patient Modal State (no role editing allowed for Receptionist)
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editGender, setEditGender] = useState('Female');
  const [editStatus, setEditStatus] = useState('active');
  const [savingUser, setSavingUser] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [statData, docsList, patientsList] = await Promise.all([
        receptionistService.getStats().catch(() => ({})),
        receptionistService.getDoctors().catch(() => []),
        receptionistService.getPatients().catch(() => [])
      ]);
      if (statData) setStats((prev) => ({ ...prev, ...statData }));
      setDoctors(Array.isArray(docsList) ? docsList : []);
      setPatients(Array.isArray(patientsList) ? patientsList : []);
    } catch (err) {
      setError(err.message || 'Unable to load receptionist data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const handlePatientStatusToggle = async (patient) => {
    const nextStatus = patient.status === 'active' ? 'suspended' : 'active';
    try {
      await receptionistService.updatePatientStatus(patient._id, nextStatus);
      setPatients((prev) => prev.map((p) => (p._id === patient._id ? { ...p, status: nextStatus } : p)));
      flashSuccess(`Patient "${patient.name}" status updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.message || 'Failed to update patient status');
    }
  };

  const openEditPatient = (patient) => {
    setEditingUserId(patient._id);
    setEditName(patient.name || '');
    setEditEmail(patient.email || '');
    setEditMobile(patient.mobileNumber || '');
    setEditAge(patient.age || '');
    setEditGender(patient.gender || 'Female');
    setEditStatus(patient.status || 'active');
    setShowEditModal(true);
  };

  const handleSavePatient = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    setError('');
    try {
      const res = await receptionistService.editUser(editingUserId, {
        name: editName,
        email: editEmail,
        mobileNumber: editMobile,
        age: editAge,
        gender: editGender,
        status: editStatus
      });
      const updated = res.user || res;
      setPatients((prev) => prev.map((p) => (p._id === editingUserId ? { ...p, ...updated } : p)));
      setShowEditModal(false);
      flashSuccess('Patient details updated.');
    } catch (err) {
      setError(err.message || 'Failed to update patient');
    } finally {
      setSavingUser(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTitle || !broadcastMessage) return;
    try {
      await receptionistService.broadcastNotice({
        title: broadcastTitle,
        message: broadcastMessage,
        type: broadcastType
      });
      setBroadcastTitle('');
      setBroadcastMessage('');
      setBroadcastStatus('Notice broadcasted to clinic users.');
      setTimeout(() => setBroadcastStatus(''), 3500);
    } catch (err) {
      setError(err.message || 'Failed to send broadcast');
    }
  };

  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patients;
    const q = searchQuery.toLowerCase();
    return patients.filter((p) =>
      `${p.name || ''} ${p.email || ''} ${p.mobileNumber || ''}`.toLowerCase().includes(q)
    );
  }, [patients, searchQuery]);

  const filteredDoctors = useMemo(() => {
    if (!searchQuery.trim()) return doctors;
    const q = searchQuery.toLowerCase();
    return doctors.filter((d) => `${d.name || ''} ${d.email || ''}`.toLowerCase().includes(q));
  }, [doctors, searchQuery]);

  if (loading && activeTab !== 'stats') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-day-primary dark:text-night-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Receptionist Dashboard</h1>
          <p className="gt-secondary mt-1">
            Manage patient registrations, appointment queues, doctor schedules, and clinic payments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/receptionist/appointments"
            className="px-4 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" /> Appointments & Payments
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Operational KPI Cards */}
      {activeTab === 'stats' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">Registered Patients</span>
                <Users className="w-5 h-5 text-violet-600" />
              </div>
              <div className="text-3xl font-black mt-2">{stats.patients || 0}</div>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">Active Doctors</span>
                <Stethoscope className="w-5 h-5 text-indigo-600" />
              </div>
              <div className="text-3xl font-black mt-2">{stats.activeDoctors || 0}</div>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">Active Appointments</span>
                <Calendar className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="text-3xl font-black mt-2">{stats.appointments || 0}</div>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">Clinic Products</span>
                <UserCheck className="w-5 h-5 text-amber-600" />
              </div>
              <div className="text-3xl font-black mt-2">{stats.products || 0}</div>
            </div>
          </div>

          {/* Integrated Front-Desk Queue, Walk-in Registration & Booking */}
          <ReceptionistDesk />

          {/* Clinic Notice Broadcast */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-violet-600" />
              <h2 className="text-lg font-extrabold">Patient &amp; Clinic Coordination Notice</h2>
            </div>
            {broadcastStatus && (
              <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-700 text-xs font-bold">
                {broadcastStatus}
              </div>
            )}
            <form onSubmit={handleBroadcast} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Notice title..."
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                className="gt-input"
              />
              <input
                type="text"
                required
                placeholder="Announcement message..."
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                className="gt-input md:col-span-2"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold"
              >
                Send Notice
              </button>
            </form>
          </div>
        </>
      )}

      {/* Doctor Schedules & Availability Tab */}
      {activeTab === 'doctors' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-4 top-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search doctors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="gt-input pl-10"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDoctors.map((doc) => (
              <div
                key={doc._id}
                className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base">{doc.name}</h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400">{doc.email}</p>
                    {doc.mobileNumber && <p className="text-xs text-gray-500 mt-0.5">{doc.mobileNumber}</p>}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      doc.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
                <div className="text-xs text-gray-600 dark:text-slate-300 space-y-1">
                  <div>
                    <strong>Consultation Fee:</strong> ₹{doc.consultationFee ?? 50}
                  </div>
                  <div>
                    <strong>Available Days:</strong>{' '}
                    {(doc.availableDays || []).join(', ') || 'Not configured'}
                  </div>
                  <div>
                    <strong>Slots:</strong> {(doc.availableSlots || []).join(', ') || 'Not configured'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Patient Directory Tab */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-4 top-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search patients by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="gt-input pl-10"
            />
          </div>

          <div className="rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Age / Gender</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {filteredPatients.map((patient) => (
                  <tr key={patient._id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5 font-semibold">{patient.name}</td>
                    <td className="px-5 py-3.5 text-xs text-gray-600 dark:text-slate-300">
                      <div>{patient.email}</div>
                      <div>{patient.mobileNumber || '—'}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {patient.age || '—'} / {patient.gender || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          patient.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {patient.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditPatient(patient)}
                        className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePatientStatusToggle(patient)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold"
                      >
                        {patient.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Patient Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Edit Patient Information</h3>
              <button type="button" onClick={() => setShowEditModal(false)} className="p-1.5 rounded-lg hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePatient} className="space-y-3">
              <div>
                <label className="gt-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="gt-input"
                />
              </div>
              <div>
                <label className="gt-label">Email</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="gt-input"
                />
              </div>
              <div>
                <label className="gt-label">Mobile Number</label>
                <input
                  type="text"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="gt-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="gt-label">Age</label>
                  <input
                    type="number"
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value)}
                    className="gt-input"
                  />
                </div>
                <div>
                  <label className="gt-label">Gender</label>
                  <select value={editGender} onChange={(e) => setEditGender(e.target.value)} className="gt-input">
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl bg-black/5 dark:bg-white/5 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold"
                >
                  {savingUser ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
