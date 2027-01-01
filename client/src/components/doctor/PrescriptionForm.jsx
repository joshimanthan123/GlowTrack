import React, { useState, useEffect } from 'react';
import { prescriptionService, pharmacyService, appointmentService, medicineReminderService } from '../../services/api';
import { Plus, Trash2, FileText, Loader2, CheckCircle2, Save, Clock } from 'lucide-react';

const DEFAULT_PERIOD_TIMES = {
  morning: '08:00',
  afternoon: '13:00',
  evening: '18:00',
  night: '21:30'
};

const FREQUENCY_PRESETS = [
  { label: 'Once Daily (Morning)', frequency: 'Once daily', periods: ['morning'] },
  { label: 'Once Daily (Night)', frequency: 'Once daily at night', periods: ['night'] },
  { label: 'Twice Daily (AM/PM)', frequency: 'Twice daily', periods: ['morning', 'night'] },
  { label: 'Three Times Daily', frequency: 'Three times daily', periods: ['morning', 'afternoon', 'night'] },
  { label: 'Four Times Daily', frequency: 'Four times daily', periods: ['morning', 'afternoon', 'evening', 'night'] }
];

const emptyMed = () => ({
  medicineId: '',
  medicineName: '',
  dosage: '',
  frequency: '',
  duration: '',
  quantity: 1,
  instructions: '',
  administrationPeriods: [],
  configureTimesNow: true,
  reminderTimes: { ...DEFAULT_PERIOD_TIMES }
});

const PERIOD_OPTIONS = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' }
];

