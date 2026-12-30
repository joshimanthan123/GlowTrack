import React from 'react';
import { Search, Loader2, Inbox, X } from 'lucide-react';

export const DashboardStatCard = ({ title, value, subtitle, icon: Icon, tone = 'violet', onClick }) => {
  const tones = {
    violet: 'bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary',
    emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    blue: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    slate: 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex items-center justify-between gap-4 transition-all ${
        onClick ? 'hover:shadow-soft-lg hover:-translate-y-0.5 cursor-pointer' : ''
      }`}
    >
      <div className="space-y-1 min-w-0">
        <span className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400 truncate">
          {title}
        </span>
        <div className="text-2xl sm:text-3xl font-black font-poppins text-day-text dark:text-night-text leading-none">
          {value}
        </div>
        {subtitle && (
          <span className="block text-xs font-medium text-gray-500 dark:text-slate-400 truncate pt-0.5">
            {subtitle}
          </span>
        )}
      </div>
      {Icon && (
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tones[tone] || tones.violet}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Wrapper>
  );
};

export const StatusBadge = ({ status, prefix = '' }) => {
  const norm = String(status || 'PENDING').toUpperCase();
  const label = `${prefix}${norm.replace(/_/g, ' ')}`;

  const styles = {
    PENDING: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/20',
    APPROVED: 'bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-500/20',
    CONFIRMED: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
    COMPLETED: 'bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/20',
    PAID: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
    PAID_AT_CLINIC: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/20',
    CANCELLED: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/20',
    REJECTED: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/20',
    FAILED: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/20',
    REFUND_PENDING: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/20',
    REFUNDED: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/20',
    NOT_INITIATED: 'bg-slate-500/10 text-gray-600 dark:text-slate-400 border-black/10 dark:border-white/10'
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
        styles[norm] || styles.NOT_INITIATED
      }`}
    >
      {label}
    </span>
  );
};

export const SearchBar = ({ value, onChange, placeholder = 'Search...', className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="w-4 h-4 text-gray-400 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="gt-input pl-10 pr-9 py-2.5 text-sm"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
      >
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

export const FilterDropdown = ({ value, onChange, options = [], label = '', className = '' }) => (
  <div className={className}>
    {label && <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400 mb-1">{label}</label>}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="gt-input py-2.5 text-sm font-medium"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);

export const LoadingSpinner = ({ label = 'Loading clinical data...' }) => (
  <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
    <Loader2 className="w-7 h-7 animate-spin text-day-primaryText dark:text-night-primary" />
    <p className="text-sm font-medium text-gray-600 dark:text-slate-300">{label}</p>
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title, description, action = null }) => (
  <div className="p-10 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 shadow-soft text-center flex flex-col items-center justify-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-day-primary/10 dark:bg-night-primary/10 text-day-primaryText dark:text-night-primary flex items-center justify-center">
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="text-base sm:text-lg font-bold font-poppins text-day-text dark:text-night-text">{title}</h3>
    {description && (
      <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md">{description}</p>
    )}
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const ConfirmationDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  children,
  onConfirm,
  onCancel
}) => {
  if (!open) return null;

  const btnStyle =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : 'bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:hover:bg-violet-400 text-white dark:text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 space-y-4 animate-fade-in-up">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {message && <p className="text-sm text-gray-600 dark:text-slate-300">{message}</p>}
        {children}
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-sm font-semibold border border-black/10 dark:border-white/15 text-day-text dark:text-night-text hover:bg-black/5 dark:hover:bg-white/5"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-xl text-sm font-bold shadow disabled:opacity-50 flex items-center gap-1.5 ${btnStyle}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
