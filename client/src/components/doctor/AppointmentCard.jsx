import React from 'react';
import { Calendar, Clock, Video, MapPin, Phone, Check, X, CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import { StatusBadge } from './DoctorUI';

export const AppointmentCard = ({
  appointment,
  updatingId = '',
  onApprove,
  onReject,
  onComplete,
  onReschedule,
  onCancel,
  onAddNotes,
  onViewDetails
}) => {
  const status = (appointment.status || 'PENDING').toUpperCase();
  const payStatus = (appointment.paymentStatus || 'NOT_INITIATED').toUpperCase();
  const payMethod = (appointment.paymentMethod || 'NONE').toUpperCase();
  const patientName = appointment.patientId?.name || 'Patient';
  const patientAvatar = appointment.patientId?.profileImage || '';
  const isBusy = updatingId === appointment._id;

  const canComplete =
    status === 'CONFIRMED' ||
    (status === 'APPROVED' && (payStatus === 'PAID' || payStatus === 'PAID_AT_CLINIC' || (payMethod === 'PAY_AT_CLINIC' && payStatus === 'PENDING')));

  const canCancelOrResched = ['PENDING', 'APPROVED', 'CONFIRMED'].includes(status);

  const TypeIcon =
    appointment.consultationType === 'In-Clinic Visit'
      ? MapPin
      : appointment.consultationType === 'Audio / Chat Consultation'
      ? Phone
      : Video;

  return (
    <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all hover:shadow-soft-lg">
      {/* Patient & Slot Info */}
      <div className="flex items-start gap-4 min-w-0">
        {patientAvatar ? (
          <img
            src={patientAvatar}
            alt={patientName}
            className="w-12 h-12 rounded-2xl object-cover border border-black/10 dark:border-white/10 shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-2xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-black text-base uppercase shrink-0">
            {patientName.charAt(0)}
          </div>
        )}

        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold font-poppins text-day-text dark:text-night-text">
              {patientName}
            </h3>
            <StatusBadge status={status} />
            <StatusBadge status={payStatus} prefix="Payment: " />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-gray-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-day-primaryText dark:text-night-primary" />
              {appointment.date}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-day-primaryText dark:text-night-primary" />
              {appointment.time}
            </span>
            <span className="inline-flex items-center gap-1">
              <TypeIcon className="w-3.5 h-3.5 text-day-primaryText dark:text-night-primary" />
              {appointment.consultationType || 'Video Consultation'}
            </span>
            <span className="font-bold text-day-text dark:text-night-text">
              Fee: ${(appointment.consultationFee ?? 50).toFixed(2)}
            </span>
          </div>

          <p className="text-sm text-gray-700 dark:text-slate-200">
            <span className="font-semibold">Reason:</span> {appointment.reason || appointment.notes || 'General dermatology consultation'}
          </p>

          {appointment.rejectionReason && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              Rejection reason: {appointment.rejectionReason}
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(appointment)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-black/10 dark:border-white/15 text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5"
          >
            Details
          </button>
        )}

        {status === 'PENDING' && (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onApprove(appointment._id)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Approve
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onReject(appointment)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              Reject
            </button>
          </>
        )}

        {canComplete && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onComplete(appointment._id)}
            className="px-4 py-2 rounded-xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shadow disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Completed
          </button>
        )}

        {onAddNotes && !['REJECTED', 'CANCELLED'].includes(status) && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onAddNotes(appointment)}
            className="px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center gap-1"
          >
            <FileText className="w-3.5 h-3.5" />
            Notes
          </button>
        )}

        {canCancelOrResched && onReschedule && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onReschedule(appointment)}
            className="px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reschedule
          </button>
        )}

        {canCancelOrResched && onCancel && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCancel(appointment)}
            className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
};
