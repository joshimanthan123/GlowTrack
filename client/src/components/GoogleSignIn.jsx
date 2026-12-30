import React, { useEffect, useRef, useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from './ThemeProvider';

const divider = (
  <div className="flex items-center gap-3 text-xs uppercase font-bold text-gray-600 dark:text-slate-300">
    <div className="flex-1 border-t border-black/5 dark:border-white/5" />
    Or
    <div className="flex-1 border-t border-black/5 dark:border-white/5" />
  </div>
);

export function GoogleSignIn({ onSuccess, onError, patient = false, landing = false, automatic = false }) {
  const { resolvedTheme } = useTheme();
  const [clientId, setClientId] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    authService.googleConfig(controller.signal)
      .then(config => setClientId(config.clientId))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  if (failed) {
    return <p role="status" className="text-center text-sm">Google sign-in could not load. Try again or sign in with email.</p>;
  }
  if (!clientId) {
    if (clientId === '' && import.meta.env.DEV && patient && !landing) {
      return (
        <p className="text-center text-sm text-gray-600 dark:text-slate-300">
          Google sign-in needs a web client ID. Set <code>GOOGLE_CLIENT_ID</code> in <code>server/.env</code> and restart the API.
        </p>
      );
    }
    return null;
  }

  return (
    <GoogleOAuthProvider clientId={clientId} onScriptLoadError={() => setFailed(true)}>
      {!patient && divider}
      <div className="flex justify-center">
        <GoogleLogin
          text="continue_with"
          onSuccess={onSuccess}
          onError={onError}
          useOneTap={automatic}
          auto_select={automatic}
          use_fedcm_for_prompt
          theme={resolvedTheme === 'dark' ? 'filled_blue' : 'outline'}
          shape="pill"
          size="large"
        />
      </div>
      {patient && !landing && divider}
    </GoogleOAuthProvider>
  );
}

export function PatientGoogleSignIn({ landing = false, editing = false, busy = false, setBusy, onError }) {
  const { googleLogin, user, loading } = useAuth();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const automatic = !user && !loading && !editing && !attempted && !busy &&
    !sessionStorage.getItem('gt_google_signed_out');

  function reportError(message) {
    setAttempted(true);
    if (onError) onError(message);
    else setError(message);
  }

  async function handleCredential({ credential }) {
    if (submitting.current || busy) return;
    submitting.current = true;
    setAttempted(true);
    setBusy?.(true);
    setError('');
    onError?.('');
    try {
      await googleLogin(credential, 'patient');
      navigate('/', { replace: true });
    } catch (err) {
      reportError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      submitting.current = false;
      setBusy?.(false);
    }
  }

  return (
    <>
      <GoogleSignIn patient landing={landing} automatic={automatic} onSuccess={handleCredential}
        onError={() => reportError('Google sign-in failed. Please try again.')} />
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
    </>
  );
}
