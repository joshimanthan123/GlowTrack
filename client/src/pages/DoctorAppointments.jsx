import React, { useState, useEffect } from 'react';
import { appointmentService } from '../services/api';
import { Calendar, Clock, Check, X, FileText, CheckCircle2, User, Loader2 } from 'lucide-react';

const timeSlots = ["09:00 AM", "10:30 AM", "11:30 AM", "02:00 PM", "03:30 PM", "05:00 PM"];

export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending'); // pending, accepted, completed
  
  // Reschedule Form State
  const [reschedId, setReschedId] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState(timeSlots[0]);
  const [updatingId, setUpdatingId] = useState('');

  const loadAppointments = async () => {
    try {
      setLoading(true);
      const list = await appointmentService.getAppointments();
      setAppointments(list);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const handleUpdateStatus = async (id, status, extraFields = {}) => {
    try {
      setUpdatingId(id);
      await appointmentService.updateAppointment(id, { status, ...extraFields });
      
      // Update local state directly
      setAppointments(appointments.map(a => 
        a._id === id ? { ...a, status, ...extraFields } : a
      ));
      setReschedId(''); // Close reschedule form if open
    } catch (err) {
      console.error('Error updating appointment:', err);
    } finally {
      setUpdatingId('');
    }
  };

  const handleRescheduleSubmit = (e, id) => {
    e.preventDefault();
    if (!reschedDate || !reschedTime) return;
    handleUpdateStatus(id, 'pending', { date: reschedDate, time: reschedTime });
  };

  const filteredAppts = appointments.filter(a => {
    if (activeTab === 'pending') return a.status === 'pending';
    if (activeTab === 'accepted') return a.status === 'accepted';
    return a.status === 'completed' || a.status === 'rejected';
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Appointment Queue</h1>
        <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Manage patient schedule slots and check off consultations</p>
      </div>

      {/* Tabs */}
      <div className="flex p-1 rounded-2xl bg-white dark:bg-night-card shadow-soft border border-black/5 max-w-md text-xs font-bold">
        <button
          onClick={() => setActiveTab('pending')}
          className={`flex-1 py-3 rounded-xl transition-all ${
            activeTab === 'pending'
              ? 'bg-day-primary/10 text-day-primary dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
              : 'text-day-text/50 dark:text-night-text/50'
          }`}
        >
          Pending Requests ({appointments.filter(a => a.status === 'pending').length})
        </button>
        <button
          onClick={() => setActiveTab('accepted')}
          className={`flex-1 py-3 rounded-xl transition-all ${
            activeTab === 'accepted'
              ? 'bg-day-primary/10 text-day-primary dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
              : 'text-day-text/50 dark:text-night-text/50'
          }`}
        >
          Approved Slots ({appointments.filter(a => a.status === 'accepted').length})
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`flex-1 py-3 rounded-xl transition-all ${
            activeTab === 'completed'
              ? 'bg-day-primary/10 text-day-primary dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
              : 'text-day-text/50 dark:text-night-text/50'
          }`}
        >
          History ({appointments.filter(a => a.status === 'completed' || a.status === 'rejected').length})
        </button>
      </div>

      {loading ? (
        <div className="py-20 text-center text-day-text/50 font-medium">Assembling appointment slots...</div>
      ) : (
        /* Appointment Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAppts.map(appt => (
            <div 
              key={appt._id}
              className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-4 hover:shadow-soft-lg transition-shadow duration-200"
            >
              {/* Patient Details */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 pb-2 border-b border-black/5">
                  <div className="w-8 h-8 rounded-full bg-day-primary/20 flex items-center justify-center font-bold text-xs uppercase text-day-primary">
                    {appt.patientId?.name ? appt.patientId.name.charAt(0) : 'P'}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-day-text dark:text-night-text">{appt.patientId?.name || 'Patient'}</h3>
                    <p className="text-[10px] text-day-text/50 dark:text-night-text/50 font-medium">
                      Age: {appt.patientId?.age || 'N/A'} • {appt.patientId?.gender || 'N/A'}
                    </p>
                  </div>
                </div>

                {/* Date/Time slots */}
                <div className="space-y-1.5 text-xs text-day-text/75 dark:text-night-text/75">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-day-primary shrink-0" />
                    <span><strong>Date:</strong> {appt.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-day-primary shrink-0" />
                    <span><strong>Time:</strong> {appt.time}</span>
                  </div>
                  {appt.notes && (
                    <div className="p-2.5 rounded-xl bg-day-bg/40 border border-black/5 mt-2 italic text-[11px] text-day-text/80 leading-relaxed">
                      "{appt.notes}"
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-black/5 gap-2">
                {reschedId === appt._id ? (
                  /* Reschedule Inline Form */
                  <form onSubmit={(e) => handleRescheduleSubmit(e, appt._id)} className="space-y-3 pt-2 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <input 
                        type="date"
                        required
                        min={new Date().toISOString().split('T')[0]}
                        value={reschedDate}
                        onChange={(e) => setReschedDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-day-bg border border-black/5 text-xs"
                      />
                      <select 
                        value={reschedTime}
                        onChange={(e) => setReschedTime(e.target.value)}
                        className="w-full px-2 py-2 rounded-lg bg-day-bg border border-black/5 text-xs"
                      >
                        {timeSlots.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        type="submit"
                        className="flex-1 py-2 bg-day-primary hover:bg-day-hover text-white text-[10px] font-bold rounded-lg"
                      >
                        Reschedule
                      </button>
                      <button 
                        type="button"
                        onClick={() => setReschedId('')}
                        className="px-3 py-2 border border-black/5 text-[10px] font-bold rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  /* Actions by Tab status */
                  <div className="flex gap-2 text-[10px] font-bold">
                    {appt.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(appt._id, 'accepted')}
                          disabled={updatingId === appt._id}
                          className="flex-1 py-2.5 bg-day-primary hover:bg-day-hover text-white rounded-xl flex items-center justify-center gap-1 shadow-sm"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(appt._id, 'rejected')}
                          disabled={updatingId === appt._id}
                          className="py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { setReschedId(appt._id); setReschedDate(appt.date); setReschedTime(appt.time); }}
                          className="py-2.5 px-3 border border-black/5 rounded-xl hover:bg-black/5 text-day-text/75"
                        >
                          Reschedule
                        </button>
                      </>
                    )}

                    {appt.status === 'accepted' && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(appt._id, 'completed')}
                          disabled={updatingId === appt._id}
                          className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(appt._id, 'rejected')}
                          className="py-2.5 px-3 border border-rose-500/20 hover:bg-rose-500/10 text-rose-500 rounded-xl"
                        >
                          Cancel Slot
                        </button>
                        <button
                          onClick={() => { setReschedId(appt._id); setReschedDate(appt.date); setReschedTime(appt.time); }}
                          className="py-2.5 px-3 border border-black/5 rounded-xl hover:bg-black/5 text-day-text/75"
                        >
                          Reschedule
                        </button>
                      </>
                    )}

                    {(appt.status === 'completed' || appt.status === 'rejected') && (
                      <span className={`w-full text-center py-2.5 rounded-xl border text-[9px] uppercase ${
                        appt.status === 'completed' ? 'border-emerald-500/20 text-emerald-500 bg-emerald-500/5' : 'border-rose-500/20 text-rose-500 bg-rose-500/5'
                      }`}>
                        Consultation {appt.status}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {filteredAppts.length === 0 && (
            <div className="col-span-full py-16 text-center text-xs text-day-text/50">
              No appointments matching this status queue found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
