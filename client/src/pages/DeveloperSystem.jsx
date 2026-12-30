import React, { useState, useEffect } from 'react';
import { developerService } from '../services/api';
import { LoadingSpinner } from '../components/doctor/DoctorUI';
import {
  Settings2,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Server,
  Mail,
  Check,
  AlertCircle,
  RefreshCw,
  Send
} from 'lucide-react';

export default function DeveloperSystem() {
  const [tab, setTab] = useState('settings'); // settings | permissions | audit | health
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [settings, setSettings] = useState({});
  const [permissions, setPermissions] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [health, setHealth] = useState(null);
  const [errorsData, setErrorsData] = useState({ errorLogs: [], failedEmails: [] });
  const [testEmailTo, setTestEmailTo] = useState('');

  const loadAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [s, p, logs, h, errs] = await Promise.all([
        developerService.getSettings(),
        developerService.getPermissions(),
        developerService.getAuditLogs({ severity: severityFilter, limit: 60 }),
        developerService.getSystemHealth(),
        developerService.getErrors()
      ]);
      setSettings(s || {});
      setPermissions(p?.rolePermissions || {});
      setAuditLogs(Array.isArray(logs) ? logs : []);
      setHealth(h || null);
      setErrorsData(errs || { errorLogs: [], failedEmails: [] });
    } catch (err) {
      setError(err.message || 'Failed to load system management data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [severityFilter]);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await developerService.updateSettings(settings);
      setSettings(updated);
      flashSuccess('System & clinic settings saved.');
    } catch (err) {
      setError(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePermission = (role, perm) => {
    setPermissions((prev) => {
      const current = Array.isArray(prev[role]) ? prev[role] : [];
      const next = current.includes(perm) ? current.filter((x) => x !== perm) : [...current, perm];
      return { ...prev, [role]: next };
    });
  };

  const handleSavePermissions = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await developerService.updatePermissions(permissions);
      setPermissions(res.rolePermissions || permissions);
      flashSuccess('Role-based permissions updated.');
    } catch (err) {
      setError(err.message || 'Failed to update permissions');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setError('');
    try {
      const res = await developerService.sendTestEmail(testEmailTo || undefined);
      flashSuccess(res.message || 'Test email processed.');
    } catch (err) {
      setError(err.message || 'Failed to send test email');
    }
  };

  const handleRetryEmail = async (logId) => {
    try {
      await developerService.retryEmailLog(logId);
      flashSuccess('Email retry triggered.');
      loadAll();
    } catch (err) {
      setError(err.message || 'Retry failed');
    }
  };

  if (loading) return <LoadingSpinner label="Loading System Management..." />;

  const sysCfg = settings.systemConfig || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">System Management</h1>
          <p className="gt-secondary mt-1">
            Application configurations, role-based permissions, audit logs, and backend/database health.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-4 py-2.5 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-xs font-bold flex items-center gap-2 w-fit"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-600 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 text-emerald-700 text-sm font-bold flex items-center gap-2">
          <Check className="w-4 h-4" /> {success}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'settings', label: 'App & Notification Settings', icon: Settings2 },
          { id: 'permissions', label: 'Role Permissions', icon: ShieldCheck },
          { id: 'audit', label: 'Audit Logs', icon: Activity },
          { id: 'health', label: 'Health & Errors', icon: Server }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-night-card border border-black/5 dark:border-white/5 text-gray-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Settings */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="gt-label">Clinic Name</label>
              <input
                type="text"
                value={settings.clinicName || ''}
                onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })}
                className="gt-input"
              />
            </div>
            <div>
              <label className="gt-label">Working Hours</label>
              <input
                type="text"
                value={settings.workingHours || ''}
                onChange={(e) => setSettings({ ...settings, workingHours: e.target.value })}
                className="gt-input"
              />
            </div>
            <div>
              <label className="gt-label">Support Email</label>
              <input
                type="email"
                value={settings.email || ''}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="gt-input"
              />
            </div>
            <div>
              <label className="gt-label">Phone</label>
              <input
                type="text"
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="gt-input"
              />
            </div>
          </div>

          <div className="border-t border-black/5 dark:border-white/5 pt-4 space-y-3">
            <h3 className="font-bold text-sm uppercase tracking-wider text-gray-500">
              System &amp; Notification Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
              {[
                {
                  label: 'Email Notifications Enabled',
                  checked: Boolean(settings.emailNotificationsEnabled),
                  onChange: (v) => setSettings({ ...settings, emailNotificationsEnabled: v })
                },
                {
                  label: 'WhatsApp Notifications Enabled',
                  checked: Boolean(settings.whatsappNotificationsEnabled),
                  onChange: (v) => setSettings({ ...settings, whatsappNotificationsEnabled: v })
                },
                {
                  label: 'Maintenance Mode',
                  checked: Boolean(sysCfg.maintenanceMode),
                  onChange: (v) =>
                    setSettings({ ...settings, systemConfig: { ...sysCfg, maintenanceMode: v } })
                },
                {
                  label: 'Allow Patient Registration',
                  checked: sysCfg.allowPatientRegistration !== false,
                  onChange: (v) =>
                    setSettings({ ...settings, systemConfig: { ...sysCfg, allowPatientRegistration: v } })
                },
                {
                  label: 'Allow Doctor Registration',
                  checked: sysCfg.allowDoctorRegistration !== false,
                  onChange: (v) =>
                    setSettings({ ...settings, systemConfig: { ...sysCfg, allowDoctorRegistration: v } })
                },
                {
                  label: 'Audit Logging Enabled',
                  checked: sysCfg.auditLoggingEnabled !== false,
                  onChange: (v) =>
                    setSettings({ ...settings, systemConfig: { ...sysCfg, auditLoggingEnabled: v } })
                }
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60 cursor-pointer"
                >
                  <span className="font-semibold text-xs">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
            >
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Role Permissions */}
      {tab === 'permissions' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Role-Based Permission Matrix</h2>
            <button
              type="button"
              onClick={handleSavePermissions}
              disabled={saving}
              className="px-5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              {saving ? 'Saving...' : 'Save Permissions'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(permissions).map(([role, perms]) => (
              <div key={role} className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/60 space-y-2">
                <div className="font-extrabold uppercase text-xs tracking-wider text-indigo-600 dark:text-indigo-400">
                  {role}
                </div>
                <div className="space-y-1.5">
                  {(Array.isArray(perms) ? perms : []).map((perm) => (
                    <label key={perm} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={true}
                        disabled={role === 'developer'}
                        onChange={() => handleTogglePermission(role, perm)}
                        className="accent-indigo-600"
                      />
                      <span>{perm}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Audit Logs */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {['all', 'info', 'warning', 'error', 'critical'].map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase ${
                  severityFilter === sev
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-night-card border border-black/10 dark:border-white/10'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
          <div className="rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Severity</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-5 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold">
                      {log.actorName} ({log.actorRole})
                    </td>
                    <td className="px-5 py-3 text-xs font-mono font-bold">{log.action}</td>
                    <td className="px-5 py-3 text-xs uppercase font-bold">{log.severity}</td>
                    <td className="px-5 py-3 text-xs text-gray-600 dark:text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Health & Errors */}
      {tab === 'health' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
              <h3 className="font-extrabold flex items-center gap-2">
                <Server className="w-5 h-5 text-indigo-600" /> Backend &amp; Database Diagnostics
              </h3>
              <div className="text-xs space-y-1.5">
                <div><strong>Backend Status:</strong> {health?.backendStatus || 'unknown'}</div>
                <div><strong>Database Status:</strong> {health?.databaseStatus || 'unknown'} ({health?.databaseName})</div>
                <div><strong>Node Version:</strong> {health?.nodeVersion}</div>
                <div><strong>Memory (Heap / RSS):</strong> {health?.memory?.heapUsedMB} MB / {health?.memory?.rssMB} MB</div>
                <div><strong>Collections:</strong> Users ({health?.collections?.users}), Appointments ({health?.collections?.appointments}), Prescriptions ({health?.collections?.prescriptions})</div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
              <h3 className="font-extrabold flex items-center gap-2">
                <Mail className="w-5 h-5 text-emerald-600" /> Email Service Test
              </h3>
              <p className="text-xs text-gray-500">
                SMTP Configured: <strong>{health?.emailService?.configured ? 'Yes' : 'No'}</strong> | Ready:{' '}
                <strong>{health?.emailService?.smtpReady ? 'Yes' : 'No'}</strong>
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="Recipient email (optional)"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  className="gt-input flex-1"
                />
                <button
                  type="button"
                  onClick={handleSendTestEmail}
                  className="px-4 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Test
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-3">
            <h3 className="font-extrabold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" /> Application Errors &amp; Failed Emails
            </h3>
            {errorsData.errorLogs?.length === 0 && errorsData.failedEmails?.length === 0 ? (
              <p className="text-xs text-gray-500">No application errors or failed emails recorded.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {(errorsData.errorLogs || []).map((e) => (
                  <div key={e._id} className="p-3 rounded-2xl bg-rose-500/10 text-rose-700 dark:text-rose-300">
                    <strong>{e.action}:</strong> {e.details} ({new Date(e.createdAt).toLocaleString()})
                  </div>
                ))}
                {(errorsData.failedEmails || []).map((em) => (
                  <div
                    key={em._id}
                    className="p-3 rounded-2xl bg-amber-500/10 flex items-center justify-between gap-2"
                  >
                    <span>
                      <strong>Failed Email to {em.to}:</strong> {em.error || em.subject}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRetryEmail(em._id)}
                      className="px-3 py-1 rounded-xl bg-amber-600 text-white font-bold"
                    >
                      Retry
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
