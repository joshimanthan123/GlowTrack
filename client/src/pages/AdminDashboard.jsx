import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { adminService, appointmentService } from '../services/api';
import { 
  Users, 
  Calendar, 
  Clock, 
  Check, 
  X, 
  AlertCircle, 
  Plus, 
  Megaphone, 
  Activity, 
  Trash2, 
  Edit2, 
  Printer, 
  Search, 
  Loader2,
  Lock,
  Smartphone,
  ShieldCheck,
  UserCheck
} from 'lucide-react';

const timeSlots = ["09:00 AM", "10:30 AM", "11:30 AM", "02:00 PM", "03:30 PM", "05:00 PM"];

export default function AdminDashboard({ activeTab: initialTab = 'stats' }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  
  // Dashboard counts
  const [stats, setStats] = useState({
    patients: 0,
    activeDoctors: 0,
    pendingDoctors: 0,
    appointments: 0,
    products: 0
  });

  // Data lists
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [allAppointments, setAllAppointments] = useState([]);

  // Search filter query
  const [searchQuery, setSearchQuery] = useState('');

  // Notice Broadcast State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState('Announcement');
  const [broadcastStatus, setBroadcastStatus] = useState('');

  // Clinic Settings State
  const [clinicSettings, setClinicSettings] = useState({
    clinicName: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
    gstin: '',
    workingHours: '',
    paymentDeadlineHours: 24,
    cancellationWindowHours: 12,
    cancellationPolicyText: '',
    emailNotificationsEnabled: true,
    whatsappNotificationsEnabled: true
  });
  const [savingClinicSettings, setSavingClinicSettings] = useState(false);
  const [clinicSettingsStatus, setClinicSettingsStatus] = useState('');

  // Email Diagnostics & Logs State
  const [emailStatus, setEmailStatus] = useState(null);
  const [emailLogs, setEmailLogs] = useState([]);
  const [emailLogFilter, setEmailLogFilter] = useState('all');
  const [testEmailRecipient, setTestEmailRecipient] = useState('');
  const [emailActionMessage, setEmailActionMessage] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState('');

  // Edit User Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editGender, setEditGender] = useState('Male');
  const [editRole, setEditRole] = useState('patient');
  const [editStatus, setEditStatus] = useState('active');
  const [savingUser, setSavingUser] = useState(false);

  // Reschedule Form State
  const [reschedId, setReschedId] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState(timeSlots[0]);
  const [updatingApptId, setUpdatingApptId] = useState('');

  const loadStats = async () => {
    try {
      const data = await adminService.getAdminStats();
      setStats(data);
    } catch (e) {
      console.error('Error loading admin stats:', e);
    }
  };

  const loadAllData = async () => {
    try {
      setLoading(true);
      await loadStats();

      // Fetch lists
      const [docsList, patientsList, apptsList, clinicData, emailStat, logsList] = await Promise.all([
        adminService.getDoctors().catch(() => []),
        adminService.getPatients().catch(() => []),
        adminService.getAllAppointments().catch(() => []),
        adminService.getClinicSettings().catch(() => null),
        adminService.getEmailStatus().catch(() => null),
        adminService.getEmailLogs(emailLogFilter, 30).catch(() => [])
      ]);

      setDoctors(docsList);
      setPatients(patientsList);
      setAllAppointments(apptsList);
      if (clinicData) setClinicSettings(clinicData);
      if (emailStat) setEmailStatus(emailStat);
      if (Array.isArray(logsList)) setEmailLogs(logsList);
    } catch (err) {
      console.error('Error loading administrator databases:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    loadAllData();
  }, [activeTab]);

  const refreshEmailDiagnostics = async (filter = emailLogFilter) => {
    try {
      const [stat, logs] = await Promise.all([
        adminService.getEmailStatus().catch(() => null),
        adminService.getEmailLogs(filter, 30).catch(() => [])
      ]);
      if (stat) setEmailStatus(stat);
      if (Array.isArray(logs)) setEmailLogs(logs);
    } catch (err) {
      console.error('Error refreshing email diagnostics:', err);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setEmailActionMessage('');
    try {
      const res = await adminService.sendTestEmail(testEmailRecipient.trim() || undefined);
      setEmailActionMessage(res.message || 'Test email sent.');
      await refreshEmailDiagnostics();
    } catch (err) {
      setEmailActionMessage(`Test email failed: ${err.message}`);
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleRetryEmail = async (logId) => {
    setRetryingLogId(logId);
    setEmailActionMessage('');
    try {
      const res = await adminService.retryEmailLog(logId);
      setEmailActionMessage(res.message || 'Retry completed.');
      await refreshEmailDiagnostics();
    } catch (err) {
      setEmailActionMessage(`Retry failed: ${err.message}`);
    } finally {
      setRetryingLogId('');
    }
  };

  const handleUpdateDoctorStatus = async (id, status) => {
    try {
      await adminService.updateDoctorStatus(id, status);
      setDoctors(doctors.map(d => d._id === id ? { ...d, status } : d));
      loadStats();
    } catch (err) {
      console.error('Error updating doctor status:', err);
    }
  };

  const handleTogglePatientStatus = async (user) => {
    try {
      const targetStatus = user.status === 'active' ? 'suspended' : 'active';
      await adminService.updatePatientStatus(user._id, targetStatus);
      setPatients(patients.map(p => p._id === user._id ? { ...p, status: targetStatus } : p));
      loadStats();
    } catch (err) {
      console.error('Error toggling patient status:', err);
    }
  };

  const handleDeleteUser = async (id, role) => {
    if (!window.confirm('WARNING: Are you sure you want to permanently delete this user account? All clinical logs and Routines associated will be wiped.')) return;
    try {
      await adminService.deleteUser(id);
      if (role === 'doctor') {
        setDoctors(doctors.filter(d => d._id !== id));
      } else {
        setPatients(patients.filter(p => p._id !== id));
      }
      loadStats();
    } catch (error) {
      console.error('Error deleting user profile:', error);
    }
  };

  const handleOpenEdit = (user) => {
    setEditingUserId(user._id);
    setEditName(user.name || '');
    setEditEmail(user.email || '');
    setEditMobile(user.mobileNumber || '');
    setEditAge(user.age || '');
    setEditGender(user.gender || 'Male');
    setEditRole(user.role || 'patient');
    setEditStatus(user.status || 'active');
    setShowEditModal(true);
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      const payload = {
        name: editName,
        email: editEmail,
        mobileNumber: editMobile,
        age: editAge ? Number(editAge) : undefined,
        gender: editGender,
        role: editRole,
        status: editStatus
      };

      await adminService.editUser(editingUserId, payload);
      setShowEditModal(false);
      loadAllData();
    } catch (err) {
      console.error('Error saving user profile edits:', err);
    } finally {
      setSavingUser(false);
    }
  };

  const handleUpdateApptStatus = async (id, status, fields = {}) => {
    try {
      setUpdatingApptId(id);
      await appointmentService.updateAppointment(id, { status, ...fields });
      setAllAppointments(allAppointments.map(a => 
        a._id === id ? { ...a, status, ...fields } : a
      ));
      setReschedId('');
      loadStats();
    } catch (error) {
      console.error('Error updating appointment:', error);
    } finally {
      setUpdatingApptId(false);
    }
  };

  const handleBroadcastSubmit = async (e) => {
    e.preventDefault();
    if (!broadcastTitle || !broadcastMessage) return;

    setBroadcastStatus('sending');
    try {
      await adminService.broadcastNotice({
        title: broadcastTitle,
        message: broadcastMessage,
        type: broadcastType
      });
      setBroadcastStatus('success');
      setBroadcastTitle('');
      setBroadcastMessage('');
      setTimeout(() => setBroadcastStatus(''), 2000);
    } catch (err) {
      console.error('Broadcast failed:', err);
      setBroadcastStatus('error');
      setTimeout(() => setBroadcastStatus(''), 3000);
    }
  };

  const handlePrintReport = () => {
    const printWindow = window.open('', '_blank');
    const tableRows = allAppointments.map(a => `
      <tr>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">${a.patientId?.name || 'Patient'}</td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">${a.doctorId?.name || 'Doctor'}</td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">${a.date}</td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">${a.time}</td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB; text-transform:uppercase; font-weight:bold; color:${
          a.status === 'completed' ? '#10B981' : a.status === 'pending' ? '#F59E0B' : '#EF4444'
        }">${a.status}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>GlowTrack Platform Schedule Report</title>
          <style>
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #374151; }
            h2 { text-align: center; border-bottom: 2px solid #A78BFA; padding-bottom: 10px; }
            .meta { margin: 20px 0; font-size: 14px; display: flex; justify-content: space-between; }
            table { w-full; width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th { text-align: left; background: #F3F4F6; padding: 10px; border-bottom: 2px solid #E5E7EB; }
          </style>
        </head>
        <body>
          <h2>GLOWTRACK SCHEDULING MONITOR REPORT</h2>
          <div class="meta">
            <div><strong>Report Type:</strong> Platform Consultation Audit<br/><strong>Total Slots:</strong> ${allAppointments.length}</div>
            <div><strong>Printed On:</strong> ${new Date().toLocaleDateString()}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Patient Name</th>
                <th>Doctor</th>
                <th>Scheduled Date</th>
                <th>Time Slot</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows || '<tr><td colspan="5" style="text-align:center; padding:20px;">No appointments log registered.</td></tr>'}
            </tbody>
          </table>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Directory filter
  const filteredUsers = [...patients, ...doctors].filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Admin Desk</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Approve practitioners, manage credentials, monitor appointments, and publish broadcast notices</p>
        </div>

        {activeTab === 'appointments' && (
          <button
            onClick={handlePrintReport}
            className="px-4 py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 text-white text-[15px] font-bold shadow flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4" />
            Print Schedule Report
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex p-1 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/10 dark:border-white/10 max-w-3xl text-sm font-bold overflow-x-auto gap-1">
        <button
          onClick={() => { setActiveTab('stats'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'stats' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          Analytics
        </button>
        <button
          onClick={() => { setActiveTab('doctors'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'doctors' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          Doctor Queue ({stats.pendingDoctors})
        </button>
        <button
          onClick={() => { setActiveTab('users'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'users' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          User Management
        </button>
        <button
          onClick={() => { setActiveTab('appointments'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'appointments' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          Appointment Monitor
        </button>
        <button
          onClick={() => { setActiveTab('broadcast'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'broadcast' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          Broadcast
        </button>
        <button
          onClick={() => { setActiveTab('clinic'); setSearchQuery(''); }}
          className={`px-4 py-3 rounded-xl transition-all whitespace-nowrap ${activeTab === 'clinic' ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'}`}
        >
          Clinic Settings
        </button>
      </div>

      {loading ? (
        <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Assembling platform panels...</div>
      ) : (
        <>
          {/* Tab 1: Stats & Analytics */}
          {activeTab === 'stats' && (
            <div className="space-y-8">
              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
                <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Total Patients</div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 font-poppins text-day-text dark:text-night-text">{stats.patients}</div>
                </div>
                <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Active Doctors</div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 font-poppins text-emerald-700 dark:text-emerald-400">{stats.activeDoctors}</div>
                </div>
                <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Pending Approvals</div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 font-poppins text-amber-700 dark:text-amber-400">{stats.pendingDoctors}</div>
                </div>
                <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Consultations</div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 font-poppins text-day-text dark:text-night-text">{stats.appointments}</div>
                </div>
                <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Global Catalog</div>
                  <div className="text-2xl sm:text-3xl font-black mt-1 font-poppins text-indigo-700 dark:text-indigo-400">{stats.products}</div>
                </div>
              </div>

              {/* Product Registry Link */}
              <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base sm:text-lg font-bold text-day-text dark:text-night-text">Product Registry Catalog</h4>
                    <p className="text-sm text-gray-600 dark:text-slate-300">
                      Configure cleansers, moisturizers, serums, and sunscreen to avoid patients typing details manually.
                    </p>
                  </div>
                </div>
                <Link 
                  to="/admin/products"
                  className="px-5 py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 text-white text-[15px] font-bold shadow-sm whitespace-nowrap self-start sm:self-auto"
                >
                  Manage Catalog
                </Link>
              </div>
            </div>
          )}

          {/* Tab 2: Doctor Approval Queue */}
          {activeTab === 'doctors' && (
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Doctor Qualifications Approval Queue</h2>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm font-semibold text-day-text dark:text-night-text">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                      <th className="py-3">Name</th>
                      <th className="py-3">Specialization</th>
                      <th className="py-3">License Info</th>
                      <th className="py-3">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10 dark:divide-white/10">
                    {doctors.map(doc => (
                      <tr key={doc._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3.5 font-bold flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-day-primary/20 flex items-center justify-center font-black uppercase text-xs text-violet-700 dark:text-night-primary shrink-0">
                            {doc.name.charAt(0)}
                          </div>
                          <span className="text-[15px]">{doc.name}</span>
                        </td>
                        <td className="py-3.5">{doc.skinConcerns?.[0] || 'Dermatologist'}</td>
                        <td className="py-3.5 text-gray-600 dark:text-slate-300">{doc.allergies?.[0] || 'LIC-92756-IND'}</td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase border ${
                            doc.status === 'active' 
                              ? 'border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10' 
                              : 'border-amber-500/30 text-amber-800 dark:text-amber-300 bg-amber-500/10'
                          }`}>
                            {doc.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-right space-x-1.5">
                          {doc.status === 'pending' ? (
                            <>
                              <button 
                                onClick={() => handleUpdateDoctorStatus(doc._id, 'active')}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                              >
                                Approve
                              </button>
                              <button 
                                onClick={() => handleUpdateDoctorStatus(doc._id, 'suspended')}
                                className="px-3.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-500/25 transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <button 
                              onClick={() => handleUpdateDoctorStatus(doc._id, doc.status === 'active' ? 'suspended' : 'active')}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                doc.status === 'active' 
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25' 
                                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25'
                              }`}
                            >
                              {doc.status === 'active' ? 'Deactivate' : 'Approve'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: User Management Directory (View, Search, Edit, Suspend, Delete) */}
          {activeTab === 'users' && (
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">User Directory</h2>
                
                {/* Search query */}
                <div className="relative max-w-xs w-full">
                  <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-600 dark:text-slate-300" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, or role..."
                    className="gt-input pl-10 pr-4 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm font-semibold text-day-text dark:text-night-text">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                      <th className="py-3">User</th>
                      <th className="py-3">Role</th>
                      <th className="py-3">Contact info</th>
                      <th className="py-3">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10 dark:divide-white/10">
                    {filteredUsers.map(user => (
                      <tr key={user._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3.5 font-bold flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-day-primary/20 flex items-center justify-center font-black uppercase text-xs text-violet-700 dark:text-night-primary shrink-0">
                            {user.name.charAt(0)}
                          </div>
                          <div>
                            <div className="text-[15px]">{user.name}</div>
                            <div className="text-xs font-medium text-gray-600 dark:text-slate-300">{user.email}</div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase ${
                            user.role === 'doctor' ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' : 'bg-day-primary/15 text-violet-700 dark:text-night-primary'
                          }`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="py-3.5 text-gray-600 dark:text-slate-300">
                          {user.mobileNumber || 'No mobile logged'}
                        </td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase border ${
                            user.status === 'active' 
                              ? 'border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10' 
                              : 'border-rose-500/30 text-rose-700 dark:text-rose-300 bg-rose-500/10'
                          }`}>
                            {user.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEdit(user)}
                            className="p-2 rounded-lg text-violet-700 dark:text-night-primary hover:bg-day-primary/15 transition-colors"
                            title="Edit details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (user.role === 'doctor') {
                                handleUpdateDoctorStatus(user._id, user.status === 'active' ? 'suspended' : 'active');
                              } else {
                                handleTogglePatientStatus(user);
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded text-xs font-bold ${
                              user.status === 'active' 
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' 
                                : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {user.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user._id, user.role)}
                            className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
                            title="Delete user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan="5" className="text-center py-10 text-sm text-gray-600 dark:text-slate-300">
                          No users matching search filters found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 4: Appointment Monitor (Reschedule, Cancel, Audit logs) */}
          {activeTab === 'appointments' && (
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Schedule Logs Monitor</h2>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm font-semibold text-day-text dark:text-night-text">
                  <thead>
                    <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                      <th className="py-3">Patient</th>
                      <th className="py-3">Practitioner</th>
                      <th className="py-3">Date</th>
                      <th className="py-3">Time slot</th>
                      <th className="py-3">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10 dark:divide-white/10">
                    {allAppointments.map(appt => (
                      <tr key={appt._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="py-3.5">
                          <div className="font-bold text-[15px]">{appt.patientId?.name || 'Patient'}</div>
                          <div className="text-xs font-medium text-gray-600 dark:text-slate-300">{appt.patientId?.email}</div>
                        </td>
                        <td className="py-3.5 font-bold text-violet-700 dark:text-night-primary">{appt.doctorId?.name || 'Doctor'}</td>
                        <td className="py-3.5">{appt.date}</td>
                        <td className="py-3.5">{appt.time}</td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase border ${
                            appt.status === 'completed' 
                              ? 'border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10' 
                              : appt.status === 'accepted'
                              ? 'border-indigo-500/30 text-indigo-800 dark:text-indigo-300 bg-indigo-500/10'
                              : appt.status === 'pending'
                              ? 'border-amber-500/30 text-amber-800 dark:text-amber-300 bg-amber-500/10'
                              : 'border-rose-500/30 text-rose-700 dark:text-rose-300 bg-rose-500/10'
                          }`}>
                            {appt.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          {reschedId === appt._id ? (
                            /* Reschedule Form */
                            <form onSubmit={(e) => { e.preventDefault(); handleUpdateApptStatus(appt._id, 'pending', { date: reschedDate, time: reschedTime }); }} className="inline-flex gap-2">
                              <input 
                                type="date"
                                required
                                value={reschedDate}
                                onChange={(e) => setReschedDate(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 dark:border-white/15 bg-white dark:bg-night-bg/60 rounded text-sm text-day-text dark:text-night-text"
                              />
                              <select 
                                value={reschedTime}
                                onChange={(e) => setReschedTime(e.target.value)}
                                className="px-2.5 py-1.5 border border-gray-300 dark:border-white/15 bg-white dark:bg-night-bg/60 rounded text-sm text-day-text dark:text-night-text"
                              >
                                {timeSlots.map(s => <option key={s} value={s}>{s}</option>)}
                              </select>
                              <button type="submit" className="px-3 py-1.5 bg-day-hover text-white text-xs font-bold rounded">Save</button>
                              <button type="button" onClick={() => setReschedId('')} className="px-3 py-1.5 border border-gray-300 dark:border-white/15 rounded text-xs font-bold text-day-text dark:text-night-text">Cancel</button>
                            </form>
                          ) : (
                            <div className="space-x-1.5 whitespace-nowrap">
                              {appt.status !== 'completed' && appt.status !== 'rejected' && appt.status !== 'cancelled' && (
                                <>
                                  <button
                                    onClick={() => { setReschedId(appt._id); setReschedDate(appt.date); setReschedTime(appt.time); }}
                                    className="px-3 py-1.5 bg-day-bg dark:bg-night-bg/60 hover:bg-black/5 dark:hover:bg-white/10 border border-gray-300 dark:border-white/15 rounded-lg text-xs font-bold text-day-text dark:text-night-text"
                                  >
                                    Reschedule
                                  </button>
                                  <button
                                    onClick={() => handleUpdateApptStatus(appt._id, 'rejected')}
                                    className="px-3 py-1.5 border border-rose-500/30 hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {allAppointments.length === 0 && (
                      <tr>
                        <td colSpan="6" className="text-center py-10 text-sm text-gray-600 dark:text-slate-300">
                          No scheduled appointments found on the platform.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 5: Notices Broadcaster */}
          {activeTab === 'broadcast' && (
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 max-w-xl mx-auto space-y-6">
              <div className="flex items-center gap-3 pb-3 border-b border-black/10 dark:border-white/10">
                <Megaphone className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Publish Broadcast Notice</h2>
              </div>

              {broadcastStatus === 'success' && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold">
                  Broadcast notice published to all users successfully! ✓
                </div>
              )}
              {broadcastStatus === 'error' && (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
                  Error sending broadcast notice. Please verify parameters.
                </div>
              )}

              <form onSubmit={handleBroadcastSubmit} className="space-y-4">
                {/* Title */}
                <div className="space-y-1">
                  <label className="gt-label">Notice Title *</label>
                  <input
                    type="text"
                    required
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="System Maintenance, Skincare offer..."
                    className="gt-input py-2.5 text-[15px]"
                  />
                </div>

                {/* Announcement Type */}
                <div className="space-y-1">
                  <label className="gt-label">Broadcast Type</label>
                  <select
                    value={broadcastType}
                    onChange={(e) => setBroadcastType(e.target.value)}
                    className="gt-input py-2.5 text-[15px]"
                  >
                    <option value="Announcement">Announcement</option>
                    <option value="Notice">Notice</option>
                    <option value="Tips">Skincare Tip</option>
                    <option value="Offers">Special Offer</option>
                  </select>
                </div>

                {/* Message body */}
                <div className="space-y-1">
                  <label className="gt-label">Notice Description *</label>
                  <textarea
                    required
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="The server will undergo maintenance between 2:00 AM and 4:00 AM."
                    rows={4}
                    className="gt-input py-2.5 text-[15px]"
                  />
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={broadcastStatus === 'sending'}
                  className="w-full py-3.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary text-white dark:text-slate-900 text-base font-bold shadow flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {broadcastStatus === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4" />}
                  Broadcast to Everyone
                </button>
              </form>
            </div>
          )}

          {/* Tab 6: Single-Clinic Settings */}
          {activeTab === 'clinic' && (
            <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft space-y-6">
              <div>
                <h2 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">Single-Clinic Settings</h2>
                <p className="text-sm text-gray-600 dark:text-slate-300 mt-1">
                  Configure clinic branding, invoice details, working hours, payment deadlines, and notification channels.
                </p>
              </div>

              {clinicSettingsStatus && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold">
                  {clinicSettingsStatus}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingClinicSettings(true);
                  setClinicSettingsStatus('');
                  try {
                    const res = await adminService.updateClinicSettings(clinicSettings);
                    if (res.settings) setClinicSettings(res.settings);
                    setClinicSettingsStatus('Clinic settings saved successfully!');
                  } catch (err) {
                    setClinicSettingsStatus(err.message || 'Failed to save clinic settings');
                  } finally {
                    setSavingClinicSettings(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="gt-label">Clinic Name</label>
                    <input
                      value={clinicSettings.clinicName || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, clinicName: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Tagline</label>
                    <input
                      value={clinicSettings.tagline || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, tagline: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Clinic Email</label>
                    <input
                      type="email"
                      value={clinicSettings.email || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, email: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Contact Phone</label>
                    <input
                      value={clinicSettings.phone || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, phone: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">GSTIN / Tax ID</label>
                    <input
                      value={clinicSettings.gstin || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, gstin: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Working Hours</label>
                    <input
                      value={clinicSettings.workingHours || ''}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, workingHours: e.target.value })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Payment Deadline (Hours after approval)</label>
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={clinicSettings.paymentDeadlineHours ?? 24}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, paymentDeadlineHours: Number(e.target.value) })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">Cancellation Window (Hours before slot)</label>
                    <input
                      type="number"
                      min="0"
                      max="72"
                      value={clinicSettings.cancellationWindowHours ?? 12}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, cancellationWindowHours: Number(e.target.value) })}
                      className="gt-input py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="gt-label">Clinic Address</label>
                  <input
                    value={clinicSettings.address || ''}
                    onChange={(e) => setClinicSettings({ ...clinicSettings, address: e.target.value })}
                    className="gt-input py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="gt-label">Cancellation Policy</label>
                  <textarea
                    rows={2}
                    value={clinicSettings.cancellationPolicyText || ''}
                    onChange={(e) => setClinicSettings({ ...clinicSettings, cancellationPolicyText: e.target.value })}
                    className="gt-input py-2.5 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-6 pt-1 text-sm font-semibold">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clinicSettings.emailNotificationsEnabled !== false}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, emailNotificationsEnabled: e.target.checked })}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span>Enable SMTP Email Notifications (when configured)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clinicSettings.whatsappNotificationsEnabled !== false}
                      onChange={(e) => setClinicSettings({ ...clinicSettings, whatsappNotificationsEnabled: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>Enable WhatsApp Notifications (when configured)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingClinicSettings}
                  className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-base font-bold shadow disabled:opacity-50"
                >
                  {savingClinicSettings ? 'Saving Clinic Settings...' : 'Save Clinic Settings'}
                </button>
              </form>

              {/* Email Delivery & SMTP Diagnostics */}
              <div className="pt-6 border-t border-black/10 dark:border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">
                      Email Delivery &amp; SMTP Diagnostics
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      Local Gmail SMTP status, test dispatch, and delivery logs (credentials are never exposed).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        emailStatus?.smtpVerified
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {emailStatus?.smtpVerified
                        ? `SMTP Connected (${emailStatus.smtpUser || 'configured'})`
                        : emailStatus?.configured
                        ? 'SMTP Verification Failed'
                        : 'SMTP Not Configured'}
                    </span>
                    <button
                      type="button"
                      onClick={() => refreshEmailDiagnostics()}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                {emailActionMessage && (
                  <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-800 dark:text-blue-200 text-xs font-semibold">
                    {emailActionMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    placeholder="Test recipient email (optional, defaults to EMAIL_USER)"
                    value={testEmailRecipient}
                    onChange={(e) => setTestEmailRecipient(e.target.value)}
                    className="gt-input py-2 text-xs flex-1 min-w-[220px]"
                  />
                  <button
                    type="button"
                    disabled={sendingTestEmail}
                    onClick={handleSendTestEmail}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {sendingTestEmail ? 'Sending...' : 'Send Test Email'}
                  </button>
                  <select
                    value={emailLogFilter}
                    onChange={(e) => {
                      setEmailLogFilter(e.target.value);
                      refreshEmailDiagnostics(e.target.value);
                    }}
                    className="gt-input py-2 text-xs w-auto"
                  >
                    <option value="all">All Logs</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                    <option value="skipped">Skipped</option>
                  </select>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-black/10 dark:border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-night-bg/60 text-gray-600 dark:text-slate-300">
                      <tr>
                        <th className="p-3 font-bold">Recipient</th>
                        <th className="p-3 font-bold">Subject / Template</th>
                        <th className="p-3 font-bold">Status</th>
                        <th className="p-3 font-bold">Details / Error</th>
                        <th className="p-3 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/5 dark:divide-white/5">
                      {emailLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-gray-500 dark:text-slate-400">
                            No email logs recorded yet.
                          </td>
                        </tr>
                      ) : (
                        emailLogs.map((log) => (
                          <tr key={log._id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                            <td className="p-3 font-medium text-gray-800 dark:text-slate-200">{log.to}</td>
                            <td className="p-3">
                              <div className="font-semibold text-gray-800 dark:text-slate-200">{log.subject}</div>
                              <div className="text-[11px] text-gray-500 dark:text-slate-400">{log.template}</div>
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                                  log.status === 'sent'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : log.status === 'failed'
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="p-3 max-w-[240px] truncate text-gray-600 dark:text-slate-300" title={log.error || log.messageId || ''}>
                              {log.error || log.messageId || '—'}
                            </td>
                            <td className="p-3 text-right">
                              {log.status === 'failed' ? (
                                <button
                                  type="button"
                                  disabled={retryingLogId === log._id}
                                  onClick={() => handleRetryEmail(log._id)}
                                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] disabled:opacity-50"
                                >
                                  {retryingLogId === log._id ? 'Retrying...' : 'Retry'}
                                </button>
                              ) : (
                                <span className="text-gray-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit User Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 space-y-5 animate-fade-in-up">
            <h3 className="font-bold text-lg sm:text-xl font-poppins text-day-text dark:text-night-text pb-2 border-b border-black/10 dark:border-white/10">
              Edit User Profile Record
            </h3>

            <form onSubmit={handleSaveEditUser} className="space-y-4">
              {/* Name */}
              <div className="space-y-1">
                <label className="gt-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>

              {/* Email */}
              <div className="space-y-1">
                <label className="gt-label">Email Address</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>

              {/* Mobile */}
              <div className="space-y-1">
                <label className="gt-label">Mobile Number</label>
                <input
                  type="text"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="gt-input py-2.5 text-[15px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Age */}
                <div className="space-y-1">
                  <label className="gt-label">Age</label>
                  <input
                    type="number"
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value)}
                    className="gt-input py-2.5 text-[15px]"
                  />
                </div>

                {/* Gender */}
                <div className="space-y-1">
                  <label className="gt-label">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="gt-input py-2.5 text-[15px]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Role */}
                <div className="space-y-1">
                  <label className="gt-label">Account Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="gt-input py-2.5 text-[15px]"
                  >
                    <option value="patient">Patient (User)</option>
                    <option value="doctor">Practitioner (Doctor)</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                {/* Status */}
                <div className="space-y-1">
                  <label className="gt-label">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="gt-input py-2.5 text-[15px]"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 text-[15px] font-bold text-day-text dark:text-night-text hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-6 py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 text-white text-[15px] font-bold shadow-sm"
                >
                  {savingUser ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
