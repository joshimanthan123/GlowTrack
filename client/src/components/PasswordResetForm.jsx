import React, { useEffect, useState } from 'react';
import { authService } from '../services/api';

export function PasswordResetForm({ initialEmail, onBack, onComplete, pharmacy = false }) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function sendCode() {
    setBusy(true);
    setError('');
    try {
      const result = await authService.forgotPassword(email.trim());
      setMessage(result.message);
      setSeconds(60);
      setCode('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!message) return sendCode();
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const result = await authService.resetPassword(email.trim(), code, password);
      onComplete(email.trim(), result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="gt-label block">
        Email address
        <input className="gt-input mt-1" type="email" autoComplete="email" required
          value={email} readOnly={!!message || busy} onChange={e => setEmail(e.target.value)} />
      </label>
      {message && (
        <>
          <p role="status" className="text-sm text-gray-600 dark:text-slate-300">{message}</p>
          <label className="gt-label block">
            Verification code
            <input className="gt-input mt-1 tracking-widest" type="text" inputMode="numeric"
              autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
              value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="button" disabled={busy || seconds > 0} onClick={sendCode}
            className="text-sm font-bold underline disabled:no-underline disabled:opacity-60">
            {seconds ? `Resend code in ${seconds}s` : 'Resend code'}
          </button>
          <label className="gt-label block">
            New password
            <input className="gt-input mt-1" type="password" required minLength={8}
              placeholder="At least 8 characters" autoComplete="new-password"
              value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          <label className="gt-label block">
            Confirm new password
            <input className="gt-input mt-1" type="password" required minLength={8}
              autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          </label>
        </>
      )}
      {error && <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p>}
      <button type="submit" disabled={busy}
        className={`w-full py-3.5 rounded-2xl text-white font-bold disabled:opacity-60 ${pharmacy ? 'bg-emerald-700' : 'bg-violet-700'}`}>
        {busy ? 'Please wait…' : message ? 'Update password' : 'Send verification code'}
      </button>
      <button type="button" disabled={busy} onClick={onBack}
        className="w-full text-sm font-bold text-gray-600 dark:text-slate-300 hover:underline">
        Back to sign in
      </button>
    </form>
  );
}
