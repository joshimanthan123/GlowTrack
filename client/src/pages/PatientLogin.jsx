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

  const { login, googleLogin } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      return setError('Please fill in all fields');
    }
    
    setLoading(true);
    setError('');
    setSuccess('');
    
    try {
      await login({ email, password });
      navigate('/');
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
      await googleLogin(idToken, 'patient');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Google Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-to-tr from-[#FAF8FC] via-[#FAFAFC] to-[#FDF8FA] dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] theme-transition relative">
      
      {/* Decorative Orbs */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-day-primary/10 dark:bg-night-primary/5 rounded-full filter blur-3xl" />
      <div className="absolute bottom-20 right-10 w-80 h-80 bg-day-secondary/10 dark:bg-night-secondary/5 rounded-full filter blur-3xl" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md p-8 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5 relative z-10"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold font-poppins bg-gradient-to-r from-day-primary to-day-secondary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary">
            {isForgotPassword ? 'Reset Password' : 'Patient Portal'}
          </h2>
          <p className="mt-2 text-sm text-day-text/60 dark:text-night-text/60 font-medium">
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
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-3.5 w-4 h-4 text-day-text/40 dark:text-night-text/40" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@example.com"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text placeholder-day-text/30 dark:placeholder-night-text/30"
                  />
                </div>
              </div>

              {/* Password field */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setIsForgotPassword(true); setError(''); setSuccess(''); }}
                    className="text-xs font-bold text-day-primary dark:text-night-primary hover:underline bg-transparent border-0 outline-none cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-3.5 w-4 h-4 text-day-text/40 dark:text-night-text/40" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-11 pr-11 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text placeholder-day-text/30 dark:placeholder-night-text/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-3.5 text-day-text/40 dark:text-night-text/40 hover:text-day-text/60 dark:hover:text-night-text/60 bg-transparent border-0 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-sm font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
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
                <span className="relative px-3 bg-white dark:bg-night-card text-[10px] uppercase font-bold text-day-text/40 dark:text-night-text/40">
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
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold text-center leading-relaxed">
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
                <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-3.5 w-4 h-4 text-day-text/40 dark:text-night-text/40" />
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="your.email@example.com"
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-day-primary/20 dark:focus:ring-night-primary/30 text-sm font-medium text-day-text dark:text-night-text placeholder-day-text/30 dark:placeholder-night-text/30"
                  />
                </div>
              </div>

              {/* Reset Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-sm font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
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
                className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-day-text/60 dark:text-night-text/60 hover:text-day-text dark:hover:text-night-text mt-4 transition-colors bg-transparent border-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Login
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Footer options */}
        {!isForgotPassword && (
          <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5 space-y-4">
            {/* Registration */}
            <p className="text-center text-sm text-day-text/60 dark:text-night-text/60 font-medium">
              Don't have a patient account?{' '}
              <Link 
                to="/register" 
                className="font-bold text-day-primary hover:text-day-hover dark:text-night-primary dark:hover:text-night-hover underline underline-offset-4"
              >
                Sign Up
              </Link>
            </p>

            {/* Portal Switcher */}
            <div className="flex justify-center items-center gap-3 text-xs font-bold text-day-text/40 dark:text-night-text/40">
              <span>Switch Portal:</span>
              <Link 
                to="/doctor/login" 
                className="flex items-center gap-1 text-day-secondary dark:text-night-secondary hover:underline"
              >
                <Stethoscope className="w-3.5 h-3.5" /> Doctor
              </Link>
              <span className="opacity-40">|</span>
              <Link 
                to="/admin/login" 
                className="flex items-center gap-1 text-rose-400 hover:underline"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Admin
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
