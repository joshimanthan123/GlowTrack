import React, { useState, useEffect, useMemo } from 'react';
import { prescriptionService, appointmentService } from '../services/api';
import { SearchBar, FilterDropdown, LoadingSpinner, EmptyState } from '../components/doctor/DoctorUI';
import { History, Calendar, FileText } from 'lucide-react';

export default function DoctorTreatments() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prescriptions, setPrescriptions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [patientFilter, setPatientFilter] = useState('ALL');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [rx, appts] = await Promise.all([
          prescriptionService.getPrescriptions(),
          appointmentService.getAppointments().catch(() => [])
        ]);
        setPrescriptions(Array.isArray(rx) ? rx : []);
        setAppointments(Array.isArray(appts) ? appts : []);
      } catch (err) {
        setError(err.message || 'Failed to load treatment history');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const patientOptions = useMemo(() => {
    const map = {};
    prescriptions.forEach((rx) => {
      if (rx.patientId?._id) map[rx.patientId._id] = rx.patientId.name;
    });
    return [
      { value: 'ALL', label: 'All Patients' },
      ...Object.entries(map).map(([id, name]) => ({ value: id, label: name }))
    ];
  }, [prescriptions]);

  const rows = useMemo(() => {
    return prescriptions.filter((rx) => {
      const pid = rx.patientId?._id || rx.patientId;
      if (patientFilter !== 'ALL' && pid !== patientFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${rx.patientId?.name || ''} ${rx.diagnosis || ''} ${rx.treatment || ''} ${rx.medicines || ''} ${rx.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [prescriptions, patientFilter, searchQuery]);

  if (loading) return <LoadingSpinner label="Loading treatment history..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Treatment History</h1>
        <p className="gt-secondary mt-1">
          Chronological record of patient diagnoses, prescribed medications, clinical notes, and follow-up dates.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search patient, treatment, or medication..." className="flex-1" />
        <FilterDropdown value={patientFilter} onChange={setPatientFilter} options={patientOptions} className="sm:w-60" />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={History}
          title="No treatment history found"
          description="Issued prescriptions and treatment plans will appear here."
        />
      ) : (
        <div className="space-y-4">
          {rows.map((rx) => {
            const pid = rx.patientId?._id || rx.patientId;
            const nextFollowUp = appointments
              .filter((a) => a.patientId?._id === pid && !['CANCELLED', 'REJECTED'].includes((a.status || '').toUpperCase()))
              .sort((a, b) => (a.date > b.date ? -1 : 1))[0];

            return (
              <div
                key={rx._id}
                className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/5 dark:border-white/5 pb-3">
                  <div>
                    <h3 className="text-base font-bold font-poppins text-day-text dark:text-night-text">
                      {rx.patientId?.name || 'Patient'} &mdash; {rx.diagnosis}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Prescribed {new Date(rx.createdAt).toLocaleDateString()}
                      {nextFollowUp && <span>&bull; Latest/Follow-up Visit: {nextFollowUp.date}</span>}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 w-fit">
                    Active Regimen
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Treatment Plan</span>
                    <p className="mt-1">{rx.treatment || 'Standard clinical routine'}</p>
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Prescribed Medication</span>
                    <p className="mt-1 whitespace-pre-line text-xs">{rx.medicines || 'Topical skincare routine only'}</p>
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" /> Doctor Notes
                    </span>
                    <p className="mt-1 text-xs text-gray-600 dark:text-slate-300">{rx.notes || rx.generalAdvice || '—'}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
