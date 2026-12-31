import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../components/ThemeProvider';
import { authService } from '../services/api';
import { 
  Sparkles, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Loader2, 
  ArrowLeft, 
  User, 
  Stethoscope, 
  ShieldAlert,
  Pill,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

export default function PatientLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password flow
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const { login, googleLogin, setUser } = useAuth();
  const { resolvedTheme } = useTheme();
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
    if (!email || !password) {
      return setError('Please fill in all fields');
    }
    
    setLoading(true);
    setError('');
    setSuccess('');
    
    try {
      const data = await login({ email, password });
      if (data.role !== 'patient') {
        authService.logout();
        setUser(null);
        return setError('This account is not a Patient account. Please use the Doctor or Receptionist portal below.');
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!resetEmail) return setError('Please enter your email');

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await authService.forgotPassword(resetEmail);
      setSuccess(res.message || 'Password reset link sent!');
      setResetEmail('');
    } catch (err) {
      setError(err.message || 'Error processing request');
    } finally {
      setLoading(false);
    }
  };

  const onGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const idToken = credentialResponse.credential;
      const data = await googleLogin(idToken, 'patient');
      if (data.role !== 'patient') {
        authService.logout();
        setUser(null);
        return setError('This account is not a Patient account. Please use the Doctor or Receptionist portal below.');
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Google Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-12 bg-gradient-to-tr from-[#FAF8FC] via-[#FAFAFC] to-[#FDF8FA] dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] theme-transition relative overflow-hidden">
      
      {/* Decorative Orbs */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-day-primary/10 dark:bg-night-primary/5 rounded-full filter blur-3xl" />
      <div className="absolute bottom-20 right-10 w-80 h-80 bg-day-secondary/10 dark:bg-night-secondary/5 rounded-full filter blur-3xl" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md p-6 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5 relative z-10"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-[28px] sm:text-3xl font-extrabold font-poppins text-violet-700 dark:text-night-primary">
            {isForgotPassword ? 'Reset Password' : 'Patient Portal'}
          </h2>
          <p className="mt-2 text-[15px] text-gray-600 dark:text-slate-300 font-medium">
            {isForgotPassword ? 'Enter your email to request link' : "Log in to track your skin's health journey"}
          </p>
        </div>

        {/* Error / Success Banners */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm font-medium flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        {success && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-sm font-medium flex items-center gap-2.5"
          >
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!isForgotPassword ? (
            /* Login Form */
            <motion.form 
              key="login-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onSubmit={handleLogin} 
              className="space-y-5"
            >
              {/* Email field */}
              <div className="space-y-1.5">
                <label className="gt-label">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@example.com"
                    className="gt-input pl-11 pr-4"
                  />
                </div>
              </div>

              {/* Password field */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-[15px] sm:text-base font-semibold text-day-text dark:text-night-text">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setIsForgotPassword(true); setError(''); setSuccess(''); }}
                    className="text-sm font-bold text-violet-700 dark:text-night-primary hover:underline bg-transparent border-0 outline-none cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="gt-input pl-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-4 text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text bg-transparent border-0 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  'Login'
                )}
              </button>

              {/* Divider */}
              <div className="relative flex items-center justify-center my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-black/5 dark:border-white/5" />
                </div>
                <span className="relative px-3 bg-white dark:bg-night-card text-xs uppercase font-bold text-gray-600 dark:text-slate-300">
                  Or continue with
                </span>
              </div>

              {/* Real Google Button Container */}
              {import.meta.env.VITE_GOOGLE_CLIENT_ID && import.meta.env.VITE_GOOGLE_CLIENT_ID !== 'your_google_client_id_here' ? (
                <div className="w-full flex justify-center GoogleLoginWrapper">
                  <GoogleLogin
                    onSuccess={onGoogleSuccess}
                    onError={() => setError('Google Sign In failed. Please try again.')}
                    theme={resolvedTheme === 'dark' ? 'filled_blue' : 'outline'}
                    shape="pill"
                    size="large"
                    width="100%"
                  />
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold text-center leading-relaxed">
                  Google Sign-In is currently disabled: Please set a valid VITE_GOOGLE_CLIENT_ID in client/.env
                </div>
              )}

            </motion.form>
          ) : (
            /* Forgot Password Form */
            <motion.form 
              key="forgot-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onSubmit={handleForgotPassword} 
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <label className="gt-label">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="your.email@example.com"
                    className="gt-input pl-11 pr-4"
                  />
                </div>
              </div>

              {/* Reset Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending Link...
                  </>
                ) : (
                  'Send Reset Link'
                )}
              </button>

              {/* Back to Login link */}
              <button
                type="button"
                onClick={() => { setIsForgotPassword(false); setError(''); setSuccess(''); }}
                className="w-full flex items-center justify-center gap-1.5 text-sm font-bold text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text mt-4 transition-colors bg-transparent border-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Login
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Footer options */}
        {!isForgotPassword && (
          <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5 space-y-4">
            {/* Registration */}
            <p className="text-center text-[15px] text-gray-600 dark:text-slate-300 font-medium">
              Don't have a patient account?{' '}
              <Link 
                to="/register" 
                className="font-bold text-violet-700 hover:text-day-hover dark:text-night-primary dark:hover:text-night-hover underline underline-offset-4"
              >
                Sign Up
              </Link>
            </p>

            {/* Portal Switcher */}
            <div className="flex flex-wrap justify-center items-center gap-3 text-sm font-bold text-gray-600 dark:text-slate-300">
              <span>Switch Portal:</span>
              <Link 
                to="/doctor/login" 
                className="flex items-center gap-1 text-pink-700 dark:text-night-secondary hover:underline"
              >
                <Stethoscope className="w-4 h-4" /> Doctor
              </Link>
              <span className="opacity-50">|</span>
              <Link 
                to="/receptionist/login" 
                className="flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline"
              >
                <ShieldAlert className="w-4 h-4" /> Receptionist
              </Link>
              <span className="opacity-50">|</span>
              <Link 
                to="/pharmacy/login" 
                className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <Pill className="w-4 h-4" /> Pharmacy
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
