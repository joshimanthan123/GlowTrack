import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { developerService } from '../services/api';
import { DashboardStatCard, LoadingSpinner } from '../components/doctor/DoctorUI';
import {
  Users,
  Stethoscope,
  UserCheck,
  Calendar,
  FileText,
  Package,
  DollarSign,
  Activity,
  Server,
  Database,
  Mail,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export default function DeveloperDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await developerService.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load developer dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingSpinner label="Loading Developer Console..." />;

  const counts = data?.counts || {};
  const revenue = data?.revenue || {};
  const health = data?.systemHealth || {};
  const activity = data?.recentActivity || [];

  const formatUptime = (sec = 0) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    return `${hrs}h ${mins}m ${sec % 60}s`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Developer System Dashboard</h1>
          <p className="gt-secondary mt-1">
            Platform-wide metrics, revenue overview, system health, and recent audit activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            className="px-4 py-2.5 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-xs font-bold flex items-center gap-2 hover:bg-black/5"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <Link
            to="/developer/users"
            className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2"
          >
            <Users className="w-4 h-4" /> Manage Users
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-600 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {/* Entity Counts */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <DashboardStatCard title="Patients" value={counts.patients || 0} icon={Users} tone="violet" />
        <DashboardStatCard title="Doctors" value={counts.doctors || 0} icon={Stethoscope} tone="blue" />
        <DashboardStatCard title="Receptionists" value={counts.receptionists || 0} icon={UserCheck} tone="rose" />
        <DashboardStatCard title="Appointments" value={counts.appointments || 0} icon={Calendar} tone="emerald" />
        <DashboardStatCard title="Prescriptions" value={counts.prescriptions || 0} icon={FileText} tone="amber" />
        <DashboardStatCard title="Products" value={counts.products || 0} icon={Package} tone="indigo" />
      </div>

      {/* Revenue & System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-600" /> Revenue Overview
            </h2>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Live Ledger
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-xs font-bold text-gray-500 uppercase">Clinic</div>
              <div className="text-xl font-black mt-1">₹{(revenue.clinicRevenue || 0).toFixed(2)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-xs font-bold text-gray-500 uppercase">Pharmacy</div>
              <div className="text-xl font-black mt-1">₹{(revenue.pharmacyRevenue || 0).toFixed(2)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-500/10">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase">Total</div>
              <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                ₹{(revenue.totalRevenue || 0).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Server className="w-5 h-5 text-indigo-600" /> System Health &amp; Status
            </h2>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                health.database === 'connected'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-600'
              }`}
            >
              DB: {health.database || 'unknown'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-gray-500 font-bold flex items-center gap-1">
                <Database className="w-3.5 h-3.5" /> Uptime
              </div>
              <div className="font-extrabold mt-1">{formatUptime(health.uptimeSeconds)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-gray-500 font-bold">Memory RSS</div>
              <div className="font-extrabold mt-1">{health.memoryRssMB || 0} MB</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-gray-500 font-bold flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Email SMTP
              </div>
              <div className="font-extrabold mt-1">{health.emailConfigured ? 'Configured' : 'Not Set'}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/60">
              <div className="text-gray-500 font-bold">Node</div>
              <div className="font-extrabold mt-1">{health.nodeVersion || '—'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent System Activity */}
      <div className="rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-black/5 dark:border-white/5 flex items-center justify-between">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-600" /> Recent System Activity
          </h2>
          <Link to="/developer/system" className="text-xs font-bold text-indigo-600 hover:underline">
            View All Audit Logs →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-night-bg/60 text-xs font-bold uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Severity</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {activity.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-gray-500 text-sm">
                    No audit activity recorded yet.
                  </td>
                </tr>
              ) : (
                activity.map((log) => (
                  <tr key={log._id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold">
                      {log.actorName} <span className="text-gray-400">({log.actorRole})</span>
                    </td>
                    <td className="px-5 py-3 text-xs font-mono font-bold">{log.action}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          log.severity === 'critical' || log.severity === 'error'
                            ? 'bg-rose-500/15 text-rose-600'
                            : log.severity === 'warning'
                              ? 'bg-amber-500/15 text-amber-700'
                              : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {log.severity}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-600 dark:text-slate-300">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