export const PrescriptionForm = ({
  patients = [],
  initialPatientId = '',
  catalog = [],
  onCreated
}) => {
  const [patientId, setPatientId] = useState(initialPatientId || patients[0]?._id || '');
  const [appointmentId, setAppointmentId] = useState('');
  const [patientAppts, setPatientAppts] = useState([]);
  const [pharmacyMeds, setPharmacyMeds] = useState([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [medRows, setMedRows] = useState([emptyMed()]);
  const [morningRoutine, setMorningRoutine] = useState('');
  const [eveningRoutine, setEveningRoutine] = useState('');
  const [notes, setNotes] = useState('');
  const [generalAdvice, setGeneralAdvice] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [patientScheduleInfo, setPatientScheduleInfo] = useState({ timezone: 'UTC', schedules: [] });

  useEffect(() => {
    pharmacyService.getMedicines().then((list) => setPharmacyMeds(Array.isArray(list) ? list : [])).catch(() => {});
    appointmentService.getAppointments().then((appts) => setPatientAppts(Array.isArray(appts) ? appts : [])).catch(() => {});
  }, []);

  useEffect(() => {
    const activePid = patientId || initialPatientId;
    if (!activePid) {
      setPatientScheduleInfo({ timezone: 'UTC', schedules: [] });
      return;
    }
    medicineReminderService
      .getPatientPreferredSchedule(activePid)
      .then((res) => setPatientScheduleInfo(res || { timezone: 'UTC', schedules: [] }))
      .catch(() => setPatientScheduleInfo({ timezone: 'UTC', schedules: [] }));
  }, [patientId, initialPatientId]);

  const applyPreferredTimesToMed = (idx) => {
    const preferredByPeriod = { ...DEFAULT_PERIOD_TIMES };
    (patientScheduleInfo.schedules || []).forEach((s) => {
      const slots = (s.approvedSlots && s.approvedSlots.length > 0) ? s.approvedSlots : (s.proposedSlots || []);
      slots.forEach((sl) => {
        if (sl.period && sl.time) preferredByPeriod[sl.period] = sl.time;
      });
    });
    setMedRows((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, configureTimesNow: true, reminderTimes: preferredByPeriod } : row
      )
    );
  };

  const applyFrequencyPreset = (idx, presetLabel) => {
    const preset = FREQUENCY_PRESETS.find((p) => p.label === presetLabel);
    if (!preset) return;
    setMedRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, frequency: preset.frequency, administrationPeriods: [...preset.periods] }
          : row
      )
    );
  };

  const updateMedTime = (idx, period, timeVal) => {
    setMedRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, reminderTimes: { ...(row.reminderTimes || DEFAULT_PERIOD_TIMES), [period]: timeVal } }
          : row
      )
    );
  };

  const updateMed = (idx, field, val) => {
    setMedRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const togglePeriod = (idx, periodId) => {
    setMedRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const current = Array.isArray(row.administrationPeriods) ? row.administrationPeriods : [];
        const next = current.includes(periodId)
          ? current.filter((p) => p !== periodId)
          : [...current, periodId];
        return { ...row, administrationPeriods: next };
      })
    );
  };

  const selectCatalogueMed = (idx, medId) => {
    const found = pharmacyMeds.find((m) => m._id === medId);
    setMedRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              medicineId: medId,
              medicineName: found ? found.name : row.medicineName,
              dosage: found?.strength || row.dosage
            }
          : row
      )
    );
  };

  const addMedRow = () => setMedRows((prev) => [...prev, emptyMed()]);
  const removeMedRow = (idx) => setMedRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const appendCatalogProduct = (productName, target = 'morning') => {
    if (!productName) return;
    if (target === 'morning') {
      setMorningRoutine((prev) => (prev ? `${prev}, ${productName}` : productName));
    } else {
      setEveningRoutine((prev) => (prev ? `${prev}, ${productName}` : productName));
    }
  };

  const submitWithStatus = async (rxStatus) => {
    setError('');
    setSuccess('');

    const targetPatient = patientId || initialPatientId || patients[0]?._id;
    if (!targetPatient) {
      setError('Please select a patient.');
      return;
    }
    if (!diagnosis.trim()) {
      setError('Diagnosis is required.');
      return;
    }

    const structuredItems = medRows
      .filter((m) => (m.medicineName || '').trim())
      .map((m) => {
        const periods = Array.isArray(m.administrationPeriods) ? m.administrationPeriods : [];
        const reminderSlots =
          m.configureTimesNow && periods.length > 0
            ? periods.map((p) => ({
                period: p,
                time: (m.reminderTimes && m.reminderTimes[p]) || DEFAULT_PERIOD_TIMES[p] || '08:00'
              }))
            : [];
        return {
          medicineId: m.medicineId || null,
          medicineName: m.medicineName.trim(),
          dosage: m.dosage.trim(),
          frequency: m.frequency.trim(),
          duration: m.duration.trim(),
          quantity: Math.max(1, Number(m.quantity) || 1),
          instructions: m.instructions.trim(),
          administrationPeriods: periods,
          reminderSlots,
          timezone: patientScheduleInfo.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        };
      });

    const parseList = (str) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setSubmitting(true);
    try {
      const created = await prescriptionService.createPrescription({
        patientId: targetPatient,
        appointmentId: appointmentId || null,
        diagnosis: diagnosis.trim(),
        treatment: treatment.trim(),
        notes: notes.trim(),
        items: structuredItems,
        generalAdvice: generalAdvice.trim(),
        morningRoutine: parseList(morningRoutine),
        eveningRoutine: parseList(eveningRoutine),
        status: rxStatus
      });

      setSuccess(rxStatus === 'DRAFT' ? 'Prescription saved as draft.' : 'Prescription finalized and sent to clinic pharmacy.');
      setDiagnosis('');
      setTreatment('');
      setAppointmentId('');
      setMedRows([emptyMed()]);
      setMorningRoutine('');
      setEveningRoutine('');
      setNotes('');
      setGeneralAdvice('');
      if (onCreated) onCreated(created);
    } catch (err) {
      setError(err.message || 'Failed to save prescription');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitWithStatus('FINALIZED');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {success}
        </div>
      )}

      {!initialPatientId && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="gt-label">Patient</label>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              className="gt-input"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} {p.skinType ? `(${p.skinType} Skin)` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="gt-label">Linked Appointment (Optional)</label>
            <select
              value={appointmentId}
              onChange={(e) => setAppointmentId(e.target.value)}
              className="gt-input"
            >
              <option value="">None</option>
              {patientAppts
                .filter((a) => !patientId || a.patientId?._id === patientId)
                .map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.date} {a.time} ({a.status})
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="gt-label">Clinical Diagnosis *</label>
          <input
            type="text"
            required
            placeholder="e.g., Mild Inflammatory Acne"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            className="gt-input"
          />
        </div>
        <div>
          <label className="gt-label">Treatment Plan</label>
          <input
            type="text"
            placeholder="e.g., 8-week barrier repair & retinoid"
            value={treatment}
            onChange={(e) => setTreatment(e.target.value)}
            className="gt-input"
          />
        </div>
      </div>

      {/* Patient's Current Preferred Schedule Preview */}
      {patientScheduleInfo.schedules?.length > 0 && (
        <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/20 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-night-primary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Patient&apos;s Preferred Medication Schedule ({patientScheduleInfo.timezone || 'UTC'})
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {patientScheduleInfo.schedules.slice(0, 4).map((s) => {
              const slots = (s.approvedSlots && s.approvedSlots.length > 0) ? s.approvedSlots : (s.proposedSlots || []);
              return (
                <div key={s._id} className="px-3 py-1.5 rounded-xl bg-white dark:bg-night-card text-xs border border-black/5 dark:border-white/10">
                  <span className="font-bold">{s.medicineName}:</span>{' '}
                  <span className="text-gray-600 dark:text-slate-300">
                    {slots.length > 0
                      ? slots.map((sl) => `${sl.period} ${sl.time}`).join(', ')
                      : (s.prescribedPeriods || []).join(', ')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Medications */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="gt-label mb-0">Prescribed Medications</label>
          <button
            type="button"
            onClick={addMedRow}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Medicine
          </button>
        </div>

        <div className="space-y-2.5">
          {medRows.map((row, idx) => (
            <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-night-bg/40 border border-black/5 dark:border-white/5 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-center">
              {pharmacyMeds.length > 0 && (
                <select
                  value={row.medicineId}
                  onChange={(e) => selectCatalogueMed(idx, e.target.value)}
                  className="gt-input py-2 text-xs sm:col-span-6"
                >
                  <option value="">Select from Clinic Pharmacy Catalogue (or type custom below)...</option>
                  {pharmacyMeds.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} {m.strength} — Stock: {m.availableStock} (₹{Number(m.unitPrice || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                placeholder="Medicine name"
                value={row.medicineName}
                onChange={(e) => updateMed(idx, 'medicineName', e.target.value)}
                className="gt-input py-2 text-sm sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Dosage (0.025%)"
                value={row.dosage}
                onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Frequency"
                value={row.frequency}
                onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Duration"
                value={row.duration}
                onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  title="Quantity"
                  value={row.quantity}
                  onChange={(e) => updateMed(idx, 'quantity', Number(e.target.value))}
                  className="gt-input py-2 text-sm w-20"
                />
                {medRows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMedRow(idx)}
                    aria-label="Remove medicine"
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="Instructions (e.g. Pea-sized amount on dry skin)"
                value={row.instructions}
                onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                className="gt-input py-2 text-sm sm:col-span-6"
              />
              <div className="sm:col-span-6 space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-gray-500 dark:text-slate-400">
                    Frequency Preset:
                  </span>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      applyFrequencyPreset(idx, e.target.value);
                      e.target.value = '';
                    }}
                    className="gt-input py-1.5 px-2.5 text-xs w-auto"
                  >
                    <option value="">Choose frequency preset...</option>
                    {FREQUENCY_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>{p.label}</option>
                    ))}
                  </select>
                  {patientScheduleInfo.schedules?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => applyPreferredTimesToMed(idx)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-violet-500/15 text-violet-700 dark:text-night-primary hover:bg-violet-500/25"
                    >
                      Use Patient&apos;s Preferred Times
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-gray-500 dark:text-slate-400">
                    Reminder Periods:
                  </span>
                  {PERIOD_OPTIONS.map((p) => {
                    const selected = (row.administrationPeriods || []).includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePeriod(idx, p.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                          selected
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white dark:bg-night-card text-gray-700 dark:text-slate-300 border-black/10 dark:border-white/10 hover:bg-black/5'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {(row.administrationPeriods || []).length > 0 && (
                  <div className="p-3 rounded-xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-day-text dark:text-night-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(row.configureTimesNow)}
                        onChange={(e) => updateMed(idx, 'configureTimesNow', e.target.checked)}
                        className="rounded"
                      />
                      Configure exact reminder times now (uncheck to let patient choose times first)
                    </label>
                    {row.configureTimesNow && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(row.administrationPeriods || []).map((period) => (
                          <div key={period} className="space-y-1">
                            <span className="text-[11px] font-bold uppercase text-gray-500 dark:text-slate-400">
                              {period}
                            </span>
                            <input
                              type="time"
                              value={(row.reminderTimes && row.reminderTimes[period]) || DEFAULT_PERIOD_TIMES[period] || '08:00'}
                              onChange={(e) => updateMedTime(idx, period, e.target.value)}
                              className="gt-input py-1.5 px-2 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AM / PM Routine */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="gt-label">Morning Routine (comma-separated)</label>
          <input
            type="text"
            placeholder="Gentle Cleanser, Vitamin C Serum, SPF 50"
            value={morningRoutine}
            onChange={(e) => setMorningRoutine(e.target.value)}
            className="gt-input text-sm"
          />
          {catalog.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                appendCatalogProduct(e.target.value, 'morning');
                e.target.value = '';
              }}
              className="gt-input py-2 text-xs"
            >
              <option value="">+ Quick-add from clinic catalog (AM)...</option>
              {catalog.map((c) => (
                <option key={c._id} value={c.name}>{c.name} ({c.category})</option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="gt-label">Evening Routine (comma-separated)</label>
          <input
            type="text"
            placeholder="Hydrating Cleanser, Barrier Moisturizer"
            value={eveningRoutine}
            onChange={(e) => setEveningRoutine(e.target.value)}
            className="gt-input text-sm"
          />
          {catalog.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                appendCatalogProduct(e.target.value, 'evening');
                e.target.value = '';
              }}
              className="gt-input py-2 text-xs"
            >
              <option value="">+ Quick-add from clinic catalog (PM)...</option>
              {catalog.map((c) => (
                <option key={c._id} value={c.name}>{c.name} ({c.category})</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="gt-label">Clinical Notes</label>
          <textarea
            rows={3}
            placeholder="Internal observations or follow-up notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="gt-input text-sm"
          />
        </div>
        <div>
          <label className="gt-label">Patient Care Advice</label>
          <textarea
            rows={3}
            placeholder="Sun protection, patch testing, lifestyle guidance..."
            value={generalAdvice}
            onChange={(e) => setGeneralAdvice(e.target.value)}
            className="gt-input text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white font-bold text-sm shadow flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          {submitting ? 'Submitting...' : 'Finalize & Send to Pharmacy'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => submitWithStatus('DRAFT')}
          className="px-5 py-3 rounded-2xl border border-black/15 dark:border-white/15 font-bold text-sm flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          Save as Draft
        </button>
      </div>
    </form>
  );
};
