import React, { useState, useEffect } from 'react';
import { appointmentService } from '../services/api';
import { Calendar, Clock, Check, X, CheckCircle2, Loader2, DollarSign } from 'lucide-react';

const timeSlots = ['09:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'];
const ALL_WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('PENDING'); // PENDING, APPROVED, CONFIRMED, HISTORY, AVAILABILITY
  const [errorMsg, setErrorMsg] = useState('');

  // Doctor Availability State
  const [availability, setAvailability] = useState({
    consultationFee: 50,
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    availableSlots: timeSlots,
    isAcceptingBookings: true
  });
  const [newSlotInput, setNewSlotInput] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);
  const [availMsg, setAvailMsg] = useState('');

  // Reject Modal State
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Reschedule Form State
  const [reschedId, setReschedId] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState(timeSlots[0]);
  const [updatingId, setUpdatingId] = useState('');

  const loadAppointments = async () => {
    try {
      setLoading(true);
      const [list, avail] = await Promise.all([
        appointmentService.getAppointments(),
        appointmentService.getAvailability().catch(() => null)
      ]);
      setAppointments(Array.isArray(list) ? list : []);
      if (avail) {
        setAvailability({
          consultationFee: avail.consultationFee ?? 50,
          availableDays: avail.availableDays || [],
          availableSlots: avail.availableSlots || timeSlots,
          isAcceptingBookings: avail.isAcceptingBookings !== false
        });
      }
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    setAvailMsg('');
    try {
      await appointmentService.updateAvailability(availability);
      setAvailMsg('Availability & consultation fee saved!');
      setTimeout(() => setAvailMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save availability');
    } finally {
      setSavingAvail(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const handleReview = async (id, action, reason = '') => {
    try {
      setUpdatingId(id);
      setErrorMsg('');
      const res = await appointmentService.reviewAppointment(id, action, reason);
      setAppointments((prev) => prev.map((a) => (a._id === id ? res.appointment : a)));
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to review appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleUpdateStatus = async (id, status, extraFields = {}) => {
    try {
      setUpdatingId(id);
      setErrorMsg('');
      const updated = await appointmentService.updateAppointment(id, { status, ...extraFields });
      setAppointments((prev) => prev.map((a) => (a._id === id ? updated : a)));
      setReschedId('');
    } catch (err) {
      setErrorMsg(err.message || 'Error updating appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleCancel = async (id) => {
    try {
      setUpdatingId(id);
      setErrorMsg('');
      const res = await appointmentService.cancelAppointment(id, 'Cancelled by doctor');
      setAppointments((prev) => prev.map((a) => (a._id === id ? res.appointment : a)));
    } catch (err) {
      setErrorMsg(err.message || 'Error cancelling appointment');
    } finally {
      setUpdatingId('');
    }
  };

  const handleRescheduleSubmit = (e, id) => {
    e.preventDefault();
    if (!reschedDate || !reschedTime) return;
    handleUpdateStatus(id, 'PENDING', { date: reschedDate, time: reschedTime });
  };

  const norm = (s) => (s || 'PENDING').toUpperCase();

  const filteredAppts = appointments.filter((a) => {
    const st = norm(a.status);
    if (activeTab === 'PENDING') return st === 'PENDING';
    if (activeTab === 'APPROVED') return st === 'APPROVED';
    if (activeTab === 'CONFIRMED') return st === 'CONFIRMED';
    return ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(st);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Appointment Queue</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">
          Review patient consultation requests, approve slots for payment, and complete confirmed visits.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {errorMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/10 dark:border-white/10 w-fit text-xs sm:text-sm font-bold">
        {[
          { id: 'PENDING', label: `Pending (${appointments.filter((a) => norm(a.status) === 'PENDING').length})` },
          { id: 'APPROVED', label: `Awaiting Payment (${appointments.filter((a) => norm(a.status) === 'APPROVED').length})` },
          { id: 'CONFIRMED', label: `Confirmed (${appointments.filter((a) => norm(a.status) === 'CONFIRMED').length})` },
          { id: 'HISTORY', label: `History (${appointments.filter((a) => ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(norm(a.status))).length})` },
          { id: 'AVAILABILITY', label: 'My Availability & Fee' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-2.5 px-4 rounded-xl transition-all ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="text-base text-gray-600 dark:text-slate-300 mt-2 font-medium">Loading appointment requests...</p>
        </div>
      ) : activeTab === 'AVAILABILITY' ? (
        <form onSubmit={handleSaveAvailability} className="max-w-2xl bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-5">
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Configure Clinic Availability &amp; Fee</h2>
          {availMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-bold">{availMsg}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-slate-300 mb-1">Consultation Fee ($)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={availability.consultationFee}
                onChange={(e) => setAvailability({ ...availability, consultationFee: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-bold"
              />
            </div>
            <label className="flex items-center gap-2.5 pt-5 text-sm font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={availability.isAcceptingBookings}
                onChange={(e) => setAvailability({ ...availability, isAcceptingBookings: e.target.checked })}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>Accepting New Appointments</span>
            </label>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-600 dark:text-slate-300">Available Weekdays</label>
            <div className="flex flex-wrap gap-2">
              {ALL_WEEKDAYS.map((day) => {
                const active = availability.availableDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setAvailability({
                        ...availability,
                        availableDays: active
                          ? availability.availableDays.filter((d) => d !== day)
                          : [...availability.availableDays, day]
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      active ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 dark:bg-night-bg text-gray-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-600 dark:text-slate-300">Available Time Slots</label>
            <div className="flex flex-wrap gap-2">
              {availability.availableSlots.map((slot) => (
                <span key={slot} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  {slot}
                  <button
                    type="button"
                    onClick={() =>
                      setAvailability({
                        ...availability,
                        availableSlots: availability.availableSlots.filter((s) => s !== slot)
                      })
                    }
                    className="hover:text-rose-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                value={newSlotInput}
                onChange={(e) => setNewSlotInput(e.target.value)}
                placeholder="Add slot (e.g. 04:30 PM)"
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm"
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
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-bold"
              >
                Add Slot
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingAvail}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            {savingAvail ? 'Saving...' : 'Save Availability Settings'}
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAppts.map((appt) => {
            const st = norm(appt.status);
            const paySt = (appt.paymentStatus || 'NOT_INITIATED').toUpperCase();

            return (
              <div
                key={appt._id}
                className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/10 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center font-bold text-sm uppercase text-blue-700 dark:text-blue-300 shrink-0">
                        {appt.patientId?.name ? appt.patientId.name.charAt(0) : 'P'}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-day-text dark:text-night-text">{appt.patientId?.name || 'Patient'}</h3>
                        <p className="text-xs text-gray-600 dark:text-slate-300 font-medium">
                          Age: {appt.patientId?.age || 'N/A'} · {appt.patientId?.gender || 'N/A'}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 dark:bg-white/10 text-gray-800 dark:text-white">
                      {paySt.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-sm text-day-text dark:text-night-text">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                      <span><strong>Date:</strong> {appt.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                      <span><strong>Time:</strong> {appt.time} · {appt.consultationType || 'Video Consultation'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span><strong>Fee:</strong> ${(appt.consultationFee ?? 50).toFixed(2)}</span>
                    </div>
                    {(appt.reason || appt.notes) && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 mt-2 italic text-xs sm:text-sm">
                        &ldquo;{appt.reason || appt.notes}&rdquo;
                      </div>
                    )}
                    {st === 'REJECTED' && appt.rejectionReason && (
                      <p className="text-xs font-bold text-rose-600">Rejection Reason: {appt.rejectionReason}</p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-black/10 dark:border-white/10">
                  {reschedId === appt._id ? (
                    <form onSubmit={(e) => handleRescheduleSubmit(e, appt._id)} className="space-y-3 text-sm">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          required
                          min={new Date().toISOString().split('T')[0]}
                          value={reschedDate}
                          onChange={(e) => setReschedDate(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-night-bg border border-gray-300 dark:border-white/15 text-sm"
                        />
                        <select
                          value={reschedTime}
                          onChange={(e) => setReschedTime(e.target.value)}
                          className="w-full px-2 py-2 rounded-lg bg-white dark:bg-night-bg border border-gray-300 dark:border-white/15 text-sm"
                        >
                          {timeSlots.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg">
                          Reschedule
                        </button>
                        <button type="button" onClick={() => setReschedId('')} className="px-3 py-2 border rounded-lg text-xs font-bold">
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                      {st === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleReview(appt._id, 'APPROVE')}
                            disabled={updatingId === appt._id}
                            className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1"
                          >
                            <Check className="w-4 h-4" /> Approve
                          </button>
                          <button
                            onClick={() => setRejectTarget(appt)}
                            disabled={updatingId === appt._id}
                            className="py-2.5 px-3 bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 rounded-xl flex items-center gap-1"
                          >
                            <X className="w-4 h-4" /> Reject
                          </button>
                        </>
                      )}

                      {st === 'APPROVED' && (
                        <>
                          <span className="w-full text-center py-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300">
                            Approved — Waiting for Patient Payment
                          </span>
                          <button
                            onClick={() => handleCancel(appt._id)}
                            className="w-full py-2 rounded-xl border border-rose-500/30 text-rose-700 dark:text-rose-300"
                          >
                            Cancel Slot
                          </button>
                        </>
                      )}

                      {st === 'CONFIRMED' && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(appt._id, 'COMPLETED')}
                            disabled={updatingId === appt._id}
                            className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Mark Completed
                          </button>
                          <button
                            onClick={() => { setReschedId(appt._id); setReschedDate(appt.date); setReschedTime(appt.time); }}
                            className="py-2.5 px-3 border border-gray-300 dark:border-white/15 rounded-xl"
                          >
                            Reschedule
                          </button>
                        </>
                      )}

                      {['COMPLETED', 'REJECTED', 'CANCELLED'].includes(st) && (
                        <span
                          className={`w-full text-center py-2.5 rounded-xl border text-xs font-bold uppercase ${
                            st === 'COMPLETED'
                              ? 'border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10'
                              : 'border-rose-500/30 text-rose-700 dark:text-rose-300 bg-rose-500/10'
                          }`}
                        >
                          {st}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredAppts.length === 0 && (
            <div className="col-span-full py-16 text-center text-base text-gray-600 dark:text-slate-300">
              No appointments in this queue.
            </div>
          )}
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Reject Appointment Request</h3>
              <button onClick={() => setRejectTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleReview(rejectTarget._id, 'REJECT', rejectionReason);
              }}
              className="space-y-4"
            >
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Provide a reason for rejecting this request..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm text-gray-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={updatingId === rejectTarget._id}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                Confirm Rejection
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
