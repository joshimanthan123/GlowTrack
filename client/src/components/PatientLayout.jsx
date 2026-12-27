import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { authService, cartService, notificationService, medicineReminderService } from '../services/api';
import { startAlarmLoop, stopAlarm } from '../utils/reminderSoundPlayer';
import { ProfileAvatar } from './ProfileAvatar';
import {
  LayoutDashboard,
  Sparkles,
  BookOpen,
  ShoppingBag,
  Stethoscope,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Bell,
  CheckCheck,
  ShoppingCart,
  Wallet,
  LogOut,
  Menu,
  X,
  Home,
  HeartPulse
} from 'lucide-react';

const PATIENT_NAV_CATEGORIES = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    items: [
      { label: 'Overview', to: '/' },
      { label: "Today's Skincare", to: '/#summary' },
      { label: 'Upcoming Appointment', to: '/#appointment' },
      { label: 'Recent Activity', to: '/#activity' },
      { label: 'Notifications', to: '/#notifications' }
    ]
  },
  {
    id: 'skincare',
    label: 'My Skincare',
    icon: HeartPulse,
    items: [
      { label: 'Skin Profile', to: '/profile?section=skin' },
      { label: 'Morning Routine', to: '/routine?tab=morning' },
      { label: 'Night Routine', to: '/routine?tab=evening' },
      { label: 'Routine Tracker', to: '/routine' },
      { label: 'Product Shelf', to: '/products' }
    ]
  },
  {
    id: 'journal',
    label: 'Skin Journal',
    icon: BookOpen,
    items: [
      { label: 'Daily Journal', to: '/journal' },
      { label: 'Progress Photos', to: '/photos' },
      { label: 'Skin Progress', to: '/journal#progress' }
    ]
  },
  {
    id: 'shop',
    label: 'Shop',
    icon: ShoppingBag,
    items: [
      { label: 'Browse Products', to: '/shop' },
      { label: 'Shopping Cart', to: '/cart' },
      { label: 'My Orders', to: '/orders' },
      { label: 'Order Tracking', to: '/orders?tab=active' }
    ]
  },
  {
    id: 'doctor',
    label: 'Doctor Care',
    icon: Stethoscope,
    items: [
      { label: 'Find Doctor', to: '/consultation?tab=book' },
      { label: 'Appointments', to: '/consultation?tab=appointments' },
      { label: 'Prescriptions', to: '/consultation?tab=prescriptions' },
      { label: 'Medicine Reminders', to: '/medicine-reminders' },
      { label: 'Consultations Chat', to: '/consultation?tab=chat' }
    ]
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    items: [
      { label: 'Profile Settings', to: '/profile?section=profile' },
      { label: 'Notification Settings', to: '/profile?section=notifications' },
      { label: 'Theme Settings', to: '/profile?section=theme' },
      { label: 'Security', to: '/profile?section=security' }
    ]
  }
];

