import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { notificationService } from '../services/api';
import { ProfileAvatar } from './ProfileAvatar';
import {
  LayoutDashboard,
  ClipboardList,
  Boxes,
  Pill,
  CalendarClock,
  PackageCheck,
  Receipt,
  History,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Bell,
  LogOut,
  Menu,
  X
} from 'lucide-react';

const PHARMACY_NAV = [
  { id: 'overview', label: 'Dashboard', to: '/pharmacy/dashboard', icon: LayoutDashboard },
  { id: 'prescriptions', label: 'Incoming Prescriptions', to: '/pharmacy/prescriptions', icon: ClipboardList },
  { id: 'catalogue', label: 'Medicine Catalogue', to: '/pharmacy/catalogue', icon: Pill },
  { id: 'inventory', label: 'Inventory Management', to: '/pharmacy/inventory', icon: Boxes },
  { id: 'batches', label: 'Batch Management', to: '/pharmacy/batches', icon: CalendarClock },
  { id: 'expiry', label: 'Expiry Management', to: '/pharmacy/expiry', icon: CalendarClock },
  { id: 'dispense', label: 'Dispensing', to: '/pharmacy/dispensing', icon: PackageCheck },
  { id: 'billing', label: 'Pharmacy Billing', to: '/pharmacy/billing', icon: Receipt },
  { id: 'sales', label: 'Sales History', to: '/pharmacy/sales', icon: History },
  { id: 'stock-movements', label: 'Stock Movements', to: '/pharmacy/stock-movements', icon: Boxes },
  { id: 'reports', label: 'Stock Reports', to: '/pharmacy/reports', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', to: '/pharmacy/notifications', icon: Bell },
  { id: 'profile', label: 'Profile & Settings', to: '/pharmacy/profile', icon: Settings }
];

export const PharmacistLayout = ({ children }) => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('gt_pharm_sidebar_collapsed') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifs = useCallback(async () => {
    if (!user || !localStorage.getItem('glowtrack_token')) return;
    try {
      const list = await notificationService.getNotifications().catch(() => []);
      setUnreadCount(Array.isArray(list) ? list.filter((n) => !n.read).length : 0);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs, location.pathname]);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('gt_pharm_sidebar_collapsed', String(next));
  };

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
    else setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const handleLogout = () => {
    logout('/pharmacy/login');
  };

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const renderNav = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {PHARMACY_NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to);
        return (
          <Link
            key={item.id}
            to={item.to}
            onClick={isMobile ? () => setMobileOpen(false) : undefined}
            title={collapsed && !isMobile ? item.label : undefined}
            className={`group flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
              active
                ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 shadow-sm'
                : 'text-gray-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-emerald-700 dark:text-emerald-300' : 'text-gray-500 dark:text-slate-400'}`} />
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-day-bg text-day-text dark:bg-night-bg dark:text-night-text theme-transition">
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-night-card border-r border-black/5 dark:border-white/5 transition-all duration-300 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-black/5 dark:border-white/5">
          <Link to="/pharmacy/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0">
              <Pill className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-extrabold font-poppins leading-tight">GlowTrack</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Clinic Pharmacy
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-xl text-gray-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        {renderNav(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-night-card h-full flex flex-col shadow-2xl border-r border-black/10 dark:border-white/10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-black/5 dark:border-white/5">
              <span className="font-bold font-poppins">GlowTrack Pharmacy</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2 rounded-xl">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNav(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-night-card/85 backdrop-blur-md border-b border-black/5 dark:border-white/5 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Integrated Clinic Pharmacy
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/pharmacy/notifications"
              className="relative p-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-700" />}
            </button>
            <Link
              to="/pharmacy/profile"
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10"
            >
              <ProfileAvatar user={user} size="xs" />
              <span className="hidden sm:inline text-xs font-bold text-gray-600 dark:text-slate-300">
                {user?.name || 'Pharmacist'}
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-500/10"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
};
