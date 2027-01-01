import React, { useState, useEffect } from 'react';
import { developerService } from '../services/api';
import { LoadingSpinner } from '../components/doctor/DoctorUI';
import { Building2, Stethoscope, UserCheck, Calendar, FileText, AlertCircle, Check } from 'lucide-react';

export default function DeveloperClinic() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadClinic = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await developerService.getClinicOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load clinic overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClinic();
  }, []);

  const handleDoctorStatus = async (id, status) => {
    try {
      await developerService.updateUserStatus(id, status);
      setSuccess(`Doctor account updated to ${status}.`);
      setTimeout(() => setSuccess(''), 3000);
      loadClinic();
    } catch (err) {
      setError(err.message || 'Failed to update doctor status');
    }
  };

  if (loading) return <LoadingSpinner label="Loading Clinic Oversight..." />;

  const settings = data?.settings || {};
  const doctors = data?.doctors || [];
  const receptionists = data?.receptionists || [];
  const appointments = data?.recentAppointments || [];
  const prescriptions = data?.recentPrescriptions || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Clinic Management &amp; Oversight</h1>
        <p className="gt-secondary mt-1">
          Monitor clinic information, approve doctors, oversee receptionists, appointments, and prescriptions.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-600 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 text-emerald-700 text-sm font-bold flex items-center gap-2">
          <Check className="w-4 h-4" /> {success}
        </div>
      )}

      {/* Clinic Info Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-2">
        <div className="flex items-center gap-2 text-indigo-600 font-extrabold">
          <Building2 className="w-5 h-5" /> {settings.clinicName || 'GlowTrack Clinic'}
        </div>
        <p className="text-xs text-gray-500">{settings.tagline}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div><strong>Address:</strong> {settings.address || '—'}</div>
          <div><strong>Contact:</strong> {settings.phone || '—'} | {settings.email || '—'}</div>
          <div><strong>Hours:</strong> {settings.workingHours || '—'}</div>
        </div>
      </div>

      {/* Doctors & Receptionists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-blue-600" /> Doctors ({doctors.length})
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {doctors.map((doc) => (
              <div key={doc._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{doc.name}</div>
                  <div className="text-gray-500">{doc.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-black/5 font-bold">{doc.status}</span>
                  {doc.status !== 'active' ? (
                    <button
                      type="button"
                      onClick={() => handleDoctorStatus(doc._id, 'active')}
                      className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDoctorStatus(doc._id, 'suspended')}
                      className="px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-700 font-bold"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-rose-600" /> Receptionists ({receptionists.length})
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {receptionists.map((rec) => (
              <div key={rec._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{rec.name}</div>
                  <div className="text-gray-500">{rec.email}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 font-bold">
                  {rec.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Appointments & Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" /> Recent Appointments
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {appointments.map((a) => (
              <div key={a._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 flex items-center justify-between">
                <div>
                  <div className="font-bold">{a.patientId?.name || 'Patient'} → Dr. {a.doctorId?.name || 'Doctor'}</div>
                  <div className="text-gray-500">{a.date} at {a.time}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 font-bold">{a.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
          <h2 className="font-extrabold flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-600" /> Recent Prescriptions
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {prescriptions.map((p) => (
              <div key={p._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 flex items-center justify-between">
                <div>
                  <div className="font-bold">{p.patientId?.name || 'Patient'} (Dr. {p.doctorId?.name || 'Doctor'})</div>
                  <div className="text-gray-500">{new Date(p.createdAt).toLocaleDateString()}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-bold">{p.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
