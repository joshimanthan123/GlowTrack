import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { ProfileAvatar } from './ProfileAvatar';
import {
  LayoutDashboard,
  Stethoscope,
  Users,
  Calendar,
  BarChart3,
  UserCircle,
  Settings,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Sparkles
} from 'lucide-react';

const RECEPTIONIST_NAV_ITEMS = [
  { id: 'dashboard', label: 'Receptionist Desk', to: '/receptionist', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments & Payments', to: '/receptionist/appointments', icon: Calendar },
  { id: 'users', label: 'Patients', to: '/receptionist/users', icon: Users },
  { id: 'doctors', label: 'Doctor Schedules', to: '/receptionist/doctors', icon: Stethoscope },
  { id: 'pharmacy', label: 'Pharmacy Overview', to: '/receptionist/pharmacy', icon: BarChart3 }
];

export const ReceptionistLayout = ({ children }) => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('gt_receptionist_sidebar_collapsed') === 'true'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('gt_receptionist_sidebar_collapsed', String(next));
  };

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
    else setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const handleLogout = () => {
    logout('/receptionist/login');
  };

  const isActive = (to) => {
    if (to === '/receptionist') return location.pathname === '/receptionist' || location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const renderNav = (isMobile = false) => (
    <div className="flex-1 flex flex-col justify-between overflow-y-auto px-3 py-4">
      <nav className="space-y-1">
        {RECEPTIONIST_NAV_ITEMS.map((item) => {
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
                  ? 'bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
                  : 'text-gray-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 hover:text-day-text dark:hover:text-night-text'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  active
                    ? 'text-day-primaryText dark:text-night-primary'
                    : 'text-gray-500 dark:text-slate-400 group-hover:text-day-text dark:group-hover:text-night-text'
                }`}
              />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Receptionist Account Section */}
      <div className="pt-4 mt-4 border-t border-black/5 dark:border-white/5 space-y-1">
        {(!collapsed || isMobile) && (
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-slate-500">
            Account
          </div>
        )}
        <Link
          to="/receptionist/profile"
          onClick={isMobile ? () => setMobileOpen(false) : undefined}
          title={collapsed && !isMobile ? 'My Profile' : undefined}
          className={`group flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
            isActive('/receptionist/profile')
              ? 'bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
              : 'text-gray-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 hover:text-day-text dark:hover:text-night-text'
          }`}
        >
          <UserCircle
            className={`w-5 h-5 shrink-0 ${
              isActive('/receptionist/profile')
                ? 'text-day-primaryText dark:text-night-primary'
                : 'text-gray-500 dark:text-slate-400 group-hover:text-day-text dark:group-hover:text-night-text'
            }`}
          />
          {(!collapsed || isMobile) && <span className="truncate">My Profile</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-day-bg text-day-text dark:bg-night-bg dark:text-night-text theme-transition">
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-night-card border-r border-black/5 dark:border-white/5 transition-all duration-300 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-black/5 dark:border-white/5">
          <Link to="/receptionist" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-day-primary to-day-secondary flex items-center justify-center text-white shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-extrabold font-poppins leading-tight">GlowTrack</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-day-primaryText dark:text-night-primary">
                  Receptionist Panel
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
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
              <span className="font-bold font-poppins">GlowTrack Receptionist</span>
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
              aria-label="Open receptionist menu"
              className="md:hidden p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary">
              Clinic Receptionist Desk
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-700" />}
            </button>
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label="Open receptionist profile menu"
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 transition-colors"
              >
                <ProfileAvatar user={user} size="xs" />
                <span className="hidden sm:inline text-xs font-bold text-gray-600 dark:text-slate-300">
                  {user?.name || 'Receptionist'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-500 dark:text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-xl py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-black/5 dark:border-white/5">
                    <div className="text-xs font-extrabold truncate">{user?.name || 'Receptionist'}</div>
                    <div className="text-[11px] text-gray-500 dark:text-slate-400 truncate">{user?.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/receptionist/profile');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <UserCircle className="w-4 h-4 text-day-primaryText dark:text-night-primary" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/receptionist/profile?tab=settings');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <Settings className="w-4 h-4 text-gray-500 dark:text-slate-400" />
                    Account Settings
                  </button>
                  <div className="my-1 border-t border-black/5 dark:border-white/5" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 flex items-center gap-2.5 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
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
