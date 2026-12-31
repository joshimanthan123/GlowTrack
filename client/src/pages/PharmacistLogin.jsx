import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Pill,
  AlertCircle,
  CheckCircle,
  User,
  Stethoscope,
  ShieldAlert
} from 'lucide-react';

export default function PharmacistLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, setUser } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    const msg = sessionStorage.getItem('gt_logout_msg');
    if (msg) {
      setSuccess(msg);
      sessionStorage.removeItem('gt_logout_msg');
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) return setError('Please fill in all fields');
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const data = await login({ email, password });
      if (data.role !== 'pharmacist') {
        authService.logout();
        setUser(null);
        return setError('Access Denied: Pharmacy credentials required.');
      }
      navigate('/pharmacy/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!email) return setError('Please enter your pharmacy email address');
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await authService.forgotPassword(email);
      setSuccess(res.message || 'Password reset instructions sent to your email.');
    } catch (err) {
      setError(err.message || 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-to-tr from-[#ECFDF5] via-[#FAFAFA] to-[#F0FDFA] dark:from-[#0F172A] dark:via-[#0F172A] dark:to-[#1E293B] theme-transition relative">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md p-8 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5 relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-md mb-4 text-white">
            <Pill className="w-6 h-6" />
          </div>
          <h2 className="text-[28px] sm:text-3xl font-extrabold font-poppins text-emerald-700 dark:text-emerald-400">
            Clinic Pharmacy
          </h2>
          <p className="mt-2 text-[15px] text-gray-600 dark:text-slate-300 font-medium">
            {isForgotPassword ? 'Reset your pharmacy account password' : 'Authorized clinic pharmacy staff only'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-sm font-medium flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-sm font-medium flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {isForgotPassword ? (
          <form onSubmit={handleForgotPassword} className="space-y-5">
            <div>
              <label className="gt-label">Pharmacy Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pharmacist@glowtrack.com"
                  className="gt-input pl-10"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Send Reset Instructions
            </button>
            <button
              type="button"
              onClick={() => {
                setIsForgotPassword(false);
                setError('');
                setSuccess('');
              }}
              className="w-full text-sm font-bold text-gray-600 dark:text-slate-300 hover:underline"
            >
              Back to Pharmacy Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="gt-label">Pharmacy Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pharmacist@glowtrack.com"
                  className="gt-input pl-10"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="gt-label mb-0">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(true);
                    setError('');
                    setSuccess('');
                  }}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="gt-input pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Pharmacy Sign In
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5 space-y-4">
          <p className="text-center text-[15px] text-gray-600 dark:text-slate-300 font-medium">
            New pharmacist?{' '}
            <Link
              to="/register?role=pharmacist"
              className="font-bold text-emerald-700 dark:text-emerald-400 underline underline-offset-4"
            >
              Register as Pharmacist
            </Link>
          </p>
          <div className="flex flex-wrap justify-center items-center gap-3 text-sm font-bold text-gray-600 dark:text-slate-300">
            <span>Switch Portal:</span>
            <Link to="/login" className="flex items-center gap-1 text-violet-700 dark:text-night-primary hover:underline">
              <User className="w-4 h-4" /> Patient
            </Link>
            <span className="opacity-50">|</span>
            <Link to="/doctor/login" className="flex items-center gap-1 text-pink-700 dark:text-night-secondary hover:underline">
              <Stethoscope className="w-4 h-4" /> Doctor
            </Link>
            <span className="opacity-50">|</span>
            <Link to="/receptionist/login" className="flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline">
              <ShieldAlert className="w-4 h-4" /> Receptionist
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
