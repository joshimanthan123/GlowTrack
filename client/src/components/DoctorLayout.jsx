import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { appointmentService, notificationService } from '../services/api';
import { DoctorSidebar } from './doctor/DoctorSidebar';
import { DoctorHeader } from './doctor/DoctorHeader';

export const DoctorLayout = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('gt_doctor_sidebar_collapsed') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [pendingApptsCount, setPendingApptsCount] = useState(0);

  const loadBadges = useCallback(async () => {
    if (!user || !localStorage.getItem('glowtrack_token')) return;
    try {
      const [notifs, appts] = await Promise.all([
        notificationService.getNotifications().catch(() => []),
        appointmentService.getAppointments().catch(() => [])
      ]);
      setNotifications(Array.isArray(notifs) ? notifs : []);
      if (Array.isArray(appts)) {
        setPendingApptsCount(appts.filter((a) => (a.status || '').toUpperCase() === 'PENDING').length);
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadBadges();
    const refresh = () => loadBadges();
    window.addEventListener('glowtrack_notifications_updated', refresh);
    return () => window.removeEventListener('glowtrack_notifications_updated', refresh);
  }, [loadBadges, location.pathname]);

  const handleToggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('gt_doctor_sidebar_collapsed', String(next));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex bg-day-bg text-day-text dark:bg-night-bg dark:text-night-text theme-transition">
      <DoctorSidebar
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        unreadCount={unreadCount}
        pendingApptsCount={pendingApptsCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <DoctorHeader
          onOpenMobile={() => setMobileOpen(true)}
          notifications={notifications}
          onRefreshNotifications={loadBadges}
        />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
};
