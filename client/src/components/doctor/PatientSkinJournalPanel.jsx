import React, { useState, useEffect, useMemo } from 'react';
import { skinService } from '../../services/api';
import PhotoViewer from '../PhotoViewer';
import { BeforeAfterSlider } from '../BeforeAfterSlider';
import { BookOpen, Loader2, Stethoscope, Send, Sparkles } from 'lucide-react';

export const PatientSkinJournalPanel = ({ patientId }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [obsNotes, setObsNotes] = useState({});
  const [savingId, setSavingId] = useState('');

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerPhotos, setViewerPhotos] = useState([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);

  useEffect(() => {
    if (!patientId) return;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await skinService.getPatientLogs(patientId);
        setLogs(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || 'Unable to load patient skin journal');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [patientId]);

  const allPhotos = useMemo(() => {
    const list = [];
    const sortedAsc = [...logs].sort((a, b) => (a.date > b.date ? 1 : -1));
    sortedAsc.forEach((log) => {
      const photos =
        Array.isArray(log.photos) && log.photos.length > 0
          ? log.photos
          : log.imageUrl
          ? [{ url: log.imageUrl }]
          : [];
      photos.forEach((p) => {
        if (p.url) list.push({ imageUrl: p.url, date: log.date, notes: log.notes || log.skinCondition });
      });
    });
    return list;
  }, [logs]);

  useEffect(() => {
    if (allPhotos.length >= 2) {
      setBeforeIdx(0);
      setAfterIdx(allPhotos.length - 1);
    }
  }, [allPhotos.length]);

  const handleAddObservation = async (logId) => {
    const note = (obsNotes[logId] || '').trim();
    if (!note) return;
    setSavingId(logId);
    setError('');
    try {
      const updated = await skinService.addDoctorObservation(logId, note);
      setLogs((prev) => prev.map((l) => (l._id === updated._id ? updated : l)));
      setObsNotes((prev) => ({ ...prev, [logId]: '' }));
    } catch (err) {
      setError(err.message || 'Failed to save doctor observation');
    } finally {
      setSavingId('');
    }
  };

  if (loading) {
    return (
      <div className="py-10 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-violet-600" />
        <p className="text-xs text-gray-500 mt-2">Loading patient skin journal...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">
        {error}
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
        <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
        This patient has not logged any skin journal entries yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Photo Comparison if >= 2 photos */}
      {allPhotos.length >= 2 && (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 border border-black/5 dark:border-white/5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-600" />
              Patient Photo Comparison
            </span>
            <div className="flex gap-2 text-xs">
              <select
                value={beforeIdx}
                onChange={(e) => setBeforeIdx(Number(e.target.value))}
                className="gt-input py-1 px-2 text-xs"
              >
                {allPhotos.map((p, i) => (
                  <option key={i} value={i}>Before: {p.date}</option>
                ))}
              </select>
              <select
                value={afterIdx}
                onChange={(e) => setAfterIdx(Number(e.target.value))}
                className="gt-input py-1 px-2 text-xs"
              >
                {allPhotos.map((p, i) => (
                  <option key={i} value={i}>After: {p.date}</option>
                ))}
              </select>
            </div>
          </div>
          <BeforeAfterSlider
            beforeImage={allPhotos[beforeIdx]?.imageUrl}
            afterImage={allPhotos[afterIdx]?.imageUrl}
            beforeLabel={allPhotos[beforeIdx]?.date || 'Before'}
            afterLabel={allPhotos[afterIdx]?.date || 'After'}
          />
        </div>
      )}

      {/* Journal Entries (Read-Only + Doctor Observation Input) */}
      <div className="space-y-4">
        {logs.map((log) => {
          const photos =
            Array.isArray(log.photos) && log.photos.length > 0
              ? log.photos
              : log.imageUrl
              ? [{ url: log.imageUrl }]
              : [];

          return (
            <div
              key={log._id}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg/40 border border-black/5 dark:border-white/5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{log.date}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/15 text-violet-700 dark:text-night-primary">
                    {log.skinCondition || 'Normal'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-500/15 text-slate-700 dark:text-slate-300">
                    {log.severity || 'Mild'}
                  </span>
                </div>
                <span className="text-xs text-gray-500 dark:text-slate-400">
                  Acne {log.acne}/5 · Redness {log.redness}/5 · Oil {log.oiliness}/5 · Dry {log.dryness}/5 · Irrit. {log.irritation || 1}/5
                </span>
              </div>

              {photos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {photos.map((p, idx) => (
                    <img
                      key={idx}
                      src={p.url}
                      alt={`Patient skin ${log.date}`}
                      onClick={() => {
                        setViewerPhotos(photos.map((ph) => ({ imageUrl: ph.url, date: log.date, notes: log.notes })));
                        setViewerIndex(idx);
                        setViewerOpen(true);
                      }}
                      className="w-24 h-24 rounded-xl object-cover border border-black/10 cursor-pointer hover:scale-105 transition-transform"
                    />
                  ))}
                </div>
              )}

              <p className="text-xs text-gray-700 dark:text-slate-300 italic">
                &ldquo;{log.notes || 'No patient notes.'}&rdquo;
              </p>

              {/* Existing Doctor Observations */}
              {Array.isArray(log.doctorObservations) && log.doctorObservations.length > 0 && (
                <div className="space-y-1.5">
                  {log.doctorObservations.map((obs, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs">
                      <span className="font-bold text-blue-800 dark:text-blue-200">
                        Dr. {obs.doctorName} ({new Date(obs.createdAt).toLocaleDateString()}):
                      </span>{' '}
                      <span>{obs.note}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Doctor Observation */}
              <div className="flex gap-2 pt-1">
                <div className="relative flex-1">
                  <Stethoscope className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-400" />
                  <input
                    type="text"
                    value={obsNotes[log._id] || ''}
                    onChange={(e) => setObsNotes((prev) => ({ ...prev, [log._id]: e.target.value }))}
                    placeholder="Add clinical observation (read-only on patient entry)..."
                    className="gt-input pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={savingId === log._id || !(obsNotes[log._id] || '').trim()}
                  onClick={() => handleAddObservation(log._id)}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40"
                >
                  <Send className="w-3 h-3" /> Save
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <PhotoViewer
        isOpen={viewerOpen}
        photos={viewerPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
};
