import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  Users,
  FolderHeart,
  FileText,
  History,
  ShoppingBag,
  Bell,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  MessageSquare,
  BellRing,
  X
} from 'lucide-react';

export const DOCTOR_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', to: '/doctor/appointments', icon: CalendarCheck },
  { id: 'patients', label: 'My Patients', to: '/doctor/patients', icon: Users },
  { id: 'records', label: 'Patient Records', to: '/doctor/records', icon: FolderHeart },
  { id: 'prescriptions', label: 'Prescriptions', to: '/doctor/prescriptions', icon: FileText },
  { id: 'medicine-reminders', label: 'Medicine Reminders', to: '/doctor/medicine-reminders', icon: BellRing },
  { id: 'treatments', label: 'Treatment History', to: '/doctor/treatments', icon: History },
  { id: 'recommendations', label: 'Product Recommendations', to: '/doctor/recommendations', icon: ShoppingBag },
  { id: 'chat', label: 'Consultation Chat', to: '/doctor/chat', icon: MessageSquare },
  { id: 'notifications', label: 'Notifications', to: '/doctor/notifications', icon: Bell },
  { id: 'profile', label: 'Profile & Settings', to: '/doctor/profile', icon: Settings }
];

export const DoctorSidebar = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  unreadCount = 0,
  pendingApptsCount = 0
}) => {
  const location = useLocation();

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const renderLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {DOCTOR_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to);
        const badge =
          item.id === 'notifications' && unreadCount > 0
            ? unreadCount
            : item.id === 'appointments' && pendingApptsCount > 0
            ? pendingApptsCount
            : 0;

        return (
          <Link
            key={item.id}
            to={item.to}
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? item.label : undefined}
            className={`group flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
              active
                ? 'bg-day-primary/20 text-day-primaryText dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
                : 'text-gray-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 hover:text-day-text dark:hover:text-night-text'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-day-primaryText dark:text-night-primary' : 'text-gray-500 dark:text-slate-400 group-hover:text-day-text dark:group-hover:text-night-text'}`} />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </div>
            {(!collapsed || isMobile) && badge > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-night-card border-r border-black/5 dark:border-white/5 transition-all duration-300 sticky top-0 h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-black/5 dark:border-white/5">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-day-primary to-day-secondary flex items-center justify-center text-white shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-extrabold font-poppins tracking-tight text-day-text dark:text-night-text leading-tight">
                  GlowTrack
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-day-primaryText dark:text-night-primary">
                  Clinician Portal
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-xl text-gray-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {renderLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-night-card h-full flex flex-col shadow-2xl border-r border-black/10 dark:border-white/10 animate-fade-in-up">
            <div className="h-16 px-4 flex items-center justify-between border-b border-black/5 dark:border-white/5">
              <Link to="/" onClick={onCloseMobile} className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-day-primary to-day-secondary flex items-center justify-center text-white shadow-sm">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-base font-extrabold font-poppins text-day-text dark:text-night-text leading-tight">
                    GlowTrack
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-day-primaryText dark:text-night-primary">
                    Clinician Portal
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close menu"
                className="p-2 rounded-xl text-gray-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(true)}
          </aside>
        </div>
      )}
    </>
  );
};
