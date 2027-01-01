import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { authService, receptionistService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ProfilePhotoManager } from '../components/ProfilePhotoManager';
import { LoadingSpinner } from '../components/doctor/DoctorUI';
import {
  UserCircle,
  Building2,
  KeyRound,
  Bell,
  CheckCircle2,
  AlertCircle,
  Loader2,
  BadgeCheck,
  CalendarDays,
  Mail,
  Phone
} from 'lucide-react';

export default function ReceptionistProfile() {
  const { setUser } = useAuth();
  const [searchParams] = useSearchParams();
  const settingsRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profile, setProfile] = useState(null);
  const [clinic, setClinic] = useState(null);

  // Editable Profile Fields
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  // Password Change Fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Notification Preferences
  const [emailPreferences, setEmailPreferences] = useState({
    enabled: true,
    appointments: true,
    orders: true,
    prescriptions: true
  });

  useEffect(() => {
    const loadProfileData = async () => {
      try {
        setLoading(true);
        setError('');
        const [prof, clinicData] = await Promise.all([
          authService.getProfile(),
          receptionistService.getClinicSettings().catch(() => null)
        ]);
        setProfile(prof);
        setClinic(clinicData);
        setName(prof.name || '');
        setMobileNumber(prof.mobileNumber || '');
        if (prof.emailPreferences) {
          setEmailPreferences({
            enabled: prof.emailPreferences.enabled !== false,
            appointments: prof.emailPreferences.appointments !== false,
            orders: prof.emailPreferences.orders !== false,
            prescriptions: prof.emailPreferences.prescriptions !== false
          });
        }
      } catch (err) {
        setError(err.message || 'Unable to load receptionist profile');
      } finally {
        setLoading(false);
      }
    };
    loadProfileData();
  }, []);

  useEffect(() => {
    if (!loading && searchParams.get('tab') === 'settings' && settingsRef.current) {
      settingsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, searchParams]);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Full name is required');
      return;
    }
    setSavingProfile(true);
    setError('');
    try {
      const updated = await authService.updateProfile({
        name: name.trim(),
        mobileNumber: mobileNumber.trim()
      });
      setProfile((prev) => ({ ...(prev || {}), ...updated }));
      setUser((prev) => ({ ...(prev || {}), ...updated }));
      flashSuccess('Profile information updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Please enter your current password');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.updateProfile({
        currentPassword,
        password: newPassword
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      flashSuccess('Password changed successfully.');
    } catch (err) {
      setError(err.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setError('');
    try {
      const updated = await authService.updateProfile({ emailPreferences });
      setProfile((prev) => ({ ...(prev || {}), ...updated }));
      flashSuccess('Notification preferences saved.');
    } catch (err) {
      setError(err.message || 'Failed to update notification preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading receptionist profile..." />;

  const employeeId = profile?._id ? `REC-${String(profile._id).slice(-6).toUpperCase()}` : '—';
  const joiningDate = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : '—';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">My Profile</h1>
        <p className="gt-secondary mt-1">
          View your receptionist credentials, update personal details, change password, and manage notifications.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Profile Photo Upload / Edit / Delete */}
      <ProfilePhotoManager />

      {/* Overview & Edit Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Staff Summary Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/5 dark:border-white/5">
            <BadgeCheck className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
            <h2 className="gt-card-title">Staff Credentials</h2>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-xs font-bold uppercase text-gray-500">Employee ID</div>
              <div className="font-mono font-bold mt-0.5">{employeeId}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-gray-500">Designation</div>
              <div className="font-semibold mt-0.5 capitalize">{profile?.role || 'receptionist'}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-gray-500 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Assigned Clinic
              </div>
              <div className="font-semibold mt-0.5">{clinic?.clinicName || 'GlowTrack Clinical Skincare'}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-gray-500 flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5" /> Joining Date
              </div>
              <div className="font-semibold mt-0.5">{joiningDate}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-gray-500">Account Status</div>
              <span
                className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                  profile?.status === 'active'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-600'
                }`}
              >
                {profile?.status || 'active'}
              </span>
            </div>
          </div>
        </div>

        {/* Edit Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/5 dark:border-white/5">
            <UserCircle className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
            <h2 className="gt-card-title">Edit Profile</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gt-label">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="gt-input"
              />
            </div>
            <div>
              <label className="gt-label flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Email (Read-Only)
              </label>
              <input type="email" value={profile?.email || ''} disabled className="gt-input opacity-75" />
            </div>
            <div className="sm:col-span-2">
              <label className="gt-label flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> Phone Number
              </label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98765 43210"
                className="gt-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold shadow flex items-center gap-2 disabled:opacity-50"
          >
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile Changes
          </button>
        </form>
      </div>

      {/* Account Settings: Change Password & Notification Preferences */}
      <div ref={settingsRef} id="settings" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleChangePassword}
          className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/5 dark:border-white/5">
            <KeyRound className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
            <h2 className="gt-card-title">Change Password</h2>
          </div>

          <div>
            <label className="gt-label">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="gt-input"
            />
          </div>
          <div>
            <label className="gt-label">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="gt-input"
            />
          </div>
          <div>
            <label className="gt-label">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="gt-input"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="px-6 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"
          >
            {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>

        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-black/5 dark:border-white/5">
            <Bell className="w-5 h-5 text-day-primaryText dark:text-night-primary" />
            <h2 className="gt-card-title">Notification Preferences</h2>
          </div>

          <div className="space-y-3 text-sm">
            {[
              { key: 'enabled', label: 'Enable Email Notifications' },
              { key: 'appointments', label: 'Appointment & Queue Alerts' },
              { key: 'orders', label: 'Billing & Payment Updates' },
              { key: 'prescriptions', label: 'Clinic Coordination Notices' }
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 cursor-pointer"
              >
                <span className="font-semibold text-xs">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(emailPreferences[item.key])}
                  onChange={(e) =>
                    setEmailPreferences((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 accent-violet-600"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSavePreferences}
            disabled={savingPrefs}
            className="px-6 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"
          >
            {savingPrefs && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}
