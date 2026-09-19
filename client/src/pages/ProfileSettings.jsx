import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../components/ThemeProvider';
import { authService } from '../services/api';
import { User, Shield, Sparkles, LogOut, Moon, Sun, Monitor, Loader2 } from 'lucide-react';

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
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [skinType, setSkinType] = useState('Normal');
  const [skinGoals, setSkinGoals] = useState([]);
  const [password, setPassword] = useState('');
  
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

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  if (loading) {
    return <div className="py-20 text-center text-day-text/50 font-medium">Loading profile settings...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Settings</h1>
        <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Manage your skincare profile, targets, and display theme</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Settings Form Card (Left/Mid) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-black/5 dark:border-white/5">
            <User className="w-5 h-5 text-day-primary" />
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Skincare Profile</h2>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-medium">
              {success}
            </div>
          )}

          <form onSubmit={handleProfileUpdate} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text"
                />
              </div>

              {/* Email (Read Only) */}
              <div className="space-y-1.5 opacity-60">
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">Email (Cannot Change)</label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full px-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none text-sm font-medium text-day-text dark:text-night-text cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Skin Type */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">Skin Type</label>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text"
                >
                  {skinTypeOptions.map(type => (
                    <option key={type} value={type} className="dark:bg-night-card">{type}</option>
                  ))}
                </select>
              </div>

              {/* Update Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">New Password (Leave blank to keep same)</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text"
                />
              </div>
            </div>

            {/* Skincare goals checklist */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75 block">Skincare Goals</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {goalOptions.map(goal => {
                  const isSelected = skinGoals.includes(goal.id);
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => handleGoalToggle(goal.id)}
                      className={`px-3 py-2.5 rounded-2xl text-xs font-semibold border text-center transition-all ${
                        isSelected
                          ? 'bg-day-primary/10 border-day-primary text-day-primary dark:bg-night-primary/20 dark:border-night-primary dark:text-night-primary'
                          : 'bg-day-bg border-black/5 text-day-text/65 dark:bg-night-bg/40 dark:border-white/5 dark:text-night-text/65 hover:bg-black/5 dark:hover:bg-white/5'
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
              className="w-full py-3.5 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-sm font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 cursor-pointer disabled:opacity-55"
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
          
          {/* Theme card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">App Theme</h2>
            <p className="text-xs text-day-text/50 dark:text-night-text/50">
              By default, GlowTrack automatically shifts modes depending on your local time. Select an option to override.
            </p>

            <div className="space-y-2 pt-2">
              {/* Theme Mode Options */}
              <button
                onClick={() => setThemeMode('auto')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-xs font-bold transition-all ${
                  themeMode === 'auto'
                    ? 'bg-day-primary/10 border-day-primary text-day-primary dark:bg-night-primary/20 dark:border-night-primary dark:text-night-primary'
                    : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Monitor className="w-4 h-4" />
                  <span>Automatic (Day / Night Shift)</span>
                </div>
                {themeMode === 'auto' && <span className="w-1.5 h-1.5 rounded-full bg-day-primary dark:bg-night-primary" />}
              </button>

              <button
                onClick={() => setThemeMode('light')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-xs font-bold transition-all ${
                  themeMode === 'light'
                    ? 'bg-amber-500/10 border-amber-500 text-amber-600'
                    : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>Light Mode (Day Theme)</span>
                </div>
                {themeMode === 'light' && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
              </button>

              <button
                onClick={() => setThemeMode('dark')}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-xs font-bold transition-all ${
                  themeMode === 'dark'
                    ? 'bg-indigo-500/10 border-indigo-500 text-indigo-500'
                    : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Moon className="w-4 h-4 text-indigo-500" />
                  <span>Dark Mode (Night Theme)</span>
                </div>
                {themeMode === 'dark' && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />}
              </button>
            </div>

            <div className="text-[10px] text-center pt-2 text-day-text/50 font-bold uppercase tracking-wider">
              Currently Active: {resolvedTheme === 'dark' ? 'Night Mode 🌙' : 'Day Mode ☀️'}
            </div>
          </div>

          {/* Logout card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Account Session</h2>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/10 hover:border-rose-500/25 text-rose-500 text-xs font-bold transition-all cursor-pointer"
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
