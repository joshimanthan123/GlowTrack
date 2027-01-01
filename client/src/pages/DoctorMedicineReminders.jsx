import React, { useState, useEffect, useCallback } from 'react';
import { medicineReminderService } from '../services/api';
import { LoadingSpinner, EmptyState } from '../components/doctor/DoctorUI';
import {
  BellRing,
  CheckCircle2,
  XCircle,
  Clock,
  Activity,
  AlertTriangle,
  Pencil,
  Check,
  X,
  RefreshCw
} from 'lucide-react';

const statusBadgeClass = (status) => {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'PENDING_APPROVAL':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
    case 'COMPLETED':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
    case 'REJECTED':
    case 'CANCELLED':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
  }
};

export default function DoctorMedicineReminders() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({
    summary: {
      activePrescriptionsCount: 0,
      pendingApprovalsCount: 0,
      totalReminders: 0,
      takenCount: 0,
      missedCount: 0,
      skippedCount: 0,
      adherencePercent: 100
    },
    pendingApprovals: [],
    activeSchedules: [],
    recentHistory: []
  });

  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [modifiedSlots, setModifiedSlots] = useState([]);
  const [reviewComment, setReviewComment] = useState('');
  const [processingId, setProcessingId] = useState('');
  const [toast, setToast] = useState('');

  const loadMonitoring = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await medicineReminderService.getDoctorMonitoring();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load medicine reminder monitoring');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleReview = async (scheduleId, decision, slots = null) => {
    setProcessingId(scheduleId);
    setError('');
    try {
      await medicineReminderService.reviewSchedule(scheduleId, {
        decision,
        approvedSlots: slots,
        comment: reviewComment
      });
      setEditingScheduleId(null);
      setModifiedSlots([]);
      setReviewComment('');
      showToast(
        decision === 'APPROVE'
          ? 'Schedule approved and reminders activated!'
          : decision === 'MODIFY'
          ? 'Modified schedule approved and reminders activated!'
          : 'Schedule rejected; patient notified to revise timings.'
      );
      await loadMonitoring();
    } catch (err) {
      setError(err.message || 'Failed to review schedule');
    } finally {
      setProcessingId('');
    }
  };

  const startModify = (sched) => {
    setEditingScheduleId(sched._id);
    setModifiedSlots((sched.proposedSlots || []).map((s) => ({ ...s })));
    setReviewComment('');
  };

  const updateModifiedTime = (period, time) => {
    setModifiedSlots((prev) =>
      prev.map((s) => (s.period === period ? { ...s, time } : s))
    );
  };

  if (loading) return <LoadingSpinner label="Loading medicine reminder monitoring..." />;

  const { summary, pendingApprovals, activeSchedules, recentHistory } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Medicine Reminders &amp; Adherence</h1>
          <p className="gt-secondary mt-1">
            Review patient-proposed medication schedules, approve reminder times, and monitor dose adherence.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMonitoring}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-sm font-bold flex items-center gap-2 hover:bg-black/5"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft">
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Active Prescriptions</span>
            <BellRing className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-3xl font-black mt-2 text-day-text dark:text-night-text">{summary.activePrescriptionsCount}</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft">
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Pending Approvals</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-black mt-2 text-amber-600 dark:text-amber-400">{summary.pendingApprovalsCount}</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft">
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Overall Adherence</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-black mt-2 text-emerald-600 dark:text-emerald-400">{summary.adherencePercent}%</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft">
          <div className="flex items-center justify-between text-gray-500 dark:text-slate-400">
            <span className="text-xs font-bold uppercase">Taken / Missed</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black mt-2 text-day-text dark:text-night-text">
            <span className="text-emerald-600">{summary.takenCount}</span>
            <span className="text-gray-400 mx-1.5">/</span>
            <span className="text-rose-600">{summary.missedCount}</span>
          </p>
        </div>
      </div>

      {/* Pending Timing Approvals */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/10 space-y-4">
        <h2 className="gt-card-title">Pending Patient Timing Approvals ({pendingApprovals.length})</h2>
        {pendingApprovals.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No pending timing approvals"
            description="When patients submit preferred reminder times for prescribed medicines, they will appear here for review."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingApprovals.map((sched) => {
              const isEditing = editingScheduleId === sched._id;
              return (
                <div
                  key={sched._id}
                  className="p-5 rounded-2xl bg-slate-50 dark:bg-night-bg/50 border border-black/5 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase text-violet-600 dark:text-night-primary">
                        {sched.patientId?.name || 'Patient'} · {sched.prescriptionId?.prescriptionCode || 'Rx'}
                      </p>
                      <h3 className="text-base font-bold text-day-text dark:text-night-text mt-0.5">
                        {sched.medicineName} {sched.dosage && `(${sched.dosage})`}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-slate-400">
                        {sched.frequency} · {sched.durationDays} days · TZ: {sched.timezone}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      Pending Approval
                    </span>
                  </div>

                  {/* Proposed Times */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Patient Proposed Times:</p>
                    <div className="flex flex-wrap gap-2">
                      {(isEditing ? modifiedSlots : sched.proposedSlots || []).map((slot) => (
                        <div
                          key={slot.period}
                          className="px-3 py-1.5 rounded-xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-xs font-bold flex items-center gap-2"
                        >
                          <span className="capitalize text-gray-600 dark:text-slate-300">{slot.period}:</span>
                          {isEditing ? (
                            <input
                              type="time"
                              value={slot.time}
                              onChange={(e) => updateModifiedTime(slot.period, e.target.value)}
                              className="bg-transparent font-bold text-day-text dark:text-night-text focus:outline-none"
                            />
                          ) : (
                            <span className="text-violet-700 dark:text-night-primary">{slot.time}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {isEditing && (
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Optional note for patient..."
                      className="gt-input py-2 text-xs"
                    />
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={processingId === sched._id}
                          onClick={() => handleReview(sched._id, 'MODIFY', modifiedSlots)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Save &amp; Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingScheduleId(null)}
                          className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={processingId === sched._id}
                          onClick={() => handleReview(sched._id, 'APPROVE')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => startModify(sched)}
                          className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Modify Times
                        </button>
                        <button
                          type="button"
                          disabled={processingId === sched._id}
                          onClick={() => handleReview(sched._id, 'REJECT')}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Schedules & Adherence */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/10 space-y-4">
        <h2 className="gt-card-title">Active &amp; Completed Medication Schedules ({activeSchedules.length})</h2>
        {activeSchedules.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-slate-400">No active medication schedules yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase text-gray-500 dark:text-slate-400">
                  <th className="py-3">Patient</th>
                  <th className="py-3">Medicine</th>
                  <th className="py-3">Approved Times</th>
                  <th className="py-3">Taken / Missed / Skipped</th>
                  <th className="py-3">Adherence</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 dark:divide-white/10">
                {activeSchedules.map((s) => (
                  <tr key={s._id}>
                    <td className="py-3 font-bold">{s.patientId?.name || 'Patient'}</td>
                    <td className="py-3">
                      <div className="font-bold">{s.medicineName}</div>
                      <div className="text-xs text-gray-500">{s.dosage} · {s.durationDays}d</div>
                    </td>
                    <td className="py-3 text-xs">
                      {(s.approvedSlots || []).map((slot) => `${slot.period}: ${slot.time}`).join(', ')}
                    </td>
                    <td className="py-3 text-xs font-bold">
                      <span className="text-emerald-600">{s.stats?.taken || 0}</span> /{' '}
                      <span className="text-rose-600">{s.stats?.missed || 0}</span> /{' '}
                      <span className="text-amber-600">{s.stats?.skipped || 0}</span>
                    </td>
                    <td className="py-3 font-extrabold">{s.stats?.adherencePercent ?? 100}%</td>
                    <td className="py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        s.isPaused ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : statusBadgeClass(s.status)
                      }`}>
                        {s.isPaused ? 'PAUSED BY PATIENT' : s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Patient Schedule Change History */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/10 space-y-4">
        <h2 className="gt-card-title">Patient Schedule Changes &amp; Audit History</h2>
        {(() => {
          const allChanges = activeSchedules
            .flatMap((s) =>
              (s.changeHistory || []).map((ch, idx) => ({
                key: `${s._id}_${idx}`,
                patientName: s.patientId?.name || 'Patient',
                medicineName: s.medicineName,
                ...ch
              }))
            )
            .sort((a, b) => new Date(b.changedAt) - new Date(a.changedAt));

          if (allChanges.length === 0) {
            return (
              <p className="text-sm text-gray-500 dark:text-slate-400">
                No schedule modifications recorded yet.
              </p>
            );
          }

          return (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase text-gray-500 dark:text-slate-400">
                    <th className="py-2.5">When</th>
                    <th className="py-2.5">Patient</th>
                    <th className="py-2.5">Medicine</th>
                    <th className="py-2.5">Change</th>
                    <th className="py-2.5">Previous → New Times</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {allChanges.slice(0, 50).map((ch) => (
                    <tr key={ch.key}>
                      <td className="py-2.5 text-xs text-gray-500 whitespace-nowrap">
                        {new Date(ch.changedAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 font-semibold">{ch.patientName}</td>
                      <td className="py-2.5 font-bold">{ch.medicineName}</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-violet-500/15 text-violet-700 dark:text-night-primary">
                          {ch.changeType}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-gray-600 dark:text-slate-300">
                        {(ch.previousSlots || []).map((sl) => `${sl.period} ${sl.time}`).join(', ') || '—'}
                        {' → '}
                        {(ch.newSlots || []).map((sl) => `${sl.period} ${sl.time}`).join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>

      {/* Recent Medication Intake History */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/10 space-y-4">
        <h2 className="gt-card-title">Medicine Reminder History</h2>
        {recentHistory.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-slate-400">No intake events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase text-gray-500 dark:text-slate-400">
                  <th className="py-2.5">Time</th>
                  <th className="py-2.5">Patient</th>
                  <th className="py-2.5">Medicine</th>
                  <th className="py-2.5">Action</th>
                  <th className="py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 dark:divide-white/10">
                {recentHistory.map((h) => (
                  <tr key={h._id}>
                    <td className="py-2.5 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(h.recordedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 font-semibold">{h.patientId?.name || 'Patient'}</td>
                    <td className="py-2.5 font-bold">{h.medicineName}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          h.action === 'TAKEN'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : h.action === 'MISSED'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {h.action}
                      </span>
                    </td>
                    <td className="py-2.5 text-xs text-gray-500">{h.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
