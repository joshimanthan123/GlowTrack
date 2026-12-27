import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../components/ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { authService, adminService, appointmentService } from '../services/api';
import { LoadingSpinner } from '../components/doctor/DoctorUI';
import { ProfilePhotoManager } from '../components/ProfilePhotoManager';
import { User, Building2, Clock, Sun, Moon, Monitor, LogOut, CheckCircle2, Loader2, Shield } from 'lucide-react';

export default function DoctorProfile() {
  const { themeMode, setThemeMode } = useTheme();
  const { logout, setUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [clinic, setClinic] = useState(null);
  const [availability, setAvailability] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [profile, clinicData, avail] = await Promise.all([
          authService.getProfile(),
          adminService.getClinicSettings().catch(() => null),
          appointmentService.getAvailability().catch(() => null)
        ]);
        setName(profile.name || '');
        setEmail(profile.email || '');
        setMobileNumber(profile.mobileNumber || '');
        setClinic(clinicData);
        setAvailability(avail);
      } catch (err) {
        setError(err.message || 'Unable to load doctor profile');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!name.trim()) {
      setError('Name is required');
      return;
    }
    if (password && password.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }

    setSaving(true);
    try {
      const payload = { name: name.trim(), mobileNumber: mobileNumber.trim() };
      if (password) payload.password = password;
      const updated = await authService.updateProfile(payload);
      if (setUser) setUser((prev) => ({ ...(prev || {}), ...updated }));
      setPassword('');
      setSuccess('Profile updated successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/doctor/login');
  };

  if (loading) return <LoadingSpinner label="Loading profile & settings..." />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Profile &amp; Settings</h1>
        <p className="gt-secondary mt-1">
          Manage your clinician account, password, clinic schedule summary, and display theme.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-3">
          <ProfilePhotoManager />
        </div>
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-5"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-black/5 dark:border-white/5">
            <User className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
            <h2 className="gt-card-title">Clinician Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gt-label">Full Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="gt-input" required />
            </div>
            <div>
              <label className="gt-label">Email (Read-Only)</label>
              <input type="email" value={email} disabled className="gt-input" />
            </div>
            <div>
              <label className="gt-label">Phone Number</label>
              <input type="tel" value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} placeholder="+91 ..." className="gt-input" />
            </div>
            <div>
              <label className="gt-label">New Password (Optional)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="gt-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-sm font-bold shadow flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile Changes
          </button>
        </form>

        <div className="space-y-6">
          {/* Clinic & Schedule Summary */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
              <h2 className="gt-card-title">Clinic &amp; Schedule</h2>
            </div>
            {clinic && (
              <div className="text-xs text-gray-600 dark:text-slate-300 space-y-1">
                <div className="font-bold text-sm text-day-text dark:text-night-text">{clinic.clinicName}</div>
                <div>{clinic.address}</div>
                <div>Hours: {clinic.workingHours}</div>
              </div>
            )}
            {availability && (
              <div className="pt-2 border-t border-black/5 dark:border-white/5 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <Clock className="w-3.5 h-3.5 text-day-primaryText dark:text-night-primary" />
                  Fee: ${(availability.consultationFee ?? 50).toFixed(2)}
                </div>
                <div className="text-gray-600 dark:text-slate-300">
                  Days: {(availability.availableDays || []).join(', ')}
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/doctor/appointments?tab=AVAILABILITY')}
                  className="text-day-primaryText dark:text-night-primary font-bold hover:underline pt-1"
                >
                  Edit Availability &amp; Fee →
                </button>
              </div>
            )}
          </div>

          {/* Theme */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-3">
            <h2 className="gt-card-title">Appearance</h2>
            <div className="space-y-2">
              {[
                { id: 'auto', label: 'Automatic (Day / Night)', icon: Monitor },
                { id: 'light', label: 'Light Mode', icon: Sun },
                { id: 'dark', label: 'Dark Mode', icon: Moon }
              ].map((t) => {
                const Icon = t.icon;
                const active = themeMode === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeMode(t.id)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
                      active
                        ? 'bg-day-primary/15 border-day-primaryText text-day-primaryText dark:bg-night-primary/15 dark:border-night-primary dark:text-night-primary'
                        : 'border-black/10 dark:border-white/10 text-gray-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sign Out */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-slate-400">
              <Shield className="w-4 h-4" />
              Session
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
