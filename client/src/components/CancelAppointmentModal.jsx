import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

export default function CancelAppointmentModal({
  isOpen,
  appointment,
  loading,
  onConfirm,
  onClose
}) {
  if (!isOpen || !appointment) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-appointment-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="cancel-appointment-title"
                className="text-lg font-bold font-poppins text-day-text dark:text-night-text"
              >
                Cancel Appointment
              </h3>
              <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">
                This action cannot be undone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-gray-600 hover:text-day-text dark:text-slate-300 dark:hover:text-night-text hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-base font-medium text-day-text dark:text-night-text">
          Are you sure you want to cancel this appointment?
        </p>

        <div className="p-4 rounded-2xl bg-day-bg/80 dark:bg-night-bg/50 border border-black/10 dark:border-white/10 text-sm space-y-1">
          {appointment.doctorId?.name && (
            <div className="font-bold text-day-text dark:text-night-text">
              {appointment.doctorId.name}
            </div>
          )}
          <div className="text-gray-600 dark:text-slate-300 font-medium">
            {appointment.date} at {appointment.time}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-xl border border-gray-300 dark:border-white/15 text-[15px] font-bold text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
          >
            Keep Appointment
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[15px] font-bold shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Cancelling...</span>
              </>
            ) : (
              <span>Confirm Cancellation</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
