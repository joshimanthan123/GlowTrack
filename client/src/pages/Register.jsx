import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../components/ThemeProvider';
import { Sparkles, Mail, Lock, User, Loader2, Award, ClipboardList } from 'lucide-react';

const skinTypeOptions = ['Oily', 'Dry', 'Combination', 'Normal', 'Sensitive'];
const goalOptions = [
  { id: 'Acne', label: 'Clear Acne' },
  { id: 'Hydration', label: 'Deep Hydration' },
  { id: 'Brightening', label: 'Brighten Complexion' },
  { id: 'Pigmentation', label: 'Reduce Pigmentation' },
  { id: 'Anti-aging', label: 'Anti-aging/Firming' },
  { id: 'Redness', label: 'Soothe Redness' }
];

export default function Register() {
  const [searchParams] = useSearchParams();
  const paramRole = searchParams.get('role');
  const initialRole = ['patient', 'doctor', 'receptionist', 'pharmacist'].includes(paramRole)
    ? paramRole
    : 'patient';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(initialRole); // patient, doctor
  
  // Patient Fields
  const [skinType, setSkinType] = useState('Normal');
  const [skinGoals, setSkinGoals] = useState([]);
  
  // Doctor Fields
  const [specialization, setSpecialization] = useState('Dermatologist');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { register, googleLogin } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const onGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const data = await googleLogin(credentialResponse.credential, 'patient');
      navigate(data.role === 'doctor' ? '/doctor' : '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Google Sign Up failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoalToggle = (goalId) => {
    if (skinGoals.includes(goalId)) {
      setSkinGoals(skinGoals.filter(g => g !== goalId));
    } else {
      setSkinGoals([...skinGoals, goalId]);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name || !email || !password || !confirmPassword) {
      return setError('Please fill in all required fields');
    }
    if (password !== confirmPassword) {
      return setError('Passwords do not match');
    }
    if (password.length < 6) {
      return setError('Password must be at least 6 characters long');
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        name,
        email,
        mobileNumber,
        password,
        role
      };

      if (role === 'patient') {
        payload.skinType = skinType;
        payload.skinGoals = skinGoals;
      } else if (role === 'doctor') {
        payload.skinConcerns = [specialization];
        payload.allergies = [licenseNumber];
      }

      const res = await register(payload);
      setSuccess('Account registered successfully! Redirecting...');
      const targetPath =
        res.role === 'doctor'
          ? '/doctor'
          : res.role === 'receptionist'
            ? '/receptionist'
            : res.role === 'pharmacist'
              ? '/pharmacy/dashboard'
              : '/';
      setTimeout(() => {
        navigate(targetPath, { replace: true });
      }, 600);
    } catch (err) {
      setError(err.message || 'Server error during registration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-to-tr from-[#FAF8FC] via-[#FAFAFC] to-[#FDF8FA] dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] theme-transition relative">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-xl p-8 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5"
      >
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md mb-4 animate-spin-slow">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-[28px] sm:text-3xl font-extrabold font-poppins text-violet-700 dark:text-night-primary">
            Join GlowTrack
          </h2>
          <p className="mt-2 text-[15px] text-gray-600 dark:text-slate-300 font-medium">
            Step into the future of clinical wellness and skin tracking
          </p>
        </div>

        {error && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm font-medium"
          >
            {error}
          </motion.div>
        )}

        {success && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-sm font-medium"
          >
            {success}
          </motion.div>
        )}

        <form onSubmit={handleRegister} className="space-y-6">
          {/* Role selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 p-1 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/10 dark:border-white/10 gap-1">
            {[
              { id: 'patient', label: 'Patient' },
              { id: 'doctor', label: 'Doctor' },
              { id: 'receptionist', label: 'Receptionist' },
              { id: 'pharmacist', label: 'Pharmacist' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`py-2.5 px-2 rounded-xl text-sm font-bold transition-all ${
                  role === item.id
                    ? 'bg-white dark:bg-night-card shadow-sm text-violet-700 dark:text-night-primary'
                    : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Name & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="gt-label">
                Full Name *
              </label>
              <div className="relative">
                <User className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Manthan Joshi"
                  className="gt-input pl-11 pr-4"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="gt-label">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@example.com"
                  className="gt-input pl-11 pr-4"
                />
              </div>
            </div>
          </div>

          {/* Mobile Number & Role Conditional Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="gt-label">
                Mobile Number
              </label>
              <div className="relative">
                <ClipboardList className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="text"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 9999999999"
                  className="gt-input pl-11 pr-4"
                />
              </div>
            </div>

            {/* Role Conditional Inputs */}
            {role === 'patient' && (
              /* Skin Type */
              <div className="space-y-1.5">
                <label className="gt-label">
                  Skin Type *
                </label>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="gt-input px-4"
                >
                  {skinTypeOptions.map(type => (
                    <option key={type} value={type} className="dark:bg-night-card">{type}</option>
                  ))}
                </select>
              </div>
            )}
            {role === 'doctor' && (
              /* Doctor Spec */
              <div className="space-y-1.5">
                <label className="gt-label">
                  Specialization *
                </label>
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="gt-input px-4"
                >
                  <option value="Dermatologist">Dermatologist</option>
                  <option value="Cosmetologist">Cosmetologist</option>
                  <option value="Aesthetician">Clinical Aesthetician</option>
                </select>
              </div>
            )}
          </div>

          {/* Passwords Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="gt-label">
                Password *
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="gt-input pl-11 pr-4"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="gt-label">
                Confirm Password *
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="gt-input pl-11 pr-4"
                />
              </div>
            </div>
          </div>

          {/* Conditional Role Block 2 */}
          {role === 'patient' && (
            /* Skin Goals */
            <div className="space-y-2">
              <label className="gt-label">
                Skincare Goals
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                          : 'bg-day-bg border-gray-300 text-day-text dark:bg-night-bg/40 dark:border-white/10 dark:text-night-text'
                      }`}
                    >
                      {goal.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {role === 'doctor' && (
            /* Doctor Certificate/License */
            <div className="space-y-1.5">
              <label className="gt-label">
                Medical License / Certificate Number *
              </label>
              <div className="relative">
                <Award className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                <input
                  type="text"
                  required
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="LIC-927156-IND"
                  className="gt-input pl-11 pr-4"
                />
              </div>
              <p className="text-[13px] text-gray-600 dark:text-slate-300 italic mt-1">
                Your practitioner profile will be activated immediately upon registration.
              </p>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting Registration...
              </>
            ) : (
              role === 'doctor'
                ? 'Create Doctor Account'
                : role === 'receptionist'
                  ? 'Create Receptionist Account'
                  : role === 'pharmacist'
                    ? 'Create Pharmacist Account'
                    : 'Create Patient Account'
            )}
          </button>

          {role === 'patient' && (
            <>
              {/* Divider */}
              <div className="relative flex items-center justify-center my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-black/5 dark:border-white/5" />
                </div>
                <span className="relative px-3 bg-white dark:bg-night-card text-xs uppercase font-bold text-gray-600 dark:text-slate-300">
                  Or continue with
                </span>
              </div>

              {/* Google Button (Patients only) */}
              {import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id_here' ? (
                <div className="w-full flex justify-center GoogleLoginWrapper">
                  <GoogleLogin
                    onSuccess={onGoogleSuccess}
                    onError={() => setError('Google Sign Up failed. Please try again.')}
                    theme={resolvedTheme === 'dark' ? 'filled_blue' : 'outline'}
                    shape="pill"
                    size="large"
                    width="300"
                  />
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold text-center leading-relaxed">
                  Google Sign-In is currently disabled: Please set a valid VITE_GOOGLE_CLIENT_ID in client/.env
                </div>
              )}
            </>
          )}
        </form>

        {/* Navigation to Login */}
        <p className="mt-6 text-center text-[15px] text-gray-600 dark:text-slate-300 font-medium">
          Already have an account?{' '}
          <Link 
            to="/login" 
            className="font-bold text-violet-700 hover:text-day-hover dark:text-night-primary dark:hover:text-night-hover underline"
          >
            Sign In
          </Link>
        </p>
      </motion.div>

    </div>
  );
}
