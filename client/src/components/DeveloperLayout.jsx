import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfilePhotoManager } from './ProfilePhotoManager';
import {
  LayoutDashboard,
  Users,
  Settings2,
  Building2,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Terminal
} from 'lucide-react';

const DEVELOPER_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', to: '/developer', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', to: '/developer/users', icon: Users },
  { id: 'system', label: 'System Management', to: '/developer/system', icon: Settings2 },
  { id: 'clinic', label: 'Clinic Management', to: '/developer/clinic', icon: Building2 }
];

export const DeveloperLayout = ({ children }) => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('gt_developer_sidebar_collapsed') === 'true'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('gt_developer_sidebar_collapsed', String(next));
  };

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
    else setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  const handleLogout = () => {
    logout('/developer-access');
  };

  const isActive = (to) => {
    if (to === '/developer') return location.pathname === '/developer' || location.pathname === '/developer/dashboard';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const renderNav = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {DEVELOPER_NAV_ITEMS.map((item) => {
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
                ? 'bg-indigo-600/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 shadow-sm'
                : 'text-gray-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 hover:text-day-text dark:hover:text-night-text'
            }`}
          >
            <Icon
              className={`w-5 h-5 shrink-0 ${
                active
                  ? 'text-indigo-600 dark:text-indigo-300'
                  : 'text-gray-500 dark:text-slate-400 group-hover:text-day-text dark:group-hover:text-night-text'
              }`}
            />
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
          <Link to="/developer" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-sm shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-extrabold font-poppins leading-tight">GlowTrack</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Developer Console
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
              <span className="font-bold font-poppins">GlowTrack Developer</span>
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
              aria-label="Open developer menu"
              className="md:hidden p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              System Administrator
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-700" />}
            </button>
            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              title="Manage Developer Profile Photo"
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10"
            >
              <ProfileAvatar user={user} size="xs" />
              <span className="hidden sm:inline text-xs font-bold text-gray-600 dark:text-slate-300">
                {user?.name || 'Developer'}
              </span>
            </button>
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

      {showPhotoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-2xl w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-day-text dark:text-night-text">Developer Profile Photo</h3>
              <button type="button" onClick={() => setShowPhotoModal(false)} className="p-1.5 rounded-lg hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ProfilePhotoManager />
          </div>
        </div>
      )}
    </div>
  );
};