export const PatientLayout = ({ children }) => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const { user: currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('gt_sidebar_collapsed') === 'true');
  const notifiedBrowserIdsRef = useRef(new Set());
  const [activeAlarm, setActiveAlarm] = useState(null);
  const [alarmAutoplayBlocked, setAlarmAutoplayBlocked] = useState(false);
  const [alarmActing, setAlarmActing] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({
    dashboard: true,
    skincare: false,
    journal: false,
    shop: true,
    doctor: false,
    settings: false
  });
  const [moreOpen, setMoreOpen] = useState(false);

  const [cartCount, setCartCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef(null);

  const loadBadges = async () => {
    if (!currentUser || !localStorage.getItem('glowtrack_token')) return;
    try {
      const [notifs, cart] = await Promise.all([
        notificationService.getNotifications().catch(() => []),
        cartService.getCart().catch(() => ({ itemCount: 0 }))
      ]);
      setNotifications(Array.isArray(notifs) ? notifs : []);
      setCartCount(cart?.itemCount || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadBadges();
    const refresh = () => loadBadges();
    window.addEventListener('glowtrack_cart_updated', refresh);
    window.addEventListener('glowtrack_notifications_updated', refresh);
    return () => {
      window.removeEventListener('glowtrack_cart_updated', refresh);
      window.removeEventListener('glowtrack_notifications_updated', refresh);
    };
  }, [currentUser?._id, location.pathname]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'patient' || !localStorage.getItem('glowtrack_token')) return;
    const pollDue = async () => {
      try {
        const res = await medicineReminderService.getMyReminders({ dueOnly: true });
        const dueList = res?.reminders || [];
        const prefs = res?.preferences || {};
        const pushAllowed =
          prefs.browserPushEnabled !== false &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted';

        for (const rem of dueList) {
          if (notifiedBrowserIdsRef.current.has(rem._id)) continue;
          notifiedBrowserIdsRef.current.add(rem._id);

          const toneId = prefs.periodSounds?.[rem.period] || prefs.defaultSound || 'soft_bell';
          const volume = typeof prefs.soundVolume === 'number' ? prefs.soundVolume : 0.7;

          setActiveAlarm({ reminder: rem, toneId, volume, snoozeMinutes: prefs.snoozeDefaultMinutes || 15 });

          if (prefs.soundEnabled !== false) {
            const playRes = await startAlarmLoop(toneId, volume);
            setAlarmAutoplayBlocked(Boolean(playRes.autoplayBlocked));
          }

          if (pushAllowed) {
            const title = `Medicine Reminder: ${rem.medicineName}`;
            const options = {
              body: `${rem.dosage ? `${rem.dosage} — ` : ''}${rem.period} dose (${rem.scheduledTimeLabel}). ${rem.instructions || ''}`.trim(),
              tag: `glowtrack-rem-${rem._id}`,
              data: { url: '/medicine-reminders' }
            };
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready
                .then((reg) => reg.showNotification(title, options))
                .catch(() => new Notification(title, options));
            } else {
              new Notification(title, options);
            }
          }
          break; // Show one active alarm modal at a time
        }
      } catch {
        // ignore polling errors
      }
    };
    pollDue();
    const interval = setInterval(pollDue, 20000);
    return () => {
      clearInterval(interval);
      stopAlarm();
    };
  }, [currentUser?._id, currentUser?.role]);

  const handleAlarmAction = async (action) => {
    if (!activeAlarm?.reminder?._id) return;
    setAlarmActing(true);
    stopAlarm();
    try {
      await medicineReminderService.recordAction(activeAlarm.reminder._id, {
        action,
        snoozeMinutes: activeAlarm.snoozeMinutes || 15
      });
      setActiveAlarm(null);
      setAlarmAutoplayBlocked(false);
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
    } catch {
      setActiveAlarm(null);
    } finally {
      setAlarmActing(false);
    }
  };

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Automatically expand the category matching the current route
  useEffect(() => {
    const currentFull = `${location.pathname}${location.search}`;
    for (const cat of PATIENT_NAV_CATEGORIES) {
      const match = cat.items.some((item) => {
        const base = item.to.split('#')[0];
        return base === currentFull || (base !== '/' && location.pathname.startsWith(base.split('?')[0]));
      });
      if (match) {
        setExpandedGroups((prev) => ({ ...prev, [cat.id]: true }));
      }
    }
    setMoreOpen(false);
  }, [location.pathname, location.search]);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('gt_sidebar_collapsed', String(next));
  };

  const toggleGroup = (id) => {
    if (collapsed) {
      setCollapsed(false);
      localStorage.setItem('gt_sidebar_collapsed', 'false');
      setExpandedGroups((prev) => ({ ...prev, [id]: true }));
      return;
    }
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode('light');
    else if (themeMode === 'light') setThemeMode('dark');
    else setThemeMode('auto');
  };

  const handleLogout = () => {
    authService.logout();
    window.location.href = '/';
  };

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.read && notif.userId) {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) => prev.map((n) => (n._id === notif._id ? { ...n, read: true } : n)));
      }
      setShowNotifs(false);
      if (notif.link) navigate(notif.link);
      else if (notif.orderId) navigate(`/orders/${notif.orderId}/track`);
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const isItemActive = (to) => {
    const [pathAndQuery] = to.split('#');
    const currentFull = `${location.pathname}${location.search}`;
    if (to.includes('#')) {
      return `${location.pathname}${location.hash}` === to;
    }
    if (pathAndQuery.includes('?')) {
      return currentFull === pathAndQuery;
    }
    return location.pathname === pathAndQuery && !location.search;
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-night-bg text-gray-900 dark:text-night-text">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen bg-white dark:bg-night-card border-r border-slate-200 dark:border-white/10 transition-all duration-300 z-30 flex-shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 dark:border-white/10">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center shadow-sm flex-shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <span className="font-poppins font-extrabold text-lg tracking-tight text-gray-900 dark:text-white truncate">
                GlowTrack
              </span>
            )}
          </Link>
          <button
            onClick={toggleSidebar}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-slate-100 dark:hover:bg-white/10 dark:text-slate-300"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Categories */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 scrollbar-none">
          {PATIENT_NAV_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isExpanded = expandedGroups[cat.id];
            const hasActiveChild = cat.items.some((item) => isItemActive(item.to));

            return (
              <div key={cat.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(cat.id)}
                  title={collapsed ? cat.label : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                    hasActiveChild
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                      : 'text-gray-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${hasActiveChild ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-slate-400'}`} />
                    {!collapsed && <span className="truncate">{cat.label}</span>}
                  </div>
                  {!collapsed && (
                    isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                </button>

                {!collapsed && isExpanded && (
                  <div className="pl-9 pr-1 space-y-0.5">
                    {cat.items.map((item) => {
                      const active = isItemActive(item.to);
                      return (
                        <Link
                          key={item.to + item.label}
                          to={item.to}
                          className={`block px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                            active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold'
                              : 'text-gray-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer Logout */}
        <div className="p-3 border-t border-slate-100 dark:border-white/10">
          <button
            onClick={handleLogout}
            title="Logout"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-night-card/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 md:hidden">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-poppins font-extrabold text-lg text-gray-900 dark:text-white">GlowTrack</span>
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300 font-semibold">
            <span>Patient Care Portal</span>
          </div>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Cart Badge */}
            <Link
              to="/cart"
              title="Shopping Cart"
              className="relative p-2.5 rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 hover:bg-blue-100 transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifs((prev) => !prev)}
                title="Notifications"
                className="relative p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-gray-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-white/10 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-gray-500 dark:text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <button
                          key={n._id}
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-blue-50/50 dark:hover:bg-white/5 transition-colors flex gap-3 items-start ${
                            !n.read ? 'bg-blue-50/30 dark:bg-blue-500/5' : ''
                          }`}
                        >
                          <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.read ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{n.title}</p>
                            <p className="text-xs text-gray-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[11px] text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              title={`Theme: ${themeMode.toUpperCase()} (${resolvedTheme.toUpperCase()})`}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-gray-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors relative"
            >
              {resolvedTheme === 'light' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-blue-400" />}
            </button>

            {/* Wallet Pill */}
            <Link
              to="/shop"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-sm font-bold"
            >
              <Wallet className="w-4 h-4" />
              <span>${(currentUser?.walletBalance ?? 100).toFixed(2)}</span>
            </Link>

            <Link
              to="/profile?section=profile"
              title="Profile Settings"
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
            >
              <ProfileAvatar user={currentUser} size="xs" />
              <span className="hidden lg:inline text-xs font-bold text-gray-800 dark:text-slate-200 max-w-[100px] truncate">
                {currentUser?.name || 'Patient'}
              </span>
            </Link>

            {/* Profile Link */}
            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs uppercase">
                {currentUser?.name ? currentUser.name.charAt(0) : 'P'}
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-white max-w-[120px] truncate">
                {currentUser?.name || 'Patient'}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 pb-20 md:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation: Home, Skincare, Journal, Shop, More */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-night-card/95 backdrop-blur-lg border-t border-slate-200 dark:border-white/10 px-2 py-1.5 shadow-2xl">
        <div className="grid grid-cols-5 gap-1">
          {[
            { label: 'Home', to: '/', icon: Home, match: (p) => p === '/' },
            { label: 'Skincare', to: '/routine', icon: HeartPulse, match: (p) => p.startsWith('/routine') || p.startsWith('/products') },
            { label: 'Journal', to: '/journal', icon: BookOpen, match: (p) => p.startsWith('/journal') || p.startsWith('/photos') },
            { label: 'Shop', to: '/shop', icon: ShoppingBag, match: (p) => p.startsWith('/shop') || p.startsWith('/cart') || p.startsWith('/checkout') }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.match(location.pathname);
            return (
              <Link
                key={tab.label}
                to={tab.to}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                  active ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15' : 'text-gray-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
              moreOpen ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15' : 'text-gray-600 dark:text-slate-300'
            }`}
          >
            <Menu className="w-5 h-5 mb-0.5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-white dark:bg-night-card rounded-t-3xl max-h-[82vh] overflow-y-auto p-5 space-y-5 border-t border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <span className="text-lg font-extrabold text-gray-900 dark:text-white">All GlowTrack Modules</span>
              <button onClick={() => setMoreOpen(false)} className="p-2 rounded-xl bg-slate-100 dark:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {PATIENT_NAV_CATEGORIES.filter((c) => c.id !== 'dashboard').map((cat) => {
                const Icon = cat.icon;
                return (
                  <div key={cat.id} className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      <Icon className="w-4 h-4" />
                      <span>{cat.label}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {cat.items.map((item) => (
                        <Link
                          key={item.to + item.label}
                          to={item.to}
                          onClick={() => setMoreOpen(false)}
                          className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold text-sm flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      )}

      {/* Active Medicine Reminder Alarm Modal */}
      {activeAlarm?.reminder && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border-2 border-violet-500 shadow-2xl space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-violet-500/15 text-violet-700 dark:text-night-primary">
                Medicine Reminder Due
              </span>
              <span className="text-xs font-bold text-gray-500 capitalize">
                {activeAlarm.reminder.period} · {activeAlarm.reminder.scheduledTimeLabel}
              </span>
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">
                {activeAlarm.reminder.medicineName}
              </h3>
              {activeAlarm.reminder.dosage && (
                <p className="text-sm font-bold text-violet-700 dark:text-night-primary mt-0.5">
                  Dosage: {activeAlarm.reminder.dosage}
                </p>
              )}
              {activeAlarm.reminder.instructions && (
                <p className="text-xs text-gray-600 dark:text-slate-300 mt-1.5 bg-slate-50 dark:bg-night-bg p-3 rounded-xl">
                  {activeAlarm.reminder.instructions}
                </p>
              )}
            </div>

            {alarmAutoplayBlocked && (
              <button
                type="button"
                onClick={async () => {
                  const res = await startAlarmLoop(activeAlarm.toneId, activeAlarm.volume);
                  setAlarmAutoplayBlocked(Boolean(res.autoplayBlocked));
                }}
                className="w-full py-2 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold"
              >
                Browser blocked autoplay — Click here to play alarm sound
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                disabled={alarmActing}
                onClick={() => handleAlarmAction('TAKEN')}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Taken
              </button>
              <button
                type="button"
                disabled={alarmActing}
                onClick={() => handleAlarmAction('SNOOZED')}
                className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
              >
                Snooze ({activeAlarm.snoozeMinutes}m)
              </button>
              <button
                type="button"
                disabled={alarmActing}
                onClick={() => handleAlarmAction('DISMISSED')}
                className="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/10 text-gray-800 dark:text-white text-xs font-bold"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
