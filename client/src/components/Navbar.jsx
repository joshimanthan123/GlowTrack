import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeProvider';
import { useAuth } from '../context/AuthContext';
import { authService, cartService, notificationService } from '../services/api';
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
  ShoppingBag,
  ShoppingCart,
  Package,
  Truck,
  Bell,
  CheckCheck,
  Wallet
} from 'lucide-react';

export const Navbar = () => {
  const { resolvedTheme, themeMode, setThemeMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef(null);

  const loadNavbarBadges = async () => {
    if (!currentUser || !localStorage.getItem('glowtrack_token')) return;
    try {
      const notifs = await notificationService.getNotifications().catch(() => []);
      setNotifications(Array.isArray(notifs) ? notifs : []);
      if (currentUser.role === 'patient') {
        const cart = await cartService.getCart().catch(() => ({ itemCount: 0 }));
        setCartCount(cart.itemCount || 0);
      }
    } catch {
      // ignore badge fetch errors
    }
  };

  useEffect(() => {
    loadNavbarBadges();
    const handleCartUpdate = () => loadNavbarBadges();
    window.addEventListener('glowtrack_cart_updated', handleCartUpdate);
    window.addEventListener('glowtrack_notifications_updated', handleCartUpdate);
    return () => {
      window.removeEventListener('glowtrack_cart_updated', handleCartUpdate);
      window.removeEventListener('glowtrack_notifications_updated', handleCartUpdate);
    };
  }, [currentUser?._id, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.read && notif.userId) {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) => prev.map((n) => (n._id === notif._id ? { ...n, read: true } : n)));
      }
      setShowNotifs(false);
      if (notif.link) {
        navigate(notif.link);
      } else if (notif.orderId) {
        navigate(currentUser?.role === 'admin' ? '/admin/orders' : `/orders/${notif.orderId}/track`);
      }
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
        { path: '/admin/appointments', label: 'Clinic Payments', icon: Calendar },
        { path: '/admin/orders', label: 'Orders & Delivery', icon: Truck },
        { path: '/admin/doctors', label: 'Doctors', icon: Users },
        { path: '/admin/users', label: 'Users', icon: ShieldAlert },
        { path: '/admin/products', label: 'Catalog', icon: FlaskConical }
      ];
    }
    
    // Default: Patient
    return [
      { path: '/', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/shop', label: 'Shop', icon: ShoppingBag },
      { path: '/orders', label: 'My Orders', icon: Package },
      { path: '/routine', label: 'Routines', icon: CalendarCheck },
      { path: '/journal', label: 'Journal', icon: BookOpen },
      { path: '/products', label: 'Shelf', icon: FlaskConical },
      { path: '/photos', label: 'Photos', icon: Image },
      { path: '/analytics', label: 'Analytics', icon: BarChart3 },
      { path: '/consultation', label: 'Consult', icon: MessageSquare }
    ];
  };

  const navItems = getNavItems();

  if (!currentUser || currentUser.role === 'patient' || ['/login', '/register', '/doctor/login', '/admin/login', '/pharmacy/login'].includes(location.pathname)) {
    return null; // Patient/Doctor/Admin use their respective layouts; auth pages have no navbar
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
            <span className="font-poppins font-bold text-xl tracking-tight text-violet-700 dark:text-night-primary">
              GlowTrack {currentUser.role !== 'patient' && <span className="text-sm uppercase font-extrabold ml-1 tracking-wider text-gray-600 dark:text-slate-300">[{currentUser.role}]</span>}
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
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[15px] font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary shadow-sm'
                      : 'text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5 hover:text-violet-700 dark:hover:text-night-primary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* User Settings & Theme Toggles */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Cart Badge (Patient) */}
            {currentUser?.role === 'patient' && (
              <Link
                to="/cart"
                title="Shopping Cart"
                className="relative p-2.5 rounded-xl bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 hover:bg-blue-500/20 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            {/* Notification Bell with Unread Badge */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifs((prev) => !prev)}
                title="Notifications"
                className="relative p-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-day-text/80 dark:text-night-text/80 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-black/5 dark:border-white/10 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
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
                  <div className="max-h-80 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-gray-500 dark:text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n._id}
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-blue-50/60 dark:hover:bg-white/5 transition-colors flex gap-3 items-start ${
                            !n.read ? 'bg-blue-50/40 dark:bg-blue-500/5' : ''
                          }`}
                        >
                          <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.read ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'}`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{n.title}</p>
                            <p className="text-xs text-gray-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[11px] text-gray-400 dark:text-slate-400 mt-1">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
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
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-500/20 text-sm font-bold font-poppins hover:scale-[1.01] active:scale-[0.99] transition-all"
              >
                <Wallet className="w-4 h-4" />
                <span>${(currentUser.walletBalance !== undefined ? currentUser.walletBalance : 100.00).toFixed(2)}</span>
              </Link>
            )}

            {/* Profile Link */}
            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-day-primary/25 dark:bg-night-primary/30 flex items-center justify-center font-bold text-sm text-violet-700 dark:text-night-primary uppercase">
                {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
              </div>
              <span className="text-sm font-semibold text-day-text dark:text-night-text">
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
                className={`flex flex-col items-center gap-1 p-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'text-violet-700 dark:text-night-primary'
                    : 'text-day-text/80 dark:text-night-text/80'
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
