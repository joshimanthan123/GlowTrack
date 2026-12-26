import React, { useState, useEffect, useMemo } from 'react';
import { appointmentService, prescriptionService } from '../services/api';
import { SearchBar, LoadingSpinner, EmptyState, StatusBadge } from '../components/doctor/DoctorUI';
import { FolderHeart, AlertTriangle, Calendar, FileText, Info } from 'lucide-react';

export default function DoctorRecords() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [appts, rx] = await Promise.all([
          appointmentService.getAppointments(),
          prescriptionService.getPrescriptions().catch(() => [])
        ]);
        setAppointments(Array.isArray(appts) ? appts : []);
        setPrescriptions(Array.isArray(rx) ? rx : []);
      } catch (err) {
        setError(err.message || 'Unable to load patient records');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const patients = useMemo(() => {
    const map = {};
    appointments.forEach((a) => {
      if (a.patientId?._id) map[a.patientId._id] = a.patientId;
    });
    return Object.values(map).filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (p.name || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q);
    });
  }, [appointments, searchQuery]);

  const activePatient = patients.find((p) => p._id === selectedId) || patients[0] || null;
  const activeAppts = activePatient ? appointments.filter((a) => a.patientId?._id === activePatient._id) : [];
  const activeRx = activePatient ? prescriptions.filter((r) => (r.patientId?._id || r.patientId) === activePatient._id) : [];

  if (loading) return <LoadingSpinner label="Loading patient clinical records..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Patient Records</h1>
        <p className="gt-secondary mt-1">
          Structured dermatology records, skin profiles, allergies, consultation notes, and prescription history.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      {patients.length === 0 && !searchQuery ? (
        <EmptyState
          icon={FolderHeart}
          title="No patient records available"
          description="Clinical records appear once patients book consultations with you."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search patient record..." />
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {patients.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => setSelectedId(p._id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    activePatient?._id === p._id
                      ? 'bg-day-primary/15 border-day-primaryText/40 dark:bg-night-primary/15 dark:border-night-primary/40'
                      : 'bg-white dark:bg-night-card border-black/5 dark:border-white/5'
                  }`}
                >
                  <div className="font-bold text-sm">{p.name}</div>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    {p.skinType || 'Normal'} Skin &bull; {p.age ? `${p.age} yrs` : 'Age N/A'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            {activePatient && (
              <>
                {/* Basic Info & Allergies */}
                <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 dark:border-white/5 pb-3">
                    <div>
                      <h2 className="gt-card-title">{activePatient.name}</h2>
                      <p className="text-xs text-gray-500 dark:text-slate-400">
                        {activePatient.email} &bull; {activePatient.gender || 'Gender N/A'} &bull; {activePatient.age ? `Age ${activePatient.age}` : 'Age N/A'}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary">
                      {activePatient.skinType || 'Normal'} Skin
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-night-bg/40">
                      <div className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Skin Concerns</div>
                      <div className="font-semibold mt-1">
                        {(activePatient.skinConcerns || []).length ? activePatient.skinConcerns.join(', ') : 'None recorded'}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/15">
                      <div className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Allergies
                      </div>
                      <div className="font-semibold mt-1 text-rose-800 dark:text-rose-200">
                        {(activePatient.allergies || []).length ? activePatient.allergies.join(', ') : 'No known allergies'}
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-blue-500/5 border border-blue-500/15 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Daily self-logged skin journal photos are currently patient-private on the backend (<code>GET /skinlog</code> returns only the authenticated user&apos;s logs).
                    </span>
                  </div>
                </div>

                {/* Consultations & Doctor Notes */}
                <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
                  <h3 className="gt-card-title flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-day-primaryText dark:text-night-primary" />
                    Consultations &amp; Doctor Notes ({activeAppts.length})
                  </h3>
                  <div className="space-y-3">
                    {activeAppts.map((a) => (
                      <div key={a._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">{a.date} at {a.time} ({a.consultationType})</span>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="text-xs text-gray-600 dark:text-slate-300">
                          <strong>Notes / Reason:</strong> {a.notes || a.reason || 'None'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Treatment / Prescription History */}
                <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
                  <h3 className="gt-card-title flex items-center gap-2">
                    <FileText className="w-4 h-4 text-day-primaryText dark:text-night-primary" />
                    Issued Prescriptions ({activeRx.length})
                  </h3>
                  {activeRx.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-slate-400">No prescriptions recorded for this patient.</p>
                  ) : (
                    <div className="space-y-3">
                      {activeRx.map((rx) => (
                        <div key={rx._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-1.5 text-sm">
                          <div className="flex justify-between">
                            <span className="font-bold">{rx.diagnosis}</span>
                            <span className="text-xs text-gray-500 dark:text-slate-400">
                              {new Date(rx.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          {rx.treatment && <p className="text-xs text-gray-600 dark:text-slate-300">Treatment: {rx.treatment}</p>}
                          {rx.medicines && <p className="text-xs text-gray-700 dark:text-slate-200 whitespace-pre-line">{rx.medicines}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
