import React, { useState, useEffect, useMemo } from 'react';
import { authService, appointmentService } from '../services/api';
import {
  DashboardStatCard,
  StatusBadge,
  SearchBar,
  LoadingSpinner,
  EmptyState
} from '../components/doctor/DoctorUI';
import {
  Calendar,
  UserPlus,
  Users,
  Clock,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  Loader2
} from 'lucide-react';

export default function ReceptionistDesk() {
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // queue | book | register | doctors
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyId, setBusyId] = useState('');

  // Book appointment form
  const [bookForm, setBookForm] = useState({
    patientId: '',
    doctorId: '',
    date: new Date().toISOString().split('T')[0],
    time: '',
    consultationType: 'In-Clinic Visit',
    reason: ''
  });
  const [openSlots, setOpenSlots] = useState([]);
  const [booking, setBooking] = useState(false);

  // Walk-in registration form
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    mobileNumber: '',
    password: '',
    age: '',
    gender: 'Female'
  });
  const [registering, setRegistering] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [appts, patList, docList] = await Promise.all([
        appointmentService.getAppointments(),
        authService.getActivePatients(),
        authService.getActiveDoctors()
      ]);
      setAppointments(Array.isArray(appts) ? appts : []);
      setPatients(Array.isArray(patList) ? patList : []);
      setDoctors(Array.isArray(docList) ? docList : []);
      if (patList?.[0]?._id) setBookForm((f) => ({ ...f, patientId: f.patientId || patList[0]._id }));
      if (docList?.[0]?._id) setBookForm((f) => ({ ...f, doctorId: f.doctorId || docList[0]._id }));
    } catch (err) {
      setError(err.message || 'Unable to load front-desk data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const fetchSlots = async () => {
      if (!bookForm.doctorId || !bookForm.date) return;
      try {
        const res = await appointmentService.getBookedSlots(bookForm.doctorId, bookForm.date);
        const slots = res?.openSlots || [];
        setOpenSlots(slots);
        setBookForm((f) => ({ ...f, time: slots[0] || '' }));
      } catch {
        setOpenSlots([]);
      }
    };
    fetchSlots();
  }, [bookForm.doctorId, bookForm.date]);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleQueueUpdate = async (apptId, queueStatus) => {
    setBusyId(apptId);
    setError('');
    try {
      const updated = await appointmentService.updateAppointment(apptId, { queueStatus });
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? updated : a)));
      flashSuccess(`Patient queue status updated to ${queueStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      setError(err.message || 'Failed to update queue');
    } finally {
      setBusyId('');
    }
  };

  const handleCollectCash = async (apptId) => {
    setBusyId(apptId);
    setError('');
    try {
      const res = await appointmentService.collectClinicPayment(apptId, { collectionMethod: 'CASH' });
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? res.appointment : a)));
      flashSuccess('Clinic cash payment recorded.');
    } catch (err) {
      setError(err.message || 'Failed to collect payment');
    } finally {
      setBusyId('');
    }
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    setBooking(true);
    setError('');
    try {
      const created = await appointmentService.bookAppointment(bookForm);
      setAppointments((prev) => [created, ...prev]);
      flashSuccess('Appointment booked on behalf of patient.');
      setActiveTab('queue');
    } catch (err) {
      setError(err.message || 'Unable to book appointment');
    } finally {
      setBooking(false);
    }
  };

  const handleRegisterPatient = async (e) => {
    e.preventDefault();
    setRegistering(true);
    setError('');
    try {
      const created = await authService.registerWalkInPatient(regForm);
      setPatients((prev) => [created, ...prev]);
      setRegForm({ name: '', email: '', mobileNumber: '', password: '', age: '', gender: 'Female' });
      flashSuccess(`Walk-in patient "${created.name}" registered.`);
    } catch (err) {
      setError(err.message || 'Unable to register patient');
    } finally {
      setRegistering(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const filteredAppts = useMemo(() => {
    return appointments.filter((a) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (a.patientId?.name || '').toLowerCase().includes(q) ||
        (a.doctorId?.name || '').toLowerCase().includes(q) ||
        (a.date || '').includes(q)
      );
    });
  }, [appointments, searchQuery]);

  if (loading) return <LoadingSpinner label="Loading front desk..." />;

  const todayCount = appointments.filter((a) => a.date === todayStr && !['CANCELLED', 'REJECTED'].includes(a.status)).length;
  const checkedInCount = appointments.filter((a) => a.queueStatus === 'CHECKED_IN').length;
  const pendingClinicPay = appointments.filter((a) => a.status === 'CONFIRMED' && a.paymentMethod === 'PAY_AT_CLINIC' && a.paymentStatus === 'PENDING').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Front Desk &amp; Reception</h1>
        <p className="gt-secondary mt-1">
          Manage patient check-ins, waiting queue, appointment booking, walk-in registration, and clinic payments.
        </p>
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardStatCard title="Today's Visits" value={todayCount} icon={Calendar} tone="blue" />
        <DashboardStatCard title="Checked In" value={checkedInCount} icon={Clock} tone="emerald" />
        <DashboardStatCard title="Pending Clinic Pay" value={pendingClinicPay} icon={DollarSign} tone="amber" />
        <DashboardStatCard title="Registered Patients" value={patients.length} icon={Users} tone="violet" />
      </div>

      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 w-fit text-xs sm:text-sm font-bold">
        {[
          { id: 'queue', label: 'Appointments & Waiting Queue' },
          { id: 'book', label: 'Book Appointment' },
          { id: 'register', label: 'Register Walk-In Patient' },
          { id: 'doctors', label: 'Doctor Availability' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl transition-all ${
              activeTab === t.id
                ? 'bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900'
                : 'text-gray-600 dark:text-slate-300 hover:bg-black/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'queue' && (
        <div className="space-y-4">
          <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search patient, doctor, or date..." />
          {filteredAppts.length === 0 ? (
            <EmptyState icon={Calendar} title="No appointments found" description="Book an appointment or clear search." />
          ) : (
            <div className="space-y-3">
              {filteredAppts.map((a) => (
                <div key={a._id} className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base">{a.patientId?.name || 'Patient'}</span>
                      <StatusBadge status={a.status} />
                      <StatusBadge status={a.paymentStatus} prefix="Pay: " />
                      {a.queueStatus && <StatusBadge status={a.queueStatus} prefix="Queue: " />}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-slate-300">
                      Dr. {a.doctorId?.name || 'Doctor'} &bull; {a.date} at {a.time} &bull; {a.consultationType}
                      {a.patientId?.mobileNumber ? ` • ${a.patientId.mobileNumber}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['CONFIRMED', 'APPROVED'].includes(a.status) && a.queueStatus !== 'CHECKED_IN' && (
                      <button
                        type="button"
                        disabled={busyId === a._id}
                        onClick={() => handleQueueUpdate(a._id, 'CHECKED_IN')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Check In
                      </button>
                    )}
                    {a.queueStatus === 'CHECKED_IN' && (
                      <button
                        type="button"
                        disabled={busyId === a._id}
                        onClick={() => handleQueueUpdate(a._id, 'IN_CONSULTATION')}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                      >
                        Send to Doctor
                      </button>
                    )}
                    {a.status === 'CONFIRMED' && a.paymentMethod === 'PAY_AT_CLINIC' && a.paymentStatus === 'PENDING' && (
                      <button
                        type="button"
                        disabled={busyId === a._id}
                        onClick={() => handleCollectCash(a._id)}
                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        Collect Cash (${(a.consultationFee ?? 50).toFixed(2)})
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'book' && (
        <form onSubmit={handleBookAppointment} className="max-w-2xl p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
          <h2 className="gt-card-title">Book Appointment for Patient</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gt-label text-xs">Patient</label>
              <select value={bookForm.patientId} onChange={(e) => setBookForm({ ...bookForm, patientId: e.target.value })} required className="gt-input text-sm">
                {patients.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.email})</option>)}
              </select>
            </div>
            <div>
              <label className="gt-label text-xs">Doctor</label>
              <select value={bookForm.doctorId} onChange={(e) => setBookForm({ ...bookForm, doctorId: e.target.value })} required className="gt-input text-sm">
                {doctors.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="gt-label text-xs">Date</label>
              <input type="date" value={bookForm.date} onChange={(e) => setBookForm({ ...bookForm, date: e.target.value })} required className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Open Time Slot</label>
              <select value={bookForm.time} onChange={(e) => setBookForm({ ...bookForm, time: e.target.value })} required className="gt-input text-sm">
                {openSlots.length === 0 ? <option value="">No open slots</option> : openSlots.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="gt-label text-xs">Reason</label>
            <input type="text" required placeholder="Walk-in consultation reason..." value={bookForm.reason} onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })} className="gt-input text-sm" />
          </div>
          <button type="submit" disabled={booking || !bookForm.time} className="px-5 py-2.5 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            {booking && <Loader2 className="w-4 h-4 animate-spin" />}
            Book Appointment
          </button>
        </form>
      )}

      {activeTab === 'register' && (
        <form onSubmit={handleRegisterPatient} className="max-w-2xl p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
          <h2 className="gt-card-title flex items-center gap-2"><UserPlus className="w-5 h-5" /> Walk-In Patient Registration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gt-label text-xs">Full Name *</label>
              <input type="text" required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Email *</label>
              <input type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Phone Number</label>
              <input type="tel" value={regForm.mobileNumber} onChange={(e) => setRegForm({ ...regForm, mobileNumber: e.target.value })} className="gt-input text-sm" />
            </div>
            <div>
              <label className="gt-label text-xs">Temporary Password *</label>
              <input type="password" required minLength={6} value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} className="gt-input text-sm" />
            </div>
          </div>
          <button type="submit" disabled={registering} className="px-5 py-2.5 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            {registering && <Loader2 className="w-4 h-4 animate-spin" />}
            Register Patient
          </button>
        </form>
      )}

      {activeTab === 'doctors' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctors.map((d) => (
            <div key={d._id} className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-2">
              <div className="font-bold text-base">{d.name}</div>
              <div className="text-xs text-gray-500 dark:text-slate-400">{d.email}</div>
              <div className="text-xs font-semibold">Fee: ${(d.consultationFee ?? 50).toFixed(2)}</div>
              <div className="text-xs text-gray-600 dark:text-slate-300">Days: {(d.availableDays || []).join(', ') || 'Mon - Sat'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
