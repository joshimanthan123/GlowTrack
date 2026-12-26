import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../ThemeProvider';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/api';
import { Menu, Sun, Moon, Bell, CheckCheck, LogOut, User, Sparkles } from 'lucide-react';

export const DoctorHeader = ({ onOpenMobile, notifications = [], onRefreshNotifications }) => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
    else setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      if (onRefreshNotifications) onRefreshNotifications();
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      if (onRefreshNotifications) onRefreshNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/doctor/login');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-night-card/85 backdrop-blur-md border-b border-black/5 dark:border-white/5 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="md:hidden p-2 rounded-xl text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/" className="md:hidden flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-day-primary to-day-secondary flex items-center justify-center text-white">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-bold font-poppins text-day-text dark:text-night-text">GlowTrack</span>
        </Link>

        <div className="hidden md:flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary">
            Single-Clinic Dermatology Portal
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="p-2 rounded-xl bg-black/5 dark:bg-white/5 text-day-text dark:text-night-text hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-700" />}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifs((v) => !v)}
            aria-label="Notifications"
            className="relative p-2 rounded-xl bg-black/5 dark:bg-white/5 text-day-text dark:text-night-text hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-black/5 dark:border-white/5 flex items-center justify-between">
                <span className="text-sm font-bold font-poppins text-day-text dark:text-night-text">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-semibold text-day-primaryText dark:text-night-primary hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-500 dark:text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n._id}
                      type="button"
                      onClick={() => {
                        if (!n.read) handleMarkRead(n._id);
                        setShowNotifs(false);
                        navigate(n.link || '/doctor/notifications');
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors ${
                        !n.read ? 'bg-day-primary/5 dark:bg-night-primary/5' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-day-text dark:text-night-text">{n.title}</span>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-day-primaryText dark:bg-night-primary mt-1 shrink-0" />}
                      </div>
                      <p className="text-xs text-gray-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                    </button>
                  ))
                )}
              </div>

              <Link
                to="/doctor/notifications"
                onClick={() => setShowNotifs(false)}
                className="block py-2.5 text-center text-xs font-bold text-day-primaryText dark:text-night-primary border-t border-black/5 dark:border-white/5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
              >
                Open Notification Center
              </Link>
            </div>
          )}
        </div>

        {/* Doctor Profile Pill */}
        <Link
          to="/doctor/profile"
          className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          <div className="w-7 h-7 rounded-full bg-day-primary/25 text-day-primaryText dark:text-night-primary flex items-center justify-center text-xs font-black uppercase">
            {user?.name?.charAt(0) || <User className="w-3.5 h-3.5" />}
          </div>
          <span className="text-xs font-bold text-day-text dark:text-night-text max-w-[120px] truncate">
            {user?.name || 'Doctor'}
          </span>
        </Link>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          className="p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
