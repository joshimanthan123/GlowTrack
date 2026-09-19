import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { 
  LayoutDashboard, 
  CalendarCheck, 
  BookOpen, 
  FlaskConical, 
  Image, 
  BarChart3, 
  LogOut, 
  Sun, 
  Moon,
  Sparkles,
  MessageSquare,
  Users,
  Calendar,
  ShieldAlert,
  ClipboardList,
  ShoppingBag,
  Wallet
} from 'lucide-react';

export const Navbar = () => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const handleLogout = () => {
    authService.logout();
    window.location.href = '/';
  };

  // Determine navigation items by user role
  const getNavItems = () => {
    if (!currentUser) return [];
    
    if (currentUser.role === 'doctor') {
      return [
        { path: '/', label: 'Doctor Hub', icon: LayoutDashboard },
        { path: '/doctor/patients', label: 'Patient Shelf', icon: Users },
        { path: '/admin/products', label: 'Global Catalog', icon: FlaskConical },
        { path: '/doctor/appointments', label: 'Appointments', icon: Calendar },
        { path: '/doctor/chat', label: 'Consultations', icon: MessageSquare }
      ];
    }
    
    if (currentUser.role === 'admin') {
      return [
        { path: '/', label: 'Admin Desk', icon: LayoutDashboard },
        { path: '/admin/doctors', label: 'Doctor Approvals', icon: Users },
        { path: '/admin/users', label: 'User Suspension', icon: ShieldAlert },
        { path: '/admin/products', label: 'Global Catalog', icon: FlaskConical }
      ];
    }
    
    // Default: Patient
    return [
      { path: '/', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/routine', label: 'Routines', icon: CalendarCheck },
      { path: '/journal', label: 'Journal', icon: BookOpen },
      { path: '/products', label: 'Products', icon: FlaskConical },
      { path: '/shop', label: 'Shop', icon: ShoppingBag },
      { path: '/photos', label: 'Photos', icon: Image },
      { path: '/analytics', label: 'Analytics', icon: BarChart3 },
      { path: '/consultation', label: 'Consultation', icon: MessageSquare }
    ];
  };

  const navItems = getNavItems();

  if (!currentUser || location.pathname === '/login' || location.pathname === '/register') {
    return null; // Don't show navbar for unauthenticated pages
  }

  const toggleTheme = () => {
    if (themeMode === 'auto') setThemeMode('light');
    else if (themeMode === 'light') setThemeMode('dark');
    else setThemeMode('auto');
  };

  return (
    <nav className="sticky top-0 z-40 w-full bg-white/70 dark:bg-night-card/70 backdrop-blur-md border-b border-black/5 dark:border-white/5 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo and Brand */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-200">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="font-poppins font-bold text-xl tracking-tight bg-gradient-to-r from-day-primary to-day-secondary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary">
              GlowTrack {currentUser.role !== 'patient' && <span className="text-xs uppercase font-extrabold ml-1 tracking-wider opacity-60">[{currentUser.role}]</span>}
            </span>
          </Link>

          {/* Desktop Nav Items */}
          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-day-primary/10 text-day-primary dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
                      : 'text-day-text/70 dark:text-night-text/70 hover:bg-black/5 dark:hover:bg-white/5 hover:text-day-text dark:hover:text-night-text'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* User Settings & Theme Toggles */}
          <div className="flex items-center gap-3">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              title={`Theme: ${themeMode.toUpperCase()} (Currently ${resolvedTheme.toUpperCase()})`}
              className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-day-text/80 dark:text-night-text/80 hover:bg-black/10 dark:hover:bg-white/10 transition-colors relative"
            >
              {resolvedTheme === 'light' ? (
                <Sun className="w-4 h-4 text-amber-500 animate-spin-slow" />
              ) : (
                <Moon className="w-4 h-4 text-night-accent" />
              )}
              {themeMode === 'auto' && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-day-secondary rounded-full border border-white dark:border-night-card" />
              )}
            </button>

            {/* Wallet Balance Indicator */}
            {currentUser?.role === 'patient' && (
              <Link
                to="/shop"
                title="Wallet Balance - Recharge"
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-500/10 text-xs font-bold font-poppins hover:scale-[1.01] active:scale-[0.99] transition-all"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>${(currentUser.walletBalance !== undefined ? currentUser.walletBalance : 100.00).toFixed(2)}</span>
              </Link>
            )}

            {/* Profile Link */}
            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-day-primary/30 dark:bg-night-primary/30 flex items-center justify-center font-bold text-xs text-day-primary dark:text-night-primary uppercase">
                {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
              </div>
              <span className="text-xs font-semibold text-day-text/85 dark:text-night-text/85">
                {currentUser?.name || 'User'}
              </span>
            </Link>

            {/* Log Out */}
            <button
              onClick={handleLogout}
              className="p-2.5 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-colors"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-night-card/90 backdrop-blur-lg border-t border-black/5 dark:border-white/5 px-2 py-1 shadow-2xl">
        <div className="flex items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl text-[10px] font-medium transition-all ${
                  isActive
                    ? 'text-day-primary dark:text-night-primary'
                    : 'text-day-text/50 dark:text-night-text/50'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
