import React, { useState } from 'react';
import { prescriptionService } from '../../services/api';
import { Plus, Trash2, FileText, Loader2, CheckCircle2 } from 'lucide-react';

const emptyMed = () => ({ name: '', dosage: '', frequency: '', duration: '', instructions: '' });

export const PrescriptionForm = ({
  patients = [],
  initialPatientId = '',
  catalog = [],
  onCreated
}) => {
  const [patientId, setPatientId] = useState(initialPatientId || patients[0]?._id || '');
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

  const updateMed = (idx, field, val) => {
    setMedRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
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

    const formattedMeds = medRows
      .filter((m) => m.name.trim())
      .map((m) => {
        const parts = [m.name.trim()];
        if (m.dosage.trim()) parts.push(m.dosage.trim());
        if (m.frequency.trim()) parts.push(m.frequency.trim());
        if (m.duration.trim()) parts.push(`for ${m.duration.trim()}`);
        if (m.instructions.trim()) parts.push(`(${m.instructions.trim()})`);
        return parts.join(' — ');
      })
      .join('\n');

    const parseList = (str) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setSubmitting(true);
    try {
      const created = await prescriptionService.createPrescription({
        patientId: targetPatient,
        diagnosis: diagnosis.trim(),
        treatment: treatment.trim(),
        notes: notes.trim(),
        medicines: formattedMeds,
        generalAdvice: generalAdvice.trim(),
        morningRoutine: parseList(morningRoutine),
        eveningRoutine: parseList(eveningRoutine)
      });

      setSuccess('Prescription issued and saved to patient profile.');
      setDiagnosis('');
      setTreatment('');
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
            <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-night-bg/40 border border-black/5 dark:border-white/5 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center">
              <input
                type="text"
                placeholder="Medicine name"
                value={row.name}
                onChange={(e) => updateMed(idx, 'name', e.target.value)}
                className="gt-input py-2 text-sm sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Dosage (e.g. 0.025%)"
                value={row.dosage}
                onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Frequency (e.g. Nightly)"
                value={row.frequency}
                onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                className="gt-input py-2 text-sm"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Duration (4 wks)"
                  value={row.duration}
                  onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                  className="gt-input py-2 text-sm"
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
                className="gt-input py-2 text-sm sm:col-span-5"
              />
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

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white font-bold text-sm shadow flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
        {submitting ? 'Issuing Prescription...' : 'Issue Prescription'}
      </button>
    </form>
  );
};
