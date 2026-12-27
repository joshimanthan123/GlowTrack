import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { appointmentService, prescriptionService, productService } from '../services/api';
import {
  SearchBar,
  FilterDropdown,
  LoadingSpinner,
  EmptyState,
  StatusBadge
} from '../components/doctor/DoctorUI';
import { PrescriptionForm } from '../components/doctor/PrescriptionForm';
import { PatientSkinJournalPanel } from '../components/doctor/PatientSkinJournalPanel';
import { Users, AlertTriangle, Calendar, FileText, MessageSquare, Sparkles } from 'lucide-react';

export default function PatientProgress() {
  const location = useLocation();
  const navigate = useNavigate();
  const selectId = location.state?.selectId || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [catalog, setCatalog] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [skinFilter, setSkinFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(selectId);
  const [profileTab, setProfileTab] = useState('overview'); // overview | consultations | prescriptions | prescribe

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [appts, rxList, catalogData] = await Promise.all([
        appointmentService.getAppointments(),
        prescriptionService.getPrescriptions().catch(() => []),
        productService.getCatalog().catch(() => [])
      ]);
      setAppointments(Array.isArray(appts) ? appts : []);
      setPrescriptions(Array.isArray(rxList) ? rxList : []);
      setCatalog(Array.isArray(catalogData) ? catalogData : []);
    } catch (err) {
      setError(err.message || 'Unable to load assigned patients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignedPatients = useMemo(() => {
    const map = {};
    appointments.forEach((a) => {
      const p = a.patientId;
      if (p?._id) {
        if (!map[p._id]) {
          map[p._id] = { ...p, appointmentCount: 0, lastVisit: a.date };
        }
        map[p._id].appointmentCount += 1;
        if (a.date > map[p._id].lastVisit) map[p._id].lastVisit = a.date;
      }
    });
    return Object.values(map);
  }, [appointments]);

  const filteredPatients = useMemo(() => {
    return assignedPatients.filter((p) => {
      if (skinFilter !== 'ALL' && (p.skinType || 'Normal') !== skinFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          (p.name || '').toLowerCase().includes(q) ||
          (p.email || '').toLowerCase().includes(q) ||
          (p.skinConcerns || []).join(' ').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [assignedPatients, skinFilter, searchQuery]);

  const selectedPatient = useMemo(() => {
    if (!filteredPatients.length) return null;
    return filteredPatients.find((p) => p._id === selectedId) || filteredPatients[0];
  }, [filteredPatients, selectedId]);

  const patientAppointments = useMemo(() => {
    if (!selectedPatient) return [];
    return appointments.filter((a) => a.patientId?._id === selectedPatient._id);
  }, [appointments, selectedPatient]);

  const patientPrescriptions = useMemo(() => {
    if (!selectedPatient) return [];
    return prescriptions.filter((rx) => (rx.patientId?._id || rx.patientId) === selectedPatient._id);
  }, [prescriptions, selectedPatient]);

  if (loading) {
    return <LoadingSpinner label="Loading assigned patients..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">My Patients</h1>
        <p className="gt-secondary mt-1">
          View assigned patient profiles, skin concerns, allergies, consultation history, and prescriptions.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      {assignedPatients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No assigned patients yet"
          description="Patients appear here automatically once they book a consultation with you."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Directory */}
          <div className="lg:col-span-4 space-y-3">
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search patient or concern..." />
            <FilterDropdown
              value={skinFilter}
              onChange={setSkinFilter}
              options={[
                { value: 'ALL', label: 'All Skin Types' },
                { value: 'Oily', label: 'Oily' },
                { value: 'Dry', label: 'Dry' },
                { value: 'Combination', label: 'Combination' },
                { value: 'Normal', label: 'Normal' },
                { value: 'Sensitive', label: 'Sensitive' }
              ]}
            />

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredPatients.map((p) => {
                const active = selectedPatient?._id === p._id;
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => setSelectedId(p._id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-3 ${
                      active
                        ? 'bg-day-primary/15 border-day-primaryText/40 dark:bg-night-primary/15 dark:border-night-primary/40 shadow-sm'
                        : 'bg-white dark:bg-night-card border-black/5 dark:border-white/5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-2xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-black uppercase text-sm shrink-0">
                      {(p.name || 'P').charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-day-text dark:text-night-text truncate">{p.name}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">
                        {p.skinType || 'Normal'} Skin &bull; {p.appointmentCount} visit(s)
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Profile View */}
          <div className="lg:col-span-8">
            {selectedPatient && (
              <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-black/5 dark:border-white/5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-black text-xl uppercase shrink-0">
                      {(selectedPatient.name || 'P').charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">
                        {selectedPatient.name}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-slate-400">
                        {selectedPatient.email}
                        {selectedPatient.age ? ` • Age ${selectedPatient.age}` : ''}
                        {selectedPatient.gender ? ` • ${selectedPatient.gender}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/doctor/chat')}
                    className="px-4 py-2 rounded-xl bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary text-xs font-bold flex items-center gap-1.5 w-fit"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message Patient
                  </button>
                </div>

                {/* Profile Tabs */}
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  {[
                    { id: 'overview', label: 'Skin Profile' },
                    { id: 'journal', label: 'Skin Journal' },
                    { id: 'consultations', label: `Consultations (${patientAppointments.length})` },
                    { id: 'prescriptions', label: `Prescriptions (${patientPrescriptions.length})` },
                    { id: 'prescribe', label: '+ Issue Prescription' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setProfileTab(t.id)}
                      className={`px-3.5 py-2 rounded-xl transition-all ${
                        profileTab === t.id
                          ? 'bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-night-bg/60 text-gray-700 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {profileTab === 'overview' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-1">
                      <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Skin Type</span>
                      <div className="font-bold text-base">{selectedPatient.skinType || 'Normal'}</div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-1">
                      <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Skin Concerns</span>
                      <div className="font-semibold">
                        {(selectedPatient.skinConcerns || []).length ? selectedPatient.skinConcerns.join(', ') : 'None recorded'}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/15 space-y-1">
                      <span className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Known Allergies
                      </span>
                      <div className="font-semibold text-rose-800 dark:text-rose-200">
                        {(selectedPatient.allergies || []).length ? selectedPatient.allergies.join(', ') : 'No known allergies'}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-1">
                      <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Skin Goals
                      </span>
                      <div className="font-semibold">
                        {(selectedPatient.skinGoals || []).length ? selectedPatient.skinGoals.join(', ') : 'General skin health'}
                      </div>
                    </div>
                  </div>
                )}

                {profileTab === 'journal' && (
                  <PatientSkinJournalPanel patientId={selectedPatient._id} />
                )}

                {profileTab === 'consultations' && (
                  <div className="space-y-3">
                    {patientAppointments.map((a) => (
                      <div key={a._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                        <div>
                          <div className="font-bold flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-day-primaryText dark:text-night-primary" />
                            {a.date} at {a.time}
                          </div>
                          <div className="text-xs text-gray-600 dark:text-slate-300 mt-1">
                            {a.consultationType} &bull; {a.reason || a.notes || 'Consultation'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={a.status} />
                          <StatusBadge status={a.paymentStatus} prefix="Pay: " />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {profileTab === 'prescriptions' && (
                  patientPrescriptions.length === 0 ? (
                    <EmptyState
                      icon={FileText}
                      title="No prescriptions issued yet"
                      description="Use the '+ Issue Prescription' tab to prescribe a treatment plan for this patient."
                    />
                  ) : (
                    <div className="space-y-3">
                      {patientPrescriptions.map((rx) => (
                        <div key={rx._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 space-y-2 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{rx.diagnosis}</span>
                            <span className="text-xs text-gray-500 dark:text-slate-400">
                              {new Date(rx.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          {rx.treatment && <p className="text-xs text-gray-600 dark:text-slate-300">Treatment: {rx.treatment}</p>}
                          {rx.medicines && <pre className="text-xs whitespace-pre-wrap font-sans bg-white dark:bg-night-card p-2.5 rounded-xl border border-black/5 dark:border-white/5">{rx.medicines}</pre>}
                        </div>
                      ))}
                    </div>
                  )
                )}

                {profileTab === 'prescribe' && (
                  <PrescriptionForm
                    initialPatientId={selectedPatient._id}
                    catalog={catalog}
                    onCreated={(created) => {
                      setPrescriptions((prev) => [created, ...prev]);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
