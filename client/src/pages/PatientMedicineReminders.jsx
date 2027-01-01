import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { medicineReminderService } from '../services/api';
import { ReminderSoundSettings } from '../components/ReminderSoundSettings';
import {
  BellRing,
  Clock,
  CheckCircle2,
  SkipForward,
  AlarmClock,
  Settings,
  Loader2,
  AlertCircle,
  Send,
  Globe,
  RefreshCw,
  Pill,
  Pencil,
  Pause,
  Play,
  ShieldCheck,
  History
} from 'lucide-react';

const DEFAULT_PERIOD_TIMES = {
  morning: '08:00',
  afternoon: '13:00',
  evening: '18:00',
  night: '21:30'
};

const scheduleStatusLabel = (status) => {
  switch (status) {
    case 'AWAITING_PATIENT':
      return { text: 'Select Preferred Times', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' };
    case 'PENDING_APPROVAL':
      return { text: 'Awaiting Doctor Approval', cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300' };
    case 'ACTIVE':
      return { text: 'Approved & Active', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
    case 'REJECTED':
      return { text: 'Revision Requested', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' };
    case 'COMPLETED':
      return { text: 'Completed', cls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300' };
    case 'CANCELLED':
      return { text: 'Cancelled', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' };
    default:
      return { text: status, cls: 'bg-slate-500/15 text-slate-700' };
  }
};

export default function PatientMedicineReminders() {
  const browserTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [preferences, setPreferences] = useState({
    inAppEnabled: true,
    browserPushEnabled: true,
    emailEnabled: false,
    missedDoseAlertEnabled: true,
    missedGraceMinutes: 30,
    snoozeDefaultMinutes: 15,
    timezone: browserTz
  });

  // { [scheduleId]: { [period]: 'HH:mm' } }
  const [slotDrafts, setSlotDrafts] = useState({});
  const [submittingRxId, setSubmittingRxId] = useState('');
  const [actionId, setActionId] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState('');
  const [editSlots, setEditSlots] = useState({});
  const [updatingScheduleId, setUpdatingScheduleId] = useState('');
  const [reminderTab, setReminderTab] = useState('upcoming'); // upcoming | missed | history
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [schedRes, remRes] = await Promise.all([
        medicineReminderService.getSchedules(),
        medicineReminderService.getMyReminders()
      ]);
      const schedList = Array.isArray(schedRes) ? schedRes : [];
      setSchedules(schedList);
      setReminders(Array.isArray(remRes?.reminders) ? remRes.reminders : []);
      if (remRes?.preferences) {
        setPreferences((prev) => ({ ...prev, ...remRes.preferences }));
      }

      // Initialize time picker drafts for schedules awaiting patient input
      setSlotDrafts((prev) => {
        const next = { ...prev };
        for (const s of schedList) {
          if (['AWAITING_PATIENT', 'REJECTED'].includes(s.status) && !next[s._id]) {
            const map = {};
            (s.prescribedPeriods || []).forEach((p) => {
              const existing = (s.proposedSlots || []).find((ps) => ps.period === p);
              map[p] = existing ? existing.time : DEFAULT_PERIOD_TIMES[p] || '08:00';
            });
            next[s._id] = map;
          }
        }
        return next;
      });
    } catch (err) {
      setError(err.message || 'Failed to load medicine reminders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Group awaiting/rejected schedules by prescriptionId so patient submits per prescription
  const pendingByPrescription = useMemo(() => {
    const groups = {};
    schedules
      .filter((s) => ['AWAITING_PATIENT', 'REJECTED'].includes(s.status))
      .forEach((s) => {
        const rxId = s.prescriptionId?._id || s.prescriptionId;
        if (!groups[rxId]) {
          groups[rxId] = {
            prescriptionId: rxId,
            prescriptionCode: s.prescriptionId?.prescriptionCode || 'Prescription',
            diagnosis: s.prescriptionId?.diagnosis || '',
            doctorName: s.doctorId?.name || 'Your Doctor',
            items: []
          };
        }
        groups[rxId].items.push(s);
      });
    return Object.values(groups);
  }, [schedules]);

  const handleTimeChange = (scheduleId, period, value) => {
    setSlotDrafts((prev) => ({
      ...prev,
      [scheduleId]: {
        ...(prev[scheduleId] || {}),
        [period]: value
      }
    }));
  };

  const handleSubmitPrescriptionTimings = async (group) => {
    setSubmittingRxId(group.prescriptionId);
    setError('');
    try {
      const payloadSchedules = group.items.map((s) => ({
        scheduleId: s._id,
        slots: (s.prescribedPeriods || []).map((p) => ({
          period: p,
          time: slotDrafts[s._id]?.[p] || DEFAULT_PERIOD_TIMES[p] || '08:00'
        }))
      }));
      await medicineReminderService.submitPatientTimings(group.prescriptionId, {
        timezone: preferences.timezone || browserTz,
        schedules: payloadSchedules
      });
      showToast('Preferred medicine times submitted to your doctor for approval!');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to submit timings');
    } finally {
      setSubmittingRxId('');
    }
  };

  const handleReminderAction = async (reminderId, action) => {
    setActionId(reminderId);
    setError('');
    try {
      await medicineReminderService.recordAction(reminderId, {
        action,
        snoozeMinutes: preferences.snoozeDefaultMinutes || 15
      });
      showToast(
        action === 'TAKEN'
          ? 'Dose marked as Taken!'
          : action === 'SKIPPED'
          ? 'Dose marked as Skipped.'
          : `Reminder snoozed for ${preferences.snoozeDefaultMinutes || 15} minutes.`
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update reminder');
    } finally {
      setActionId('');
    }
  };

  const startEditScheduleTimes = (sched) => {
    const currentSlots = sched.approvedSlots?.length ? sched.approvedSlots : (sched.proposedSlots || []);
    const map = {};
    (sched.prescribedPeriods || []).forEach((p) => {
      const found = currentSlots.find((sl) => sl.period === p);
      map[p] = found ? found.time : DEFAULT_PERIOD_TIMES[p] || '08:00';
    });
    setEditSlots(map);
    setEditingScheduleId(sched._id);
  };

  const handleSaveScheduleTimes = async (sched) => {
    setUpdatingScheduleId(sched._id);
    setError('');
    try {
      const slots = (sched.prescribedPeriods || []).map((p) => ({
        period: p,
        time: editSlots[p] || DEFAULT_PERIOD_TIMES[p] || '08:00'
      }));
      await medicineReminderService.updateScheduleByPatient(sched._id, {
        slots,
        timezone: preferences.timezone || browserTz
      });
      setEditingScheduleId('');
      showToast(`Updated preferred reminder times for ${sched.medicineName}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update reminder times');
    } finally {
      setUpdatingScheduleId('');
    }
  };

  const handleTogglePauseSchedule = async (sched) => {
    setUpdatingScheduleId(sched._id);
    setError('');
    try {
      const nextPaused = !Boolean(sched.isPaused);
      await medicineReminderService.updateScheduleByPatient(sched._id, {
        isPaused: nextPaused
      });
      showToast(nextPaused ? `Paused reminders for ${sched.medicineName}.` : `Resumed reminders for ${sched.medicineName}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to toggle reminder status');
    } finally {
      setUpdatingScheduleId('');
    }
  };

  const missedReminders = useMemo(
    () => reminders.filter((r) => r.status === 'MISSED'),
    [reminders]
  );

  const upcomingReminders = useMemo(
    () => reminders.filter((r) => ['PENDING', 'NOTIFIED', 'SNOOZED'].includes(r.status)),
    [reminders]
  );

  const historyReminders = useMemo(
    () => reminders.filter((r) => ['TAKEN', 'SKIPPED', 'MISSED', 'DISMISSED', 'CANCELLED'].includes(r.status)),
    [reminders]
  );

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setError('');
    try {
      const updated = await medicineReminderService.updatePreferences(preferences);
      setPreferences(updated);
      showToast('Notification preferences saved!');
      setShowPrefs(false);
    } catch (err) {
      setError(err.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  const requestBrowserPush = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      showToast('Browser notifications enabled while GlowTrack is open!');
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-sm font-medium text-gray-600 dark:text-slate-300">Loading your medicine reminders...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
            <BellRing className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            Smart Medicine Reminders
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
            <Globe className="w-4 h-4" />
            Timezone: <strong>{preferences.timezone || browserTz}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-sm font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowPrefs((prev) => !prev)}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Settings className="w-4 h-4" /> Preferences
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {/* Notification Preferences Panel */}
      {showPrefs && (
        <form
          onSubmit={handleSavePrefs}
          className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Notification Preferences</h2>
            {notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={requestBrowserPush}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  notifPermission === 'granted'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                {notifPermission === 'granted'
                  ? 'Browser Push: Enabled (while tab is open)'
                  : 'Enable Browser Notifications'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            {[
              { key: 'inAppEnabled', label: 'In-App Notifications' },
              { key: 'browserPushEnabled', label: 'Browser Alerts (tab open)' },
              { key: 'emailEnabled', label: 'Email Reminders' },
              { key: 'missedDoseAlertEnabled', label: 'Missed-Dose Alerts' }
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 cursor-pointer"
              >
                <span className="font-semibold text-gray-800 dark:text-slate-200">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(preferences[item.key])}
                  onChange={(e) => setPreferences((p) => ({ ...p, [item.key]: e.target.checked }))}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Local Timezone</label>
              <input
                type="text"
                value={preferences.timezone || browserTz}
                onChange={(e) => setPreferences((p) => ({ ...p, timezone: e.target.value }))}
                className="gt-input py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Missed-Dose Grace (min)</label>
              <input
                type="number"
                min="5"
                max="180"
                value={preferences.missedGraceMinutes || 30}
                onChange={(e) => setPreferences((p) => ({ ...p, missedGraceMinutes: Number(e.target.value) }))}
                className="gt-input py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Default Snooze (min)</label>
              <input
                type="number"
                min="5"
                max="120"
                value={preferences.snoozeDefaultMinutes || 15}
                onChange={(e) => setPreferences((p) => ({ ...p, snoozeDefaultMinutes: Number(e.target.value) }))}
                className="gt-input py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowPrefs(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-sm font-bold">
              Close
            </button>
            <button type="submit" disabled={savingPrefs} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      )}

      {/* Medical Safety Notice */}
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs sm:text-sm text-blue-900 dark:text-blue-200 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <strong>Medical Safety Policy:</strong> You can adjust your preferred reminder times or pause/resume notifications anytime.
          To change your prescribed dosage, frequency, duration, or quantity, please contact your doctor directly.
        </div>
      </div>

      {/* Missed Reminders Alert */}
      {missedReminders.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-300 text-sm font-bold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>You have {missedReminders.length} missed medicine reminder(s). Review and log whether you took or skipped them.</span>
          </div>
          <button
            type="button"
            onClick={() => setReminderTab('missed')}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold self-start sm:self-auto"
          >
            View Missed ({missedReminders.length})
          </button>
        </div>
      )}

      {/* Reminder Sound Settings */}
      <ReminderSoundSettings />

      {/* Step 1: Pending Timing Selection Requests */}
      {pendingByPrescription.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
            Action Needed: Select Your Preferred Medicine Times
          </h2>
          {pendingByPrescription.map((group) => (
            <div
              key={group.prescriptionId}
              className="bg-white dark:bg-night-card rounded-3xl p-6 border-2 border-amber-400/50 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase text-amber-700 dark:text-amber-300">
                    {group.prescriptionCode} · Dr. {group.doctorName}
                  </span>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">{group.diagnosis}</h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  Doctor awaiting your schedule
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {group.items.map((sched) => (
                  <div
                    key={sched._id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Pill className="w-4 h-4 text-blue-600" />
                        <span className="font-bold text-gray-900 dark:text-white">{sched.medicineName}</span>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-slate-400 mt-1">
                        Dosage: <strong>{sched.dosage || 'As directed'}</strong> · Frequency:{' '}
                        <strong>{sched.frequency || 'Daily'}</strong> · Duration:{' '}
                        <strong>{sched.durationDays} days</strong>
                      </p>
                      {sched.instructions && (
                        <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{sched.instructions}</p>
                      )}
                      {sched.doctorComment && (
                        <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-1">
                          Doctor note: {sched.doctorComment}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      {(sched.prescribedPeriods || []).map((period) => (
                        <div key={period} className="flex items-center justify-between gap-3">
                          <label className="text-xs font-bold uppercase text-gray-700 dark:text-slate-300">
                            {period} Time
                          </label>
                          <input
                            type="time"
                            value={slotDrafts[sched._id]?.[period] || DEFAULT_PERIOD_TIMES[period] || '08:00'}
                            onChange={(e) => handleTimeChange(sched._id, period, e.target.value)}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-night-card border border-slate-300 dark:border-white/15 text-sm font-bold text-gray-900 dark:text-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={submittingRxId === group.prescriptionId}
                  onClick={() => handleSubmitPrescriptionTimings(group)}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  {submittingRxId === group.prescriptionId ? 'Submitting...' : 'Submit Schedule to Doctor'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Step 2: Schedule Approval Status Overview + Patient Time/Pause Controls */}
      {schedules.length > 0 && (
        <div className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
            Prescribed Medicine Schedules ({schedules.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schedules.map((s) => {
              const badge = s.isPaused
                ? { text: 'Paused', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' }
                : scheduleStatusLabel(s.status);
              const slots = s.approvedSlots?.length ? s.approvedSlots : s.proposedSlots;
              const isEditingThis = editingScheduleId === s._id;
              const canPatientModify = ['ACTIVE', 'PENDING_APPROVAL'].includes(s.status);

              return (
                <div key={s._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-gray-900 dark:text-white">{s.medicineName}</div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${badge.cls}`}>{badge.text}</span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-slate-400">
                      {s.dosage || 'As directed'} · {s.frequency || 'Daily'} · {s.durationDays} days
                    </p>
                    {s.instructions && (
                      <p className="text-xs text-gray-500 dark:text-slate-400 italic">{s.instructions}</p>
                    )}

                    {isEditingThis ? (
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
                        {(s.prescribedPeriods || []).map((period) => (
                          <div key={period} className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold capitalize text-gray-700 dark:text-slate-300">{period}</span>
                            <input
                              type="time"
                              value={editSlots[period] || DEFAULT_PERIOD_TIMES[period] || '08:00'}
                              onChange={(e) => setEditSlots((prev) => ({ ...prev, [period]: e.target.value }))}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-night-card border border-slate-300 dark:border-white/15 text-xs font-bold"
                            />
                          </div>
                        ))}
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={updatingScheduleId === s._id}
                            onClick={() => handleSaveScheduleTimes(s)}
                            className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                          >
                            {updatingScheduleId === s._id ? 'Saving...' : 'Save Times'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingScheduleId('')}
                            className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      slots?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {slots.map((sl) => (
                            <span key={sl.period} className="px-2 py-0.5 rounded-lg bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-[11px] font-bold capitalize">
                              {sl.period}: {sl.time}
                            </span>
                          ))}
                        </div>
                      )
                    )}
                  </div>

                  {canPatientModify && !isEditingThis && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => startEditScheduleTimes(s)}
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-night-card border border-slate-300 dark:border-white/15 text-xs font-bold flex items-center gap-1 hover:bg-slate-100"
                      >
                        <Pencil className="w-3 h-3" /> Change Times
                      </button>
                      {s.status === 'ACTIVE' && (
                        <button
                          type="button"
                          disabled={updatingScheduleId === s._id}
                          onClick={() => handleTogglePauseSchedule(s)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${
                            s.isPaused
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                          }`}
                        >
                          {s.isPaused ? <><Play className="w-3 h-3" /> Resume</> : <><Pause className="w-3 h-3" /> Pause</>}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Scheduled Reminders, Missed & History */}
      <div className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
            Your Medicine Reminders
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'upcoming', label: `Upcoming (${upcomingReminders.length})` },
              { id: 'missed', label: `Missed (${missedReminders.length})` },
              { id: 'history', label: `History (${historyReminders.length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReminderTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  reminderTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-white/10 text-gray-700 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const displayedReminders =
            reminderTab === 'missed'
              ? missedReminders
              : reminderTab === 'history'
                ? historyReminders
                : upcomingReminders;

          if (displayedReminders.length === 0) {
            return (
              <div className="py-12 text-center text-gray-500 dark:text-slate-400">
                <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-medium">
                  {reminderTab === 'missed'
                    ? 'No missed reminders. Great job staying on track!'
                    : reminderTab === 'history'
                      ? 'No reminder history recorded yet.'
                      : 'No upcoming reminders right now.'}
                </p>
              </div>
            );
          }

          return (
          <div className="space-y-3">
            {displayedReminders.map((rem) => {
              const isActionable = ['PENDING', 'NOTIFIED', 'SNOOZED', 'MISSED'].includes(rem.status);
              return (
                <div
                  key={rem._id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 dark:text-white">{rem.medicineName}</span>
                      {rem.dosage && (
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">({rem.dosage})</span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold capitalize bg-slate-200/70 dark:bg-white/10">
                        {rem.period} · {rem.scheduledTimeLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          rem.status === 'TAKEN'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : rem.status === 'MISSED' || rem.status === 'CANCELLED'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : rem.status === 'NOTIFIED'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                            : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {rem.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-slate-400">
                      Scheduled: {new Date(rem.scheduledAt).toLocaleString()}
                      {rem.actionAt ? ` · Recorded: ${new Date(rem.actionAt).toLocaleString()}` : ''}
                    </p>
                    {rem.instructions && (
                      <p className="text-xs text-gray-500 dark:text-slate-400">{rem.instructions}</p>
                    )}
                  </div>

                  {isActionable && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={actionId === rem._id}
                        onClick={() => handleReminderAction(rem._id, 'TAKEN')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Taken
                      </button>
                      {rem.status !== 'MISSED' && (
                        <button
                          type="button"
                          disabled={actionId === rem._id}
                          onClick={() => handleReminderAction(rem._id, 'SNOOZED')}
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <AlarmClock className="w-3.5 h-3.5" /> Snooze
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actionId === rem._id}
                        onClick={() => handleReminderAction(rem._id, 'SKIPPED')}
                        className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-gray-800 dark:text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <SkipForward className="w-3.5 h-3.5" /> Skip
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          );
        })()}
      </div>
    </div>
  );
}
