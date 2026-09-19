import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { authService } from '../services/api';
import { Sparkles, Mail, Lock, Eye, EyeOff, Loader2, ArrowLeft, X, ShieldAlert, CheckCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Forgot password flow state
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Google OAuth simulator states
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [googleRole, setGoogleRole] = useState('patient');
  const [googleStep, setGoogleStep] = useState('select'); // select, new_profile

  const navigate = useNavigate();

  React.useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || window.VITE_GOOGLE_CLIENT_ID;
    if (clientId) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google) {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: handleGoogleCredentialResponse
          });
          const btnContainer = document.getElementById('realGoogleBtn');
          if (btnContainer) {
            window.google.accounts.id.renderButton(
              btnContainer,
              { theme: 'outline', size: 'large', width: '100%' }
            );
          }
        }
      };
      document.body.appendChild(script);
      return () => {
        try {
          document.body.removeChild(script);
        } catch (e) {}
      };
    }
  }, []);

  const handleGoogleCredentialResponse = async (response) => {
    setLoading(true);
    setError('');
    try {
      const token = response.credential;
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const googleUser = JSON.parse(jsonPayload);
      
      const data = await authService.googleAuth({
        name: googleUser.name,
        email: googleUser.email,
        googleId: googleUser.sub,
        role: 'patient'
      });
      
      if (data.status === 'pending') {
        setError('Your account is pending verification. Please wait for Admin approval.');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Google Sign In failed');
    } finally {
      setLoading(false);
    }
  };

  const mockGoogleAccounts = [
    { name: 'Manthan Joshi', email: 'manthan@gmail.com', role: 'patient', avatar: 'M' },
    { name: 'Work Account', email: 'work@gmail.com', role: 'patient', avatar: 'W' },
    { name: 'Dr. Sarah Jenkins', email: 'dr.sarah@glowtrack.com', role: 'doctor', avatar: 'S' },
    { name: 'Admin Control', email: 'admin@glowtrack.com', role: 'admin', avatar: 'A' }
  ];

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      return setError('Please fill in all fields');
    }
    
    setLoading(true);
    setError('');
    setSuccess('');
    
    try {
      const data = await authService.login({ email, password });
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

  const handleGoogleSelect = async (account) => {
    setLoading(true);
    setError('');
    try {
      const data = await authService.googleAuth({
        name: account.name,
        email: account.email,
        googleId: 'google_' + account.email.split('@')[0],
        role: account.role
      });
      setShowGoogleModal(false);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Google Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSubmit = async (e) => {
    e.preventDefault();
    if (!googleEmail) return;
    setLoading(true);
    setError('');
    try {
      const data = await authService.googleAuth({
        name: googleName || googleEmail.split('@')[0],
        email: googleEmail,
        googleId: 'google_' + googleEmail.split('@')[0],
        role: googleRole
      });
      setShowGoogleModal(false);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Google Auth failed');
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
        className="w-full max-w-md p-8 sm:p-10 rounded-3xl bg-white dark:bg-night-card shadow-soft-lg border border-black/5 dark:border-white/5"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md mb-4">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold font-poppins bg-gradient-to-r from-day-primary to-day-secondary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary">
            {isForgotPassword ? 'Reset Password' : 'Welcome Back'}
          </h2>
          <p className="mt-2 text-sm text-day-text/60 dark:text-night-text/60 font-medium">
            {isForgotPassword ? 'Enter your email to request link' : "Track your skin's wellness journey"}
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
                    placeholder="your.email@example.com"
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
                    className="text-xs font-bold text-day-primary dark:text-night-primary hover:underline"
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
                    className="absolute right-4 top-3.5 text-day-text/40 dark:text-night-text/40 hover:text-day-text/60 dark:hover:text-night-text/60"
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
                  'Sign In'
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

              {/* Google Button */}
              <div id="realGoogleBtn" className="w-full flex justify-center" />
              
              {!(import.meta.env.VITE_GOOGLE_CLIENT_ID || window.VITE_GOOGLE_CLIENT_ID) && (
                <button
                  type="button"
                  onClick={() => { setShowGoogleModal(true); setGoogleStep('select'); }}
                  className="w-full py-3.5 rounded-2xl border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-day-text dark:text-night-text text-sm font-bold shadow-sm transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114A5.99 5.99 0 0 1 8 12.5a5.99 5.99 0 0 1 5.99-6.012c1.49 0 2.846.55 3.9 1.455l3.075-3.075C19.123 3.197 16.74 2 13.99 2 8.472 2 4 6.472 4 12s4.472 10 9.99 10c5.385 0 9.774-4.389 9.774-9.99 0-.583-.053-1.161-.159-1.725H12.24Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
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
                className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-day-text/60 dark:text-night-text/60 hover:text-day-text dark:hover:text-night-text mt-4 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Login
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Navigation to Register */}
        {!isForgotPassword && (
          <p className="mt-8 text-center text-sm text-day-text/60 dark:text-night-text/60 font-medium">
            Don't have an account?{' '}
            <Link 
              to="/register" 
              className="font-bold text-day-primary hover:text-day-hover dark:text-night-primary dark:hover:text-night-hover underline underline-offset-4"
            >
              Sign Up
            </Link>
          </p>
        )}
      </motion.div>

      {/* Simulated Google Authentication Dialog Portal */}
      <AnimatePresence>
        {showGoogleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white dark:bg-night-card rounded-3xl p-6 sm:p-8 border border-black/5 dark:border-white/5 space-y-6 shadow-soft-xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span className="text-sm font-bold font-poppins text-day-text dark:text-night-text">Sign In with Google</span>
                </div>
                <button 
                  onClick={() => setShowGoogleModal(false)}
                  className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5 text-day-text/40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {googleStep === 'select' ? (
                <div className="space-y-4">
                  <p className="text-xs text-day-text/50 dark:text-night-text/50 font-semibold uppercase tracking-wider">
                    Select a Google Account
                  </p>
                  
                  <div className="space-y-2">
                    {mockGoogleAccounts.map(account => (
                      <button
                        key={account.email}
                        onClick={() => handleGoogleSelect(account)}
                        className="w-full p-3.5 rounded-2xl bg-day-bg/60 hover:bg-day-bg dark:bg-night-bg/40 dark:hover:bg-night-bg/70 border border-black/5 flex items-center justify-between transition-colors text-left"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-day-primary/10 text-day-primary dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-bold text-sm">
                            {account.avatar}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-day-text dark:text-night-text">{account.name}</div>
                            <div className="text-[10px] text-day-text/50 dark:text-night-text/50 font-medium">{account.email}</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-black/5 text-[9px] uppercase font-bold text-day-text/60">
                          {account.role}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-black/5 dark:border-white/5">
                    <button
                      onClick={() => setGoogleStep('new_profile')}
                      className="w-full text-center py-2.5 rounded-xl border border-dashed border-black/10 dark:border-white/10 text-xs font-bold text-day-primary hover:bg-day-primary/5 transition-colors"
                    >
                      + Use another account
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleGoogleSubmit} className="space-y-4">
                  <p className="text-xs text-day-text/50 dark:text-night-text/50 font-semibold uppercase tracking-wider">
                    Google Identity Details
                  </p>
                  
                  <div className="space-y-3">
                    {/* Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Name</label>
                      <input 
                        type="text"
                        required
                        value={googleName}
                        onChange={(e) => setGoogleName(e.target.value)}
                        placeholder="John Doe"
                        className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 text-xs text-day-text dark:text-night-text focus:outline-none"
                      />
                    </div>

                    {/* Email */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Email Address</label>
                      <input 
                        type="email"
                        required
                        value={googleEmail}
                        onChange={(e) => setGoogleEmail(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 text-xs text-day-text dark:text-night-text focus:outline-none"
                      />
                    </div>

                    {/* Role */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Assign Portal Role</label>
                      <select 
                        value={googleRole}
                        onChange={(e) => setGoogleRole(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 text-xs text-day-text dark:text-night-text focus:outline-none"
                      >
                        <option value="patient">Patient Portal</option>
                        <option value="doctor">Medical Practitioner</option>
                        <option value="admin">Platform Administrator</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setGoogleStep('select')}
                      className="flex-1 py-2.5 rounded-xl border border-black/5 hover:bg-black/5 text-xs font-bold text-day-text/60"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-day-primary hover:bg-day-hover text-white text-xs font-bold shadow-sm"
                    >
                      Complete Sign In
                    </button>
                  </div>
                </form>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
