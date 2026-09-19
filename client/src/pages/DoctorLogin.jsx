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

export default function DoctorLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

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
      const data = await login({ email, password });
      
      // Verification of role on local login (just in case)
      if (data.role !== 'doctor') {
        authService.logout();
        return setError('Doctor account not found.');
      }

      navigate('/');
    } catch (err) {
      setError(err.message || 'Invalid credentials');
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
      // Send Google token and specify 'doctor' role
      await googleLogin(idToken, 'doctor');
      navigate('/');
    } catch (err) {
      // Show specific requirements errors e.g. "Doctor account not found."
      setError(err.message || 'Google Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-gradient-to-tr from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] theme-transition relative">
      
      {/* Decorative Orbs */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-indigo-500/10 dark:bg-indigo-500/5 rounded-full filter blur-3xl" />
      <div className="absolute bottom-20 right-10 w-80 h-80 bg-blue-500/10 dark:bg-blue-500/5 rounded-full filter blur-3xl" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md p-8 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5 relative z-10"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-day-secondary dark:from-indigo-400 dark:to-night-secondary flex items-center justify-center shadow-md mb-4">
            <Stethoscope className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold font-poppins bg-gradient-to-r from-indigo-600 to-day-secondary bg-clip-text text-transparent dark:from-indigo-400 dark:to-night-secondary">
            Doctor Hub
          </h2>
          <p className="mt-2 text-sm text-day-text/60 dark:text-night-text/60 font-medium">
            Log in to manage consultations and prescriptions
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

        <form onSubmit={handleLogin} className="space-y-5">
          {/* Email field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">
              Doctor Email
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-3.5 w-4 h-4 text-day-text/40 dark:text-night-text/40" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dr.name@glowtrack.com"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/30 text-sm font-medium text-day-text dark:text-night-text placeholder-day-text/30 dark:placeholder-night-text/30"
              />
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-day-text/75 dark:text-night-text/75">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-3.5 w-4 h-4 text-day-text/40 dark:text-night-text/40" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-11 py-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 dark:border-white/5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/30 text-sm font-medium text-day-text dark:text-night-text placeholder-day-text/30 dark:placeholder-night-text/30"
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
            className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing In...
              </>
            ) : (
              'Practitioner Sign In'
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
                onError={() => setError('Google Sign In failed.')}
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
        </form>

        {/* Footer switches */}
        <div className="mt-8 pt-6 border-t border-black/5 dark:border-white/5 space-y-4">
          {/* Portal Switcher */}
          <div className="flex justify-center items-center gap-3 text-xs font-bold text-day-text/40 dark:text-night-text/40">
            <span>Switch Portal:</span>
            <Link 
              to="/login" 
              className="flex items-center gap-1 text-day-primary dark:text-night-primary hover:underline"
            >
              <User className="w-3.5 h-3.5" /> Patient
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
      </motion.div>
    </div>
  );
}
