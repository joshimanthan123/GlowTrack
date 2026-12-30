import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../components/ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { ProfilePhotoManager } from '../components/ProfilePhotoManager';
import { User, Shield, Sparkles, LogOut, Moon, Sun, Monitor, Loader2, Bell } from 'lucide-react';

const skinTypeOptions = ['Oily', 'Dry', 'Combination', 'Normal', 'Sensitive'];
const goalOptions = [
  { id: 'Acne', label: 'Clear Acne' },
  { id: 'Hydration', label: 'Deep Hydration' },
  { id: 'Brightening', label: 'Brighten Complexion' },
  { id: 'Pigmentation', label: 'Reduce Pigmentation' },
  { id: 'Anti-aging', label: 'Anti-aging/Firming' },
  { id: 'Redness', label: 'Soothe Redness' }
];

export default function ProfileSettings() {
  const { themeMode, setThemeMode, resolvedTheme } = useTheme();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifPrefs, setNotifPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('gt_notif_prefs') || '{"orders":true,"routines":true,"appointments":true}');
    } catch {
      return { orders: true, routines: true, appointments: true };
    }
  });

  const toggleNotifPref = (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    localStorage.setItem('gt_notif_prefs', JSON.stringify(next));
  };

  useEffect(() => {
    const section = new URLSearchParams(location.search).get('section');
    if (section) {
      const el = document.getElementById(`settings-${section}`);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [location.search]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [skinType, setSkinType] = useState('Normal');
  const [skinGoals, setSkinGoals] = useState([]);
  const [password, setPassword] = useState('');
  const [emailPrefs, setEmailPrefs] = useState({
    enabled: true,
    appointments: true,
    orders: true,
    prescriptions: true
  });
  const [savingEmailPrefs, setSavingEmailPrefs] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setLoading(true);
        const data = await authService.getProfile();
        setName(data.name);
        setEmail(data.email);
        setSkinType(data.skinType || 'Normal');
        setSkinGoals(data.skinGoals || []);
        if (data.emailPreferences) {
          setEmailPrefs({
            enabled: data.emailPreferences.enabled !== false,
            appointments: data.emailPreferences.appointments !== false,
            orders: data.emailPreferences.orders !== false,
            prescriptions: data.emailPreferences.prescriptions !== false
          });
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
        setError('Could not load profile settings');
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  const handleGoalToggle = (goalId) => {
    if (skinGoals.includes(goalId)) {
      setSkinGoals(skinGoals.filter(g => g !== goalId));
    } else {
      setSkinGoals([...skinGoals, goalId]);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    if (!name) return setError('Name is required');

    setUpdating(true);
    setError('');
    setSuccess('');

    try {
      const payload = { name, skinType, skinGoals };
      if (password) {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters');
        }
        payload.password = password;
      }

      await authService.updateProfile(payload);
      setSuccess('Profile updated successfully! ✓');
      setPassword('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Error updating profile');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleEmailPref = async (key) => {
    const next = { ...emailPrefs, [key]: !emailPrefs[key] };
    setEmailPrefs(next);
    setSavingEmailPrefs(true);
    try {
      await authService.updateProfile({ emailPreferences: next });
      setSuccess('Email notification preferences saved ✓');
      setTimeout(() => setSuccess(''), 2500);
    } catch (err) {
      setEmailPrefs(emailPrefs);
      setError(err.message || 'Could not update email preferences');
    } finally {
      setSavingEmailPrefs(false);
    }
  };

  const handleLogout = () => {
    logout('/login');
  };

  if (loading) {
    return <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Loading profile settings...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="gt-page-title tracking-tight">Settings</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Manage your skincare profile, targets, and display theme</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Settings Form Card (Left/Mid) */}
        <div id="settings-profile" className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-black/5 dark:border-white/5">
            <User className="w-5 h-5 text-violet-700 dark:text-night-primary" />
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Skincare Profile</h2>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold">
              {error}
            </div>
          )}

          {success && (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-semibold">
              {success}
            </div>
          )}

          <ProfilePhotoManager />

          <form onSubmit={handleProfileUpdate} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="gt-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="gt-input"
                />
              </div>

              {/* Email (Read Only) */}
              <div className="space-y-1.5">
                <label className="gt-label">Email (Cannot Change)</label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="gt-input opacity-70 cursor-not-allowed"
                />
              </div>
            </div>

            <div id="settings-security" className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Skin Type */}
              <div id="settings-skin" className="space-y-1.5">
                <label className="gt-label">Skin Type</label>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="gt-input"
                >
                  {skinTypeOptions.map(type => (
                    <option key={type} value={type} className="dark:bg-night-card">{type}</option>
                  ))}
                </select>
              </div>

              {/* Update Password */}
              <div className="space-y-1.5">
                <label className="gt-label">New Password (Leave blank to keep same)</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="gt-input"
                />
              </div>
            </div>

            {/* Skincare goals checklist */}
            <div className="space-y-3">
              <label className="gt-label">Skincare Goals</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {goalOptions.map(goal => {
                  const isSelected = skinGoals.includes(goal.id);
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => handleGoalToggle(goal.id)}
                      className={`px-3 py-2.5 rounded-2xl text-sm font-semibold border text-center transition-all ${
                        isSelected
                          ? 'bg-day-primary/15 border-violet-700 text-violet-700 dark:bg-night-primary/20 dark:border-night-primary dark:text-night-primary'
                          : 'bg-day-bg border-gray-300 text-day-text dark:bg-night-bg/40 dark:border-white/10 dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {goal.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={updating}
              className="w-full py-3.5 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 cursor-pointer disabled:opacity-55"
            >
              {updating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin inline mr-1" />
                  Saving Profile...
                </>
              ) : (
                'Save Settings'
              )}
            </button>
          </form>
        </div>

        {/* Theme Settings Override & Session Options (Right Column) */}
        <div className="space-y-6">
          
          {/* Notification Settings card */}
          <div id="settings-notifications" className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Notification Settings</h2>
            </div>
            <div className="space-y-2.5 text-sm">
              {[
                { key: 'orders', label: 'Order & Delivery Updates' },
                { key: 'routines', label: 'Daily Routine Reminders' },
                { key: 'appointments', label: 'Doctor Appointment Alerts' }
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-night-bg cursor-pointer">
                  <span className="font-semibold text-gray-800 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[item.key])}
                    onChange={() => toggleNotifPref(item.key)}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>
              ))}
            </div>

            <div className="pt-3 border-t border-black/5 dark:border-white/5 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Email Notifications
                </span>
                {savingEmailPrefs && <span className="text-xs text-blue-600 dark:text-blue-400">Saving...</span>}
              </div>
              {[
                { key: 'enabled', label: 'Receive Email Notifications' },
                { key: 'appointments', label: 'Appointment & Payment Emails' },
                { key: 'orders', label: 'Order & Shipping Emails' },
                { key: 'prescriptions', label: 'Prescription Ready Emails' }
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-night-bg cursor-pointer">
                  <span className="font-semibold text-gray-800 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={savingEmailPrefs}
                    checked={Boolean(emailPrefs[item.key])}
                    onChange={() => handleToggleEmailPref(item.key)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Theme card */}
          <div id="settings-theme" className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">App Theme</h2>
            <p className="text-sm text-gray-600 dark:text-slate-300">
              By default, GlowTrack automatically shifts modes depending on your local time. Select an option to override.
            </p>

            <div className="space-y-2.5 pt-2">
              {/* Theme Mode Options */}
              <button
                onClick={() => setThemeMode('auto')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-sm font-bold transition-all ${
                  themeMode === 'auto'
                    ? 'bg-day-primary/15 border-violet-700 text-violet-700 dark:bg-night-primary/20 dark:border-night-primary dark:text-night-primary'
                    : 'bg-day-bg/60 border-gray-300 dark:bg-night-bg/30 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Monitor className="w-4 h-4" />
                  <span>Automatic (Day / Night Shift)</span>
                </div>
                {themeMode === 'auto' && <span className="w-2 h-2 rounded-full bg-violet-700 dark:bg-night-primary" />}
              </button>

              <button
                onClick={() => setThemeMode('light')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-sm font-bold transition-all ${
                  themeMode === 'light'
                    ? 'bg-amber-500/15 border-amber-600 text-amber-800 dark:text-amber-300'
                    : 'bg-day-bg/60 border-gray-300 dark:bg-night-bg/30 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sun className="w-4 h-4 text-amber-600" />
                  <span>Light Mode (Day Theme)</span>
                </div>
                {themeMode === 'light' && <span className="w-2 h-2 rounded-full bg-amber-600" />}
              </button>

              <button
                onClick={() => setThemeMode('dark')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-sm font-bold transition-all ${
                  themeMode === 'dark'
                    ? 'bg-indigo-500/15 border-indigo-600 text-indigo-700 dark:text-indigo-300'
                    : 'bg-day-bg/60 border-gray-300 dark:bg-night-bg/30 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Dark Mode (Night Theme)</span>
                </div>
                {themeMode === 'dark' && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
              </button>
            </div>

            <div className="text-xs text-center pt-2 text-gray-600 dark:text-slate-300 font-bold uppercase tracking-wider">
              Currently Active: {resolvedTheme === 'dark' ? 'Night Mode 🌙' : 'Day Mode ☀️'}
            </div>
          </div>

          {/* Logout card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Account Session</h2>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 hover:border-rose-500/35 text-rose-700 dark:text-rose-400 text-[15px] font-bold transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out of GlowTrack
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
