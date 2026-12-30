import React, { useState, useEffect } from 'react';
import { medicineReminderService } from '../services/api';
import { ALARM_TONES, previewTone, stopAlarm } from '../utils/reminderSoundPlayer';
import { Volume2, VolumeX, Play, Square, CheckCircle2, BellRing, Loader2 } from 'lucide-react';

const PERIODS = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' }
];

export const ReminderSoundSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.7);
  const [defaultSound, setDefaultSound] = useState('soft_bell');
  const [periodSounds, setPeriodSounds] = useState({
    morning: 'morning_birds',
    afternoon: 'soft_bell',
    evening: 'gentle_piano',
    night: 'nature_sound'
  });
  const [previewingId, setPreviewingId] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [notifPerm, setNotifPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const prefs = await medicineReminderService.getPreferences();
        if (prefs) {
          if (typeof prefs.soundEnabled === 'boolean') setSoundEnabled(prefs.soundEnabled);
          if (typeof prefs.soundVolume === 'number') setSoundVolume(prefs.soundVolume);
          if (prefs.defaultSound) setDefaultSound(prefs.defaultSound);
          if (prefs.periodSounds) {
            setPeriodSounds((prev) => ({ ...prev, ...prefs.periodSounds }));
          }
        }
      } catch {
        // Use defaults if backend hasn't been restarted or prefs unavailable
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => stopAlarm();
  }, []);

  const handlePreview = async (toneId) => {
    if (previewingId === toneId) {
      stopAlarm();
      setPreviewingId('');
      return;
    }
    setPreviewingId(toneId);
    const res = await previewTone(toneId, soundVolume);
    if (res.autoplayBlocked) {
      setErrorMsg('Browser blocked audio playback. Please interact with the page and try again.');
    }
    setTimeout(() => {
      setPreviewingId((curr) => (curr === toneId ? '' : curr));
    }, 3000);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    setSavedMsg('');
    try {
      await medicineReminderService.updatePreferences({
        soundEnabled,
        soundVolume,
        defaultSound,
        periodSounds
      });
      setSavedMsg('Reminder sound preferences saved!');
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
      setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save sound preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleEnableBrowserNotifs = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm flex items-center gap-3 text-sm text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Reminder Sound Settings...
      </div>
    );
  }

  return (
    <section className="bg-white dark:bg-night-card rounded-3xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-violet-600 dark:text-night-primary" />
            ) : (
              <VolumeX className="w-5 h-5 text-gray-400" />
            )}
            Reminder Sound Settings
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
            Choose custom alarm tones and volume for morning, afternoon, evening, and night doses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {notifPerm !== 'unsupported' && notifPerm !== 'granted' && (
            <button
              type="button"
              onClick={handleEnableBrowserNotifs}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5"
            >
              <BellRing className="w-3.5 h-3.5" /> Enable Notifications
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              soundEnabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200 dark:bg-white/10 text-gray-600 dark:text-slate-300'
            }`}
          >
            {soundEnabled ? 'Sound: Enabled' : 'Sound: Muted'}
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* Volume Control */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-slate-300">
          <span>Alarm Volume</span>
          <span>{Math.round(soundVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          disabled={!soundEnabled}
          value={soundVolume}
          onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
          className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-white/10 accent-violet-600 disabled:opacity-40"
        />
      </div>

      {/* Built-in Alarm Tones Preview Grid */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
          Built-in Alarm Tones (Preview &amp; Select Default)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {ALARM_TONES.map((tone) => {
            const isSelected = defaultSound === tone.id;
            const isPlaying = previewingId === tone.id;
            return (
              <div
                key={tone.id}
                onClick={() => setDefaultSound(tone.id)}
                className={`p-3 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-violet-500/10 border-violet-500 dark:border-night-primary'
                    : 'bg-slate-50 dark:bg-night-bg border-slate-200 dark:border-white/10 hover:border-violet-400'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold text-gray-900 dark:text-white">{tone.label}</div>
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">{tone.description}</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreview(tone.id);
                  }}
                  className="w-full py-1.5 rounded-lg bg-white dark:bg-night-card border border-slate-200 dark:border-white/10 text-[11px] font-bold flex items-center justify-center gap-1 hover:bg-slate-100"
                >
                  {isPlaying ? <Square className="w-3 h-3 text-rose-600" /> : <Play className="w-3 h-3 text-violet-600" />}
                  {isPlaying ? 'Stop' : 'Preview'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Period Sound Assignment */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
          Schedule Period Sounds
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PERIODS.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-2xl bg-slate-50 dark:bg-night-bg border border-slate-200 dark:border-white/10 space-y-2"
            >
              <label className="text-xs font-bold text-gray-700 dark:text-slate-300">{p.label} Reminder</label>
              <div className="flex items-center gap-1.5">
                <select
                  value={periodSounds[p.id] || defaultSound}
                  onChange={(e) => setPeriodSounds((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  disabled={!soundEnabled}
                  className="gt-input py-1.5 px-2 text-xs flex-1"
                >
                  {ALARM_TONES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handlePreview(periodSounds[p.id] || defaultSound)}
                  title="Preview period sound"
                  className="p-2 rounded-xl bg-white dark:bg-night-card border border-slate-200 dark:border-white/10"
                >
                  <Play className="w-3.5 h-3.5 text-violet-600" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Sound Settings'}
        </button>
      </div>
    </section>
  );
};
