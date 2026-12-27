import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  authService,
  routineService,
  productService,
  skinService,
  appointmentService,
  notificationService,
  orderService
} from '../services/api';
import { ReminderSoundSettings } from '../components/ReminderSoundSettings';
import {
  Sun,
  Moon,
  Flame,
  Droplet,
  Activity,
  Calendar,
  BookOpen,
  ShoppingBag,
  Stethoscope,
  Package,
  Truck,
  Bell,
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
  Plus
} from 'lucide-react';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    if (!currentUser || !localStorage.getItem('glowtrack_token')) {
      navigate('/login');
    }
  }, [currentUser, navigate]);

  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState('Welcome Back');

  // Essential dashboard metrics
  const [skinHealthScore, setSkinHealthScore] = useState(78);
  const [hydrationScore, setHydrationScore] = useState(82);
  const [streakCount] = useState(12);

  // Essential data slices
  const [products, setProducts] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [skinLogs, setSkinLogs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [latestOrder, setLatestOrder] = useState(null);

  // AM / PM Routine Checklists
  const [checkedMorning, setCheckedMorning] = useState({});
  const [checkedEvening, setCheckedEvening] = useState({});

  const loadDashboardData = async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const nowStr = new Date().toISOString().split('T')[0];

      const [shelfList, appts, notesList, logsList, ordersList] = await Promise.all([
        productService.getProducts().catch(() => []),
        appointmentService.getAppointments().catch(() => []),
        notificationService.getNotifications().catch(() => []),
        skinService.getLogs().catch(() => []),
        orderService.getMyOrders({ tab: 'all' }).catch(() => [])
      ]);

      setProducts(shelfList);
      setAppointments(Array.isArray(appts) ? appts : []);
      setNotifications(Array.isArray(notesList) ? notesList.slice(0, 4) : []);
      setSkinLogs(Array.isArray(logsList) ? logsList : []);
      setLatestOrder(Array.isArray(ordersList) && ordersList.length > 0 ? ordersList[0] : null);

      const mornItems = shelfList.filter((p) => p.status === 'Active' && p.category !== 'Treatment');
      const eveItems = shelfList.filter((p) => p.status === 'Active' && p.category !== 'Sunscreen');

      const savedMorn = JSON.parse(localStorage.getItem(`morn_${nowStr}`) || '{}');
      const savedEve = JSON.parse(localStorage.getItem(`eve_${nowStr}`) || '{}');

      const initialMorn = {};
      mornItems.forEach((p) => {
        initialMorn[p._id] = savedMorn[p._id] || false;
      });

      const initialEve = {};
      eveItems.forEach((p) => {
        initialEve[p._id] = savedEve[p._id] || false;
      });

      setCheckedMorning(initialMorn);
      setCheckedEvening(initialEve);

      const total = Object.keys(initialMorn).length + Object.keys(initialEve).length;
      const completed = Object.values(initialMorn).filter(Boolean).length + Object.values(initialEve).filter(Boolean).length;
      const compliance = total > 0 ? Math.round((completed / total) * 100) : 75;
      const logsRatio = Math.min((logsList?.length || 0) / 5, 1);
      setSkinHealthScore(Math.round(40 + compliance * 0.3 + logsRatio * 30));
      setHydrationScore(logsList?.[0]?.moistureLevel || 82);
    } catch (e) {
      console.error('Error loading patient dashboard:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting('Good Morning');
    else if (hour >= 12 && hour < 17) setGreeting('Good Afternoon');
    else setGreeting('Good Evening');

    loadDashboardData();
  }, []);

  // Scroll to hash section when navigated from sidebar (#summary, #appointment, #activity, #notifications)
  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.replace('#', ''));
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      }
    }
  }, [location.hash, loading]);

  const toggleCheck = (id, type) => {
    const nowStr = new Date().toISOString().split('T')[0];
    if (type === 'morning') {
      const next = { ...checkedMorning, [id]: !checkedMorning[id] };
      setCheckedMorning(next);
      localStorage.setItem(`morn_${nowStr}`, JSON.stringify(next));
      routineService.logRoutine({ date: nowStr, morning: { completed: true } }).catch(() => {});
    } else {
      const next = { ...checkedEvening, [id]: !checkedEvening[id] };
      setCheckedEvening(next);
      localStorage.setItem(`eve_${nowStr}`, JSON.stringify(next));
      routineService.logRoutine({ date: nowStr, evening: { completed: true } }).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
        <p className="mt-3 text-gray-600 dark:text-slate-300 font-medium">Loading your skincare dashboard...</p>
      </div>
    );
  }

  const morningProducts = products.filter((p) => p.status === 'Active' && p.category !== 'Treatment');
  const eveningProducts = products.filter((p) => p.status === 'Active' && p.category !== 'Sunscreen');

  const morningDone = Object.values(checkedMorning).filter(Boolean).length;
  const morningPct = morningProducts.length > 0 ? Math.round((morningDone / morningProducts.length) * 100) : 0;

  const eveningDone = Object.values(checkedEvening).filter(Boolean).length;
  const eveningPct = eveningProducts.length > 0 ? Math.round((eveningDone / eveningProducts.length) * 100) : 0;

  const upcomingAppt = appointments.find((a) => !['CANCELLED', 'COMPLETED', 'REJECTED'].includes((a.status || '').toUpperCase()));
  const latestJournal = skinLogs[0] || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* 1. Personalized Welcome + Quick Action Shortcuts */}
      <section className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
              {currentUser?.skinType || 'Normal'} Skin Profile
            </span>
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 text-xs font-extrabold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" /> {streakCount}-Day Streak
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            {greeting}, {currentUser?.name?.split(' ')[0] || 'Patient'}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300">
            Here is your daily skincare overview, upcoming care, and latest order updates.
          </p>
        </div>

        {/* Quick Action Shortcuts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            to="/routine"
            className="px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
          >
            <Sparkles className="w-4 h-4" /> Log Routine
          </Link>
          <Link
            to="/journal"
            className="px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Journal
          </Link>
          <Link
            to="/shop"
            className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-900 dark:text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Shop
          </Link>
          <Link
            to="/consultation?tab=book"
            className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-900 dark:text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Book Doctor
          </Link>
        </div>
      </section>

      {/* 2. Morning & Night Routine Progress + Skin Progress Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Morning & Night Skincare Progress */}
        <section
          id="summary"
          className="lg:col-span-2 bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">
              Today&apos;s Skincare Routine
            </h2>
            <Link to="/routine" className="text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1">
              Open Tracker <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Morning Routine Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-gray-900 dark:text-white text-sm">
                  <Sun className="w-4 h-4 text-amber-500" /> Morning Routine
                </div>
                <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400">{morningPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${morningPct}%` }} />
              </div>
              {morningProducts.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  No morning products on your shelf yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {morningProducts.map((p) => {
                    const checked = Boolean(checkedMorning[p._id]);
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => toggleCheck(p._id, 'morning')}
                        className="w-full flex items-center gap-2 text-left text-xs font-semibold py-1 text-gray-800 dark:text-slate-200 hover:text-blue-600"
                      >
                        {checked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        )}
                        <span className={checked ? 'line-through text-gray-400' : ''}>{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Night Routine Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold text-gray-900 dark:text-white text-sm">
                  <Moon className="w-4 h-4 text-indigo-500" /> Night Routine
                </div>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">{eveningPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full transition-all" style={{ width: `${eveningPct}%` }} />
              </div>
              {eveningProducts.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  No night products on your shelf yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {eveningProducts.map((p) => {
                    const checked = Boolean(checkedEvening[p._id]);
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => toggleCheck(p._id, 'evening')}
                        className="w-full flex items-center gap-2 text-left text-xs font-semibold py-1 text-gray-800 dark:text-slate-200 hover:text-emerald-600"
                      >
                        {checked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        )}
                        <span className={checked ? 'line-through text-gray-400' : ''}>{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Skin Progress Summary */}
        <section className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Skin Progress</h2>
            <Link to="/journal#progress" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
              Skin Progress →
            </Link>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <div>
                  <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Skin Health Score</p>
                  <p className="text-2xl font-black text-gray-900 dark:text-white">{skinHealthScore}/100</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Droplet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Hydration Level</p>
                  <p className="text-2xl font-black text-gray-900 dark:text-white">{hydrationScore}%</p>
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/photos"
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-gray-900 dark:text-white text-xs font-bold text-center"
          >
            Compare Progress Photos
          </Link>
        </section>
      </div>

      {/* 3. Upcoming Appointment + Recent Journal + Recent Order */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Upcoming Appointment */}
        <section
          id="appointment"
          className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" /> Upcoming Appointment
            </h2>
            <Link to="/consultation?tab=appointments" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
              View All
            </Link>
          </div>

          {upcomingAppt ? (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                {upcomingAppt.status}
              </span>
              <p className="font-extrabold text-gray-900 dark:text-white pt-1">
                Dr. {upcomingAppt.doctorId?.name || 'Dermatologist'}
              </p>
              <p className="text-xs text-gray-600 dark:text-slate-300">
                {upcomingAppt.date} · {upcomingAppt.timeSlot}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg text-sm text-gray-600 dark:text-slate-400">
              No upcoming dermatologist appointments scheduled.
            </div>
          )}

          <Link
            to="/consultation?tab=book"
            className="w-full py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-bold text-center"
          >
            Schedule Consultation
          </Link>
        </section>

        {/* Recent Journal Activity */}
        <section
          id="activity"
          className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-600" /> Recent Journal
            </h2>
            <Link to="/journal" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
              Journal →
            </Link>
          </div>

          {latestJournal ? (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-1.5">
              <p className="text-xs font-bold text-gray-500 dark:text-slate-400">
                {new Date(latestJournal.date || latestJournal.createdAt).toLocaleDateString()}
              </p>
              <p className="font-extrabold text-gray-900 dark:text-white text-sm">
                Condition: {latestJournal.skinCondition || 'Logged'} · Moisture: {latestJournal.moistureLevel || 80}%
              </p>
              {latestJournal.notes && (
                <p className="text-xs text-gray-600 dark:text-slate-300 line-clamp-2">{latestJournal.notes}</p>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg text-sm text-gray-600 dark:text-slate-400">
              No skin journal entries recorded yet.
            </div>
          )}

          <Link
            to="/journal"
            className="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center"
          >
            Log Today&apos;s Skin Check-In
          </Link>
        </section>

        {/* Recent Order Status */}
        <section className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-600" /> Recent Order
            </h2>
            <Link to="/orders" className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
              My Orders →
            </Link>
          </div>

          {latestOrder ? (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-blue-600 dark:text-blue-400 text-sm">{latestOrder.orderId}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  {latestOrder.currentStatus}
                </span>
              </div>
              <p className="text-xs font-bold text-gray-900 dark:text-white line-clamp-1">
                {latestOrder.items.map((i) => i.name).join(', ')}
              </p>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Total: ${latestOrder.pricing?.totalAmount?.toFixed(2)} · {latestOrder.paymentMethod}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg text-sm text-gray-600 dark:text-slate-400">
              No recent orders placed.
            </div>
          )}

          {latestOrder ? (
            <Link
              to={`/orders/${latestOrder.orderId}/track`}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold text-center flex items-center justify-center gap-1.5"
            >
              <Truck className="w-4 h-4" /> Track Order
            </Link>
          ) : (
            <Link
              to="/shop"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold text-center"
            >
              Browse Skincare Shop
            </Link>
          )}
        </section>
      </div>

      {/* 4. Reminder Sound Settings */}
      <ReminderSoundSettings />

      {/* 5. Compact Notifications Panel */}
      <section
        id="notifications"
        className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" /> Recent Notifications
          </h2>
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-slate-400">You&apos;re all caught up — no new notifications.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  !n.read
                    ? 'bg-blue-50/50 border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20'
                    : 'bg-slate-50 border-slate-200 dark:bg-night-bg dark:border-white/10'
                }`}
              >
                <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.read ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{n.title}</p>
                  <p className="text-xs text-gray-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
