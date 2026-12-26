import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationService } from '../services/api';
import { LoadingSpinner, EmptyState } from '../components/doctor/DoctorUI';
import { Bell, CheckCheck, Check } from 'lucide-react';

export default function DoctorNotifications() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('ALL');

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const list = await notificationService.getNotifications();
      setNotifications(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Unable to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
    } catch (err) {
      setError(err.message || 'Failed to update notification');
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
    } catch (err) {
      setError(err.message || 'Failed to mark all as read');
    }
  };

  const filtered = useMemo(() => {
    if (filter === 'UNREAD') return notifications.filter((n) => !n.read);
    if (filter === 'APPOINTMENT') return notifications.filter((n) => ['Appointment', 'Payment'].includes(n.type));
    return notifications;
  }, [notifications, filter]);

  if (loading) return <LoadingSpinner label="Loading notification center..." />;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Notifications</h1>
          <p className="gt-secondary mt-1">
            Appointment requests, confirmations, cancellations, and clinic updates.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="px-4 py-2 rounded-2xl bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary text-xs font-bold flex items-center gap-1.5 w-fit"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      <div className="flex gap-2 text-xs font-bold">
        {[
          { id: 'ALL', label: `All (${notifications.length})` },
          { id: 'UNREAD', label: `Unread (${unreadCount})` },
          { id: 'APPOINTMENT', label: 'Appointments & Payments' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              filter === t.id
                ? 'bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900'
                : 'bg-white dark:bg-night-card border border-black/5 dark:border-white/5 text-gray-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="No notifications match the selected filter."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div
              key={n._id}
              className={`p-5 rounded-3xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.read
                  ? 'bg-white dark:bg-night-card border-black/5 dark:border-white/5'
                  : 'bg-day-primary/5 dark:bg-night-primary/10 border-day-primary/30 dark:border-night-primary/30 shadow-soft'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-black/5 dark:bg-white/10">
                    {n.type || 'Notice'}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-day-text dark:text-night-text">{n.title}</h3>
                <p className="text-sm text-gray-600 dark:text-slate-300">{n.message}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.link && (
                  <button
                    type="button"
                    onClick={() => navigate(n.link)}
                    className="px-3.5 py-2 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-bold hover:bg-black/10"
                  >
                    Open
                  </button>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="px-3.5 py-2 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-xs font-bold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
