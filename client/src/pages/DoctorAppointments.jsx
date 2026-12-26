import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { appointmentService } from '../services/api';
import {
  SearchBar,
  FilterDropdown,
  LoadingSpinner,
  EmptyState,
  ConfirmationDialog,
  StatusBadge
} from '../components/doctor/DoctorUI';
import { AppointmentCard } from '../components/doctor/AppointmentCard';
import { Calendar, DollarSign, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react';

const DEFAULT_SLOTS = ['09:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'];
const ALL_WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const norm = (s) => (s || 'PENDING').toUpperCase();

export default function DoctorAppointments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTab = searchParams.get('tab') || 'PENDING';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [updatingId, setUpdatingId] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reschedTarget, setReschedTarget] = useState(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState(DEFAULT_SLOTS[0]);
  const [notesTarget, setNotesTarget] = useState(null);
  const [notesText, setNotesText] = useState('');
  const [detailTarget, setDetailTarget] = useState(null);

  const [availability, setAvailability] = useState({
    consultationFee: 50,
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    availableSlots: DEFAULT_SLOTS,
    isAcceptingBookings: true
  });
  const [newSlotInput, setNewSlotInput] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);

  const loadAppointments = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const [list, avail] = await Promise.all([
        appointmentService.getAppointments(),
        appointmentService.getAvailability().catch(() => null)
      ]);
      setAppointments(Array.isArray(list) ? list : []);
      if (avail) {
        setAvailability({
          consultationFee: avail.consultationFee ?? 50,
          availableDays: avail.availableDays || [],
          availableSlots: avail.availableSlots || DEFAULT_SLOTS,
          isAcceptingBookings: avail.isAcceptingBookings !== false
        });
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const flashSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3500);
  };

  const handleApprove = async (id) => {
    try {
      setUpdatingId(id);
      setErrorMsg('');
      const res = await appointmentService.reviewAppointment(id, 'APPROVE', '');
      setAppointments((prev) => prev.map((a) => (a._id === id ? res.appointment : a)));
      flashSuccess('Appointment approved. Patient has been notified to complete payment.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to approve appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget || !rejectionReason.trim()) return;
    try {
      setUpdatingId(rejectTarget._id);
      setErrorMsg('');
      const res = await appointmentService.reviewAppointment(rejectTarget._id, 'REJECT', rejectionReason.trim());
      setAppointments((prev) => prev.map((a) => (a._id === rejectTarget._id ? res.appointment : a)));
      setRejectTarget(null);
      setRejectionReason('');
      flashSuccess('Appointment request declined.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reject appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleComplete = async (id) => {
    try {
      setUpdatingId(id);
      setErrorMsg('');
      const updated = await appointmentService.updateAppointment(id, { status: 'COMPLETED' });
      setAppointments((prev) => prev.map((a) => (a._id === id ? updated : a)));
      flashSuccess('Appointment marked as completed.');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to complete appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    try {
      setUpdatingId(cancelTarget._id);
      setErrorMsg('');
      const res = await appointmentService.cancelAppointment(cancelTarget._id, 'Cancelled by doctor');
      setAppointments((prev) => prev.map((a) => (a._id === cancelTarget._id ? res.appointment : a)));
      setCancelTarget(null);
      flashSuccess('Appointment cancelled.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to cancel appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleRescheduleConfirm = async () => {
    if (!reschedTarget || !reschedDate || !reschedTime) return;
    try {
      setUpdatingId(reschedTarget._id);
      setErrorMsg('');
      const updated = await appointmentService.updateAppointment(reschedTarget._id, {
        status: reschedTarget.status,
        date: reschedDate,
        time: reschedTime
      });
      setAppointments((prev) => prev.map((a) => (a._id === reschedTarget._id ? updated : a)));
      setReschedTarget(null);
      flashSuccess('Appointment rescheduled and patient notified.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reschedule appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleSaveNotes = async () => {
    if (!notesTarget) return;
    try {
      setUpdatingId(notesTarget._id);
      setErrorMsg('');
      const updated = await appointmentService.updateAppointment(notesTarget._id, { notes: notesText });
      setAppointments((prev) => prev.map((a) => (a._id === notesTarget._id ? updated : a)));
      setNotesTarget(null);
      flashSuccess('Consultation notes saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save notes');
    } finally {
      setUpdatingId('');
    }
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    setErrorMsg('');
    try {
      await appointmentService.updateAvailability(availability);
      flashSuccess('Availability and consultation fee saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save availability');
    } finally {
      setSavingAvail(false);
    }
  };

  const filteredAppts = useMemo(() => {
    return appointments.filter((a) => {
      const st = norm(a.status);
      if (activeTab === 'PENDING' && st !== 'PENDING') return false;
      if (activeTab === 'APPROVED' && st !== 'APPROVED') return false;
      if (activeTab === 'CONFIRMED' && st !== 'CONFIRMED') return false;
      if (activeTab === 'HISTORY' && !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(st)) return false;

      if (typeFilter !== 'ALL' && a.consultationType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (a.patientId?.name || '').toLowerCase();
        const email = (a.patientId?.email || '').toLowerCase();
        const reason = (a.reason || a.notes || '').toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !reason.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, activeTab, typeFilter, searchQuery]);

  const counts = useMemo(() => ({
    ALL: appointments.length,
    PENDING: appointments.filter((a) => norm(a.status) === 'PENDING').length,
    APPROVED: appointments.filter((a) => norm(a.status) === 'APPROVED').length,
    CONFIRMED: appointments.filter((a) => norm(a.status) === 'CONFIRMED').length,
    HISTORY: appointments.filter((a) => ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(norm(a.status))).length
  }), [appointments]);

  if (loading) {
    return <LoadingSpinner label="Loading appointment queue..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Appointments</h1>
        <p className="gt-secondary mt-1">
          Approve consultation requests, track patient payments, reschedule slots, and record visit notes.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 w-fit text-xs sm:text-sm font-bold">
        {[
          { id: 'PENDING', label: `Pending (${counts.PENDING})` },
          { id: 'APPROVED', label: `Awaiting Payment (${counts.APPROVED})` },
          { id: 'CONFIRMED', label: `Confirmed (${counts.CONFIRMED})` },
          { id: 'HISTORY', label: `History (${counts.HISTORY})` },
          { id: 'ALL', label: `All (${counts.ALL})` },
          { id: 'AVAILABILITY', label: 'Availability & Fee' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={`px-4 py-2 rounded-xl transition-all ${
              activeTab === tab.id
                ? 'bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 shadow-sm'
                : 'text-gray-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'AVAILABILITY' ? (
        <form
          onSubmit={handleSaveAvailability}
          className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6 max-w-3xl"
        >
          <div className="flex items-center justify-between gap-4 border-b border-black/5 dark:border-white/5 pb-4">
            <div>
              <h2 className="gt-card-title">Consultation Fee &amp; Weekly Schedule</h2>
              <p className="gt-secondary mt-0.5">Controls which days and time slots patients can book.</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={availability.isAcceptingBookings}
                onChange={(e) => setAvailability({ ...availability, isAcceptingBookings: e.target.checked })}
                className="w-4 h-4 accent-emerald-600"
              />
              Accepting Bookings
            </label>
          </div>

          <div className="max-w-xs space-y-1.5">
            <label className="gt-label">Consultation Fee (USD)</label>
            <div className="relative">
              <DollarSign className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min="0"
                step="1"
                value={availability.consultationFee}
                onChange={(e) => setAvailability({ ...availability, consultationFee: Number(e.target.value) })}
                className="gt-input pl-9"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="gt-label">Available Days</label>
            <div className="flex flex-wrap gap-2">
              {ALL_WEEKDAYS.map((day) => {
                const active = availability.availableDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? availability.availableDays.filter((d) => d !== day)
                        : [...availability.availableDays, day];
                      setAvailability({ ...availability, availableDays: next });
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? 'bg-day-primaryText text-white border-day-primaryText dark:bg-night-primary dark:text-slate-900 dark:border-night-primary'
                        : 'border-black/10 dark:border-white/10 text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="gt-label">Time Slots</label>
            <div className="flex flex-wrap gap-2">
              {availability.availableSlots.map((slot) => (
                <span
                  key={slot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-night-bg text-xs font-bold"
                >
                  {slot}
                  <button
                    type="button"
                    onClick={() =>
                      setAvailability({
                        ...availability,
                        availableSlots: availability.availableSlots.filter((s) => s !== slot)
                      })
                    }
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 pt-2 max-w-sm">
              <input
                type="text"
                placeholder="e.g. 04:30 PM"
                value={newSlotInput}
                onChange={(e) => setNewSlotInput(e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const s = newSlotInput.trim();
                  if (s && !availability.availableSlots.includes(s)) {
                    setAvailability({ ...availability, availableSlots: [...availability.availableSlots, s] });
                    setNewSlotInput('');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary text-xs font-bold shrink-0"
              >
                Add Slot
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingAvail}
            className="px-6 py-3 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-sm font-bold shadow flex items-center gap-2 disabled:opacity-50"
          >
            {savingAvail && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Availability &amp; Fee
          </button>
        </form>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by patient name, email, or reason..."
              className="flex-1"
            />
            <FilterDropdown
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'ALL', label: 'All Consultation Types' },
                { value: 'Video Consultation', label: 'Video Consultation' },
                { value: 'In-Clinic Visit', label: 'In-Clinic Visit' },
                { value: 'Audio / Chat Consultation', label: 'Audio / Chat Consultation' }
              ]}
              className="sm:w-60"
            />
          </div>

          {filteredAppts.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No appointments in this view"
              description="Try switching tabs or clearing your search filter."
            />
          ) : (
            <div className="space-y-4">
              {filteredAppts.map((appt) => (
                <AppointmentCard
                  key={appt._id}
                  appointment={appt}
                  updatingId={updatingId}
                  onApprove={handleApprove}
                  onReject={(a) => {
                    setRejectTarget(a);
                    setRejectionReason('');
                  }}
                  onComplete={handleComplete}
                  onReschedule={(a) => {
                    setReschedTarget(a);
                    setReschedDate(a.date);
                    setReschedTime(a.time);
                  }}
                  onCancel={(a) => setCancelTarget(a)}
                  onAddNotes={(a) => {
                    setNotesTarget(a);
                    setNotesText(a.notes || '');
                  }}
                  onViewDetails={(a) => setDetailTarget(a)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ConfirmationDialog
        open={Boolean(rejectTarget)}
        title="Decline Appointment Request"
        message={`Provide a brief reason for declining ${rejectTarget?.patientId?.name || 'this patient'}'s request.`}
        confirmLabel="Decline Request"
        loading={updatingId === rejectTarget?._id}
        onConfirm={handleRejectConfirm}
        onCancel={() => setRejectTarget(null)}
      >
        <textarea
          rows={3}
          placeholder="Reason for rejection (required)..."
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          className="gt-input text-sm"
        />
      </ConfirmationDialog>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={`Are you sure you want to cancel ${cancelTarget?.patientId?.name || 'this patient'}'s slot on ${cancelTarget?.date} at ${cancelTarget?.time}?`}
        confirmLabel="Yes, Cancel Slot"
        loading={updatingId === cancelTarget?._id}
        onConfirm={handleCancelConfirm}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmationDialog
        open={Boolean(reschedTarget)}
        title="Reschedule Appointment"
        message={`Select a new date and time for ${reschedTarget?.patientId?.name || 'this patient'}.`}
        confirmLabel="Save New Slot"
        tone="primary"
        loading={updatingId === reschedTarget?._id}
        onConfirm={handleRescheduleConfirm}
        onCancel={() => setReschedTarget(null)}
      >
        <div className="space-y-3">
          <div>
            <label className="gt-label text-xs">New Date</label>
            <input
              type="date"
              value={reschedDate}
              onChange={(e) => setReschedDate(e.target.value)}
              className="gt-input text-sm"
            />
          </div>
          <div>
            <label className="gt-label text-xs">New Time Slot</label>
            <select
              value={reschedTime}
              onChange={(e) => setReschedTime(e.target.value)}
              className="gt-input text-sm"
            >
              {(availability.availableSlots.length ? availability.availableSlots : DEFAULT_SLOTS).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={Boolean(notesTarget)}
        title="Consultation Notes"
        message={`Update clinical notes for ${notesTarget?.patientId?.name || 'this patient'}.`}
        confirmLabel="Save Notes"
        tone="primary"
        loading={updatingId === notesTarget?._id}
        onConfirm={handleSaveNotes}
        onCancel={() => setNotesTarget(null)}
      >
        <textarea
          rows={4}
          placeholder="Enter clinical observations or follow-up notes..."
          value={notesText}
          onChange={(e) => setNotesText(e.target.value)}
          className="gt-input text-sm"
        />
      </ConfirmationDialog>

      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 space-y-4 animate-fade-in-up">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">
                  Appointment Details
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">ID: {detailTarget._id}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-black/5 dark:border-white/5">
                <span className="text-gray-500 dark:text-slate-400">Patient</span>
                <span className="font-bold">{detailTarget.patientId?.name} ({detailTarget.patientId?.email})</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-black/5 dark:border-white/5">
                <span className="text-gray-500 dark:text-slate-400">Schedule</span>
                <span className="font-bold">{detailTarget.date} at {detailTarget.time}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-black/5 dark:border-white/5">
                <span className="text-gray-500 dark:text-slate-400">Type &amp; Fee</span>
                <span className="font-bold">{detailTarget.consultationType} (${(detailTarget.consultationFee ?? 50).toFixed(2)})</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-black/5 dark:border-white/5">
                <span className="text-gray-500 dark:text-slate-400">Status</span>
                <StatusBadge status={detailTarget.status} />
              </div>
              <div className="flex justify-between py-1.5 border-b border-black/5 dark:border-white/5">
                <span className="text-gray-500 dark:text-slate-400">Payment</span>
                <StatusBadge status={detailTarget.paymentStatus} />
              </div>
              <div className="pt-2">
                <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Reason / Notes</span>
                <p className="mt-1 p-3 rounded-xl bg-slate-50 dark:bg-night-bg/40 text-sm">
                  {detailTarget.reason || detailTarget.notes || 'None'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {detailTarget.patientId?._id && (
                <button
                  type="button"
                  onClick={() => {
                    const pid = detailTarget.patientId._id;
                    setDetailTarget(null);
                    navigate('/doctor/patients', { state: { selectId: pid } });
                  }}
                  className="px-4 py-2 rounded-xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary text-xs font-bold"
                >
                  Open Patient Profile
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="px-4 py-2 rounded-xl border border-black/10 dark:border-white/15 text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
