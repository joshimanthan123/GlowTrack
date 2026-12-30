import React, { useState, useEffect, useMemo } from 'react';
import { appointmentService, prescriptionService, productService, medicineReminderService } from '../services/api';
import { PrescriptionForm } from '../components/doctor/PrescriptionForm';
import { SearchBar, LoadingSpinner, EmptyState, StatusBadge } from '../components/doctor/DoctorUI';
import { FileText, Printer, X, Check, Ban, BellRing } from 'lucide-react';

export default function DoctorPrescriptions() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRx, setSelectedRx] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [rxList, appts, cat] = await Promise.all([
          prescriptionService.getPrescriptions(),
          appointmentService.getAppointments().catch(() => []),
          productService.getCatalog().catch(() => [])
        ]);
        setPrescriptions(Array.isArray(rxList) ? rxList : []);
        setCatalog(Array.isArray(cat) ? cat : []);

        const pMap = {};
        (Array.isArray(appts) ? appts : []).forEach((a) => {
          if (a.patientId?._id) pMap[a.patientId._id] = a.patientId;
        });
        setPatients(Object.values(pMap));
      } catch (err) {
        setError(err.message || 'Failed to load prescriptions');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredRx = useMemo(() => {
    if (!searchQuery.trim()) return prescriptions;
    const q = searchQuery.toLowerCase();
    return prescriptions.filter((rx) => {
      const pName = (rx.patientId?.name || '').toLowerCase();
      const diag = (rx.diagnosis || '').toLowerCase();
      const meds = (rx.medicines || '').toLowerCase();
      return pName.includes(q) || diag.includes(q) || meds.includes(q);
    });
  }, [prescriptions, searchQuery]);

  if (loading) return <LoadingSpinner label="Loading prescriptions..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Prescriptions</h1>
        <p className="gt-secondary mt-1">
          Issue clinical dermatology prescriptions, assign AM/PM routines, and print patient records.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Composer */}
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <h2 className="gt-card-title">New Clinical Prescription</h2>
          {patients.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No assigned patients yet"
              description="Once a patient books a consultation with you, you can issue prescriptions here."
            />
          ) : (
            <PrescriptionForm
              patients={patients}
              catalog={catalog}
              onCreated={async () => {
                const fresh = await prescriptionService.getPrescriptions().catch(() => []);
                if (Array.isArray(fresh)) setPrescriptions(fresh);
              }}
            />
          )}
        </div>

        {/* History */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <h2 className="gt-card-title">Issued History ({prescriptions.length})</h2>
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search patient or diagnosis..." />

            {filteredRx.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-slate-400 py-6 text-center">No matching prescriptions.</p>
            ) : (
              <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                {filteredRx.map((rx) => (
                  <div
                    key={rx._id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 border border-black/5 dark:border-white/5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-day-text dark:text-night-text">
                            {rx.patientId?.name || 'Patient'}
                          </span>
                          {rx.prescriptionCode && <span className="text-[11px] font-mono text-gray-500">{rx.prescriptionCode}</span>}
                          <StatusBadge status={rx.status || 'FINALIZED'} />
                          {rx.pharmacyStatus && <StatusBadge status={rx.pharmacyStatus} prefix="Rx: " />}
                          {rx.timingStatus && rx.timingStatus !== 'NOT_REQUESTED' && (
                            <StatusBadge status={rx.timingStatus} prefix="Timing: " />
                          )}
                        </div>
                        <div className="text-xs font-semibold text-day-primaryText dark:text-night-primary mt-0.5">
                          {rx.diagnosis} (v{rx.version || 1})
                        </div>
                      </div>
                      <span className="text-[11px] text-gray-500 dark:text-slate-400">
                        {new Date(rx.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {rx.treatment && (
                      <p className="text-xs text-gray-600 dark:text-slate-300">Plan: {rx.treatment}</p>
                    )}
                    {rx.substitutionRequest?.status === 'PENDING' && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2">
                        <div className="font-bold text-amber-800 dark:text-amber-300">
                          Substitution Requested: {rx.substitutionRequest.suggestedMedicineName}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await prescriptionService.reviewSubstitution(rx._id, 'APPROVE');
                              const fresh = await prescriptionService.getPrescriptions();
                              setPrescriptions(fresh);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await prescriptionService.reviewSubstitution(rx._id, 'REJECT');
                              const fresh = await prescriptionService.getPrescriptions();
                              setPrescriptions(fresh);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRx(rx)}
                        className="text-xs font-bold text-day-primaryText dark:text-night-primary hover:underline flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        View &amp; Print
                      </button>
                      {rx.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await prescriptionService.updatePrescription(rx._id, { status: 'FINALIZED' });
                            const fresh = await prescriptionService.getPrescriptions();
                            setPrescriptions(fresh);
                          }}
                          className="text-xs font-bold text-emerald-600 hover:underline"
                        >
                          Finalize &amp; Send
                        </button>
                      )}
                      {rx.status === 'FINALIZED' &&
                        rx.timingStatus === 'NOT_REQUESTED' &&
                        (rx.items || []).some((i) => i.administrationPeriods?.length > 0) && (
                          <button
                            type="button"
                            onClick={async () => {
                              await medicineReminderService.requestTiming(rx._id);
                              const fresh = await prescriptionService.getPrescriptions();
                              setPrescriptions(fresh);
                            }}
                            className="text-xs font-bold text-violet-600 hover:underline flex items-center gap-1"
                          >
                            <BellRing className="w-3 h-3" /> Send Timing Request
                          </button>
                        )}
                      {rx.status !== 'CANCELLED' && rx.pharmacyStatus !== 'DISPENSED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await prescriptionService.cancelPrescription(rx._id, 'Cancelled by doctor');
                            const fresh = await prescriptionService.getPrescriptions();
                            setPrescriptions(fresh);
                          }}
                          className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Print / Detail Modal */}
      {selectedRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 sm:p-8 space-y-5 animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-black/10 dark:border-white/10 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-day-primaryText dark:text-night-primary">
                  GlowTrack Dermatology Prescription
                </span>
                <h3 className="text-xl font-bold font-poppins mt-1">
                  {selectedRx.patientId?.name || 'Patient'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Issued {new Date(selectedRx.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRx(null)}
                className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Diagnosis</span>
                <p className="font-bold text-base">{selectedRx.diagnosis}</p>
              </div>
              {selectedRx.treatment && (
                <div>
                  <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Treatment Plan</span>
                  <p>{selectedRx.treatment}</p>
                </div>
              )}
              {selectedRx.medicines && (
                <div>
                  <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Medications</span>
                  <pre className="mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 whitespace-pre-wrap font-sans text-sm">
                    {selectedRx.medicines}
                  </pre>
                </div>
              )}
              {(selectedRx.morningRoutine?.length > 0 || selectedRx.eveningRoutine?.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40">
                    <div className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Morning (AM)</div>
                    <p className="text-xs mt-1">{selectedRx.morningRoutine?.join(', ') || '—'}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40">
                    <div className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Evening (PM)</div>
                    <p className="text-xs mt-1">{selectedRx.eveningRoutine?.join(', ') || '—'}</p>
                  </div>
                </div>
              )}
              {selectedRx.generalAdvice && (
                <div>
                  <span className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400">Care Advice</span>
                  <p>{selectedRx.generalAdvice}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Print Prescription
              </button>
              <button
                type="button"
                onClick={() => setSelectedRx(null)}
                className="px-4 py-2 rounded-xl border border-black/10 dark:border-white/15 text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
