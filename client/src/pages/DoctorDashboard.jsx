import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../components/ThemeProvider';
import { appointmentService, prescriptionService, notificationService } from '../services/api';
import {
  DashboardStatCard,
  StatusBadge,
  LoadingSpinner,
  EmptyState
} from '../components/doctor/DoctorUI';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  CalendarCheck,
  ArrowRight,
  Bell,
  FileText,
  AlertCircle
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const norm = (s) => (s || 'PENDING').toUpperCase();

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const [appts, rxList, notifs] = await Promise.all([
        appointmentService.getAppointments(),
        prescriptionService.getPrescriptions().catch(() => []),
        notificationService.getNotifications().catch(() => [])
      ]);
      setAppointments(Array.isArray(appts) ? appts : []);
      setPrescriptions(Array.isArray(rxList) ? rxList : []);
      setNotifications(Array.isArray(notifs) ? notifs : []);
    } catch (err) {
      setError(err.message || 'Unable to load clinician dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  const metrics = useMemo(() => {
    const patientMap = {};
    let todayCount = 0;
    let pendingCount = 0;
    let approvedCount = 0;
    let confirmedCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;

    appointments.forEach((a) => {
      if (a.patientId?._id) {
        patientMap[a.patientId._id] = {
          ...a.patientId,
          lastVisit: a.date
        };
      }
      const st = norm(a.status);
      if (a.date === todayStr && !['CANCELLED', 'REJECTED'].includes(st)) todayCount += 1;
      if (st === 'PENDING') pendingCount += 1;
      else if (st === 'APPROVED') approvedCount += 1;
      else if (st === 'CONFIRMED') confirmedCount += 1;
      else if (st === 'COMPLETED') completedCount += 1;
      else if (st === 'CANCELLED' || st === 'REJECTED') cancelledCount += 1;
    });

    const uniquePatients = Object.values(patientMap);
    const upcoming = appointments
      .filter((a) => a.date >= todayStr && ['PENDING', 'APPROVED', 'CONFIRMED'].includes(norm(a.status)))
      .sort((a, b) => (a.date > b.date ? 1 : -1))
      .slice(0, 5);

    return {
      uniquePatients,
      todayCount,
      pendingCount,
      approvedCount,
      confirmedCount,
      completedCount,
      cancelledCount,
      upcoming
    };
  }, [appointments, todayStr]);

  const weeklyChartData = useMemo(() => {
    const labels = [];
    const counts = [];
    for (let i = -3; i <= 3; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      labels.push(d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }));
      counts.push(
        appointments.filter((a) => a.date === iso && !['CANCELLED', 'REJECTED'].includes(norm(a.status))).length
      );
    }
    return {
      labels,
      datasets: [
        {
          label: 'Appointments',
          data: counts,
          backgroundColor: resolvedTheme === 'dark' ? 'rgba(196, 181, 253, 0.75)' : 'rgba(109, 40, 217, 0.75)',
          borderRadius: 8
        }
      ]
    };
  }, [appointments, resolvedTheme]);

  const statusChartData = useMemo(() => ({
    labels: ['Pending', 'Awaiting Payment', 'Confirmed', 'Completed', 'Cancelled/Rejected'],
    datasets: [
      {
        data: [
          metrics.pendingCount,
          metrics.approvedCount,
          metrics.confirmedCount,
          metrics.completedCount,
          metrics.cancelledCount
        ],
        backgroundColor: ['#F59E0B', '#3B82F6', '#10B981', '#8B5CF6', '#F43F5E'],
        borderWidth: 0
      }
    ]
  }), [metrics]);

  const chartTextColor = resolvedTheme === 'dark' ? '#CBD5E1' : '#4B5563';
  const chartGridColor = resolvedTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

  if (loading) {
    return <LoadingSpinner label="Loading clinician workspace..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">
            Welcome back, {user?.name?.startsWith('Dr.') ? user.name : `Dr. ${user?.name || 'Clinician'}`}
          </h1>
          <p className="gt-secondary mt-1">
            Review today&apos;s consultations, pending requests, and assigned patient care.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/doctor/appointments"
            className="px-4 py-2.5 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-sm font-bold shadow flex items-center gap-2"
          >
            <CalendarCheck className="w-4 h-4" />
            Manage Queue
          </Link>
          <Link
            to="/doctor/prescriptions"
            className="px-4 py-2.5 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 text-sm font-bold text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            Issue Prescription
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={loadDashboard} className="underline font-bold">
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <DashboardStatCard title="Today" value={metrics.todayCount} subtitle="Active slots" icon={Calendar} tone="blue" onClick={() => navigate('/doctor/appointments')} />
        <DashboardStatCard title="Pending" value={metrics.pendingCount} subtitle="Need review" icon={Clock} tone="amber" onClick={() => navigate('/doctor/appointments?tab=PENDING')} />
        <DashboardStatCard title="Confirmed" value={metrics.confirmedCount} subtitle="Ready for visit" icon={CalendarCheck} tone="emerald" onClick={() => navigate('/doctor/appointments?tab=CONFIRMED')} />
        <DashboardStatCard title="Completed" value={metrics.completedCount} subtitle="Consultations" icon={CheckCircle2} tone="violet" onClick={() => navigate('/doctor/appointments?tab=HISTORY')} />
        <DashboardStatCard title="Cancelled" value={metrics.cancelledCount} subtitle="Closed slots" icon={XCircle} tone="rose" onClick={() => navigate('/doctor/appointments?tab=HISTORY')} />
        <DashboardStatCard title="My Patients" value={metrics.uniquePatients.length} subtitle={`${prescriptions.length} prescriptions`} icon={Users} tone="slate" onClick={() => navigate('/doctor/patients')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <div>
            <h2 className="gt-card-title">Weekly Appointment Schedule</h2>
            <p className="text-xs text-gray-500 dark:text-slate-400">7-day window centered on today</p>
          </div>
          <div className="h-64">
            <Bar
              data={weeklyChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { ticks: { color: chartTextColor }, grid: { display: false } },
                  y: { beginAtZero: true, ticks: { stepSize: 1, color: chartTextColor }, grid: { color: chartGridColor } }
                }
              }}
            />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <div>
            <h2 className="gt-card-title">Status Distribution</h2>
            <p className="text-xs text-gray-500 dark:text-slate-400">All assigned appointments ({appointments.length})</p>
          </div>
          {appointments.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-gray-500 dark:text-slate-400">
              No appointment data yet.
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <Doughnut
                data={statusChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: chartTextColor, boxWidth: 10, padding: 12, font: { size: 11 } }
                    }
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="gt-card-title">Upcoming &amp; Today&apos;s Consultations</h2>
            <Link to="/doctor/appointments" className="text-xs font-bold text-day-primaryText dark:text-night-primary flex items-center gap-1 hover:underline">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {metrics.upcoming.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming appointments"
              description="New patient consultation requests will appear here as soon as they are booked."
            />
          ) : (
            <div className="divide-y divide-black/5 dark:divide-white/5">
              {metrics.upcoming.map((appt) => (
                <div key={appt._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary flex items-center justify-center font-bold uppercase text-sm shrink-0">
                      {(appt.patientId?.name || 'P').charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-day-text dark:text-night-text truncate">
                        {appt.patientId?.name || 'Patient'}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">
                        {appt.date} &bull; {appt.time} &bull; {appt.consultationType}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={appt.status} />
                    <StatusBadge status={appt.paymentStatus} prefix="Pay: " />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="gt-card-title">Recent Patients</h2>
              <Link to="/doctor/patients" className="text-xs font-bold text-day-primaryText dark:text-night-primary hover:underline">
                Directory
              </Link>
            </div>
            {metrics.uniquePatients.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-slate-400">No assigned patients yet.</p>
            ) : (
              <div className="space-y-2.5">
                {metrics.uniquePatients.slice(0, 4).map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => navigate('/doctor/patients', { state: { selectId: p._id } })}
                    className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 hover:bg-day-primary/10 dark:hover:bg-night-primary/10 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-day-text dark:text-night-text truncate">{p.name}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">
                        {p.skinType || 'Normal'} Skin {p.lastVisit ? `• Last: ${p.lastVisit}` : ''}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gray-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="gt-card-title flex items-center gap-2">
                <Bell className="w-4 h-4 text-day-primaryText dark:text-night-primary" />
                Recent Alerts
              </h2>
              <Link to="/doctor/notifications" className="text-xs font-bold text-day-primaryText dark:text-night-primary hover:underline">
                All
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-slate-400">No recent notifications.</p>
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 3).map((n) => (
                  <div key={n._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg/40 text-xs space-y-0.5">
                    <div className="font-bold text-day-text dark:text-night-text">{n.title}</div>
                    <div className="text-gray-600 dark:text-slate-300 line-clamp-2">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
