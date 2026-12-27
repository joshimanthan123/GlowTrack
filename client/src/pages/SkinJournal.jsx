import React, { useState, useEffect, useMemo } from 'react';
import { skinService } from '../services/api';
import PhotoViewer from '../components/PhotoViewer';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
  Calendar,
  Upload,
  BookOpen,
  Star,
  Trash2,
  ZoomIn,
  ImageOff,
  Pencil,
  Search,
  Eye,
  X,
  TrendingUp,
  Stethoscope,
  Sparkles,
  Loader2
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const CONDITION_OPTIONS = [
  'Normal',
  'Clear',
  'Mild Breakout',
  'Acne Flare',
  'Dry / Flaky',
  'Oily / Congested',
  'Sensitive / Irritated',
  'Recovering'
];

const SEVERITY_OPTIONS = ['Mild', 'Moderate', 'Severe'];

const severityBadgeClass = (sev) => {
  if (sev === 'Severe') return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
  if (sev === 'Moderate') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
};

export default function SkinJournal() {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);

  // Form State
  const [editingId, setEditingId] = useState(null);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [skinCondition, setSkinCondition] = useState('Normal');
  const [severity, setSeverity] = useState('Mild');
  const [notes, setNotes] = useState('');

  // Skin condition ratings (1-5)
  const [acne, setAcne] = useState(1);
  const [oiliness, setOiliness] = useState(1);
  const [dryness, setDryness] = useState(1);
  const [pigmentation, setPigmentation] = useState(1);
  const [redness, setRedness] = useState(1);
  const [irritation, setIrritation] = useState(1);

  // Multi-Photo Upload State
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');
  const [deleteStatus, setDeleteStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState('ALL');

  // Detail & Photo Viewer Modals
  const [detailLog, setDetailLog] = useState(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerPhotos, setViewerPhotos] = useState([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});

  // Progress Comparison Selection
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);

  const openPhotoViewer = (photosList, index = 0) => {
    setViewerPhotos(photosList);
    setViewerIndex(index);
    setViewerOpen(true);
  };

  const loadHistory = async () => {
    try {
      setLoading(true);
      const logs = await skinService.getLogs();
      setHistory(Array.isArray(logs) ? logs : []);
    } catch (err) {
      console.error('Error fetching skin logs history:', err);
      setErrorMessage(err.message || 'Failed to load skin journal entries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setDate(new Date().toISOString().split('T')[0]);
    setSkinCondition('Normal');
    setSeverity('Mild');
    setNotes('');
    setAcne(1);
    setOiliness(1);
    setDryness(1);
    setPigmentation(1);
    setRedness(1);
    setIrritation(1);
    setImageFiles([]);
    setImagePreviews([]);
    setExistingPhotos([]);
  };

  const handleStartEdit = (log) => {
    setEditingId(log._id);
    setDate(log.date || new Date().toISOString().split('T')[0]);
    setSkinCondition(log.skinCondition || 'Normal');
    setSeverity(log.severity || 'Mild');
    setNotes(log.notes || '');
    setAcne(log.acne || 1);
    setOiliness(log.oiliness || 1);
    setDryness(log.dryness || 1);
    setPigmentation(log.pigmentation || 1);
    setRedness(log.redness || 1);
    setIrritation(log.irritation || 1);
    setExistingPhotos(
      Array.isArray(log.photos) && log.photos.length > 0
        ? log.photos
        : log.imageUrl
        ? [{ _id: 'legacy', url: log.imageUrl }]
        : []
    );
    setImageFiles([]);
    setImagePreviews([]);
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteJournalLog = async (id) => {
    if (!window.confirm('Are you sure you want to delete this skin log entry?')) return;
    try {
      setDeleteStatus('deleting');
      await skinService.deleteLog(id);
      setHistory((prev) => prev.filter((log) => String(log._id) !== String(id)));
      if (editingId === id) resetForm();
      if (detailLog?._id === id) setDetailLog(null);
      setDeleteStatus('success');
      setTimeout(() => setDeleteStatus(''), 3000);
    } catch (error) {
      console.error('Error deleting skin log entry:', error);
      setDeleteStatus('error');
      setTimeout(() => setDeleteStatus(''), 4000);
    }
  };

  const handleDeleteSavedPhoto = async (logId, photoId) => {
    if (!window.confirm('Remove this photo from the journal entry?')) return;
    try {
      const updated = await skinService.deletePhoto(logId, photoId);
      setHistory((prev) => prev.map((l) => (l._id === updated._id ? updated : l)));
      if (editingId === logId) {
        setExistingPhotos(updated.photos || []);
      }
      if (detailLog?._id === logId) {
        setDetailLog(updated);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete photo');
    }
  };

  const handleImagesChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    const valid = selected.filter((f) => f.type.startsWith('image/')).slice(0, 5);
    setImageFiles((prev) => [...prev, ...valid].slice(0, 5));
    setImagePreviews((prev) => [...prev, ...valid.map((f) => URL.createObjectURL(f))].slice(0, 5));
    e.target.value = '';
  };

  const removeDraftPhoto = (idx) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== idx));
    setImagePreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleJournalSubmit = async (e) => {
    e.preventDefault();
    if (!date) return;

    setSubmitting(true);
    setSubmitStatus('saving');
    setErrorMessage('');

    try {
      const formData = new FormData();
      formData.append('date', date);
      formData.append('skinCondition', skinCondition);
      formData.append('severity', severity);
      formData.append('acne', acne);
      formData.append('oiliness', oiliness);
      formData.append('dryness', dryness);
      formData.append('pigmentation', pigmentation);
      formData.append('redness', redness);
      formData.append('irritation', irritation);
      formData.append('notes', notes);

      imageFiles.forEach((file) => {
        formData.append('images', file);
      });

      if (editingId) {
        await skinService.updateLog(editingId, formData);
      } else {
        await skinService.logSkin(formData);
      }

      setSubmitStatus('saved');
      resetForm();
      await loadHistory();
      setTimeout(() => setSubmitStatus(''), 2500);
    } catch (err) {
      console.error('Error saving skin log:', err);
      setErrorMessage(err.message || 'Server error saving skin log');
      setSubmitStatus('error');
      setTimeout(() => {
        setSubmitStatus('');
      }, 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredHistory = useMemo(() => {
    return history.filter((log) => {
      if (severityFilter !== 'ALL' && (log.severity || 'Mild') !== severityFilter) return false;
      if (conditionFilter !== 'ALL' && (log.skinCondition || 'Normal') !== conditionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          (log.notes || '').toLowerCase().includes(q) ||
          (log.skinCondition || '').toLowerCase().includes(q) ||
          (log.date || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [history, severityFilter, conditionFilter, searchQuery]);

  // All photos flattened for Before/After comparison
  const allPhotos = useMemo(() => {
    const list = [];
    const sortedAsc = [...history].sort((a, b) => (a.date > b.date ? 1 : -1));
    sortedAsc.forEach((log) => {
      const photos = Array.isArray(log.photos) && log.photos.length > 0
        ? log.photos
        : log.imageUrl
        ? [{ url: log.imageUrl }]
        : [];
      photos.forEach((p) => {
        if (p.url) {
          list.push({ imageUrl: p.url, date: log.date, notes: log.notes || log.skinCondition });
        }
      });
    });
    return list;
  }, [history]);

  useEffect(() => {
    if (allPhotos.length >= 2) {
      setBeforeIdx(0);
      setAfterIdx(allPhotos.length - 1);
    }
  }, [allPhotos.length]);

  const trendChartData = useMemo(() => {
    const sortedAsc = [...history].sort((a, b) => (a.date > b.date ? 1 : -1)).slice(-14);
    return {
      labels: sortedAsc.map((l) => l.date),
      datasets: [
        {
          label: 'Acne',
          data: sortedAsc.map((l) => l.acne || 1),
          borderColor: '#e11d48',
          backgroundColor: 'rgba(225, 29, 72, 0.15)',
          tension: 0.3
        },
        {
          label: 'Redness',
          data: sortedAsc.map((l) => l.redness || 1),
          borderColor: '#f97316',
          backgroundColor: 'rgba(249, 115, 22, 0.15)',
          tension: 0.3
        },
        {
          label: 'Dryness',
          data: sortedAsc.map((l) => l.dryness || 1),
          borderColor: '#0ea5e9',
          backgroundColor: 'rgba(14, 165, 233, 0.15)',
          tension: 0.3
        },
        {
          label: 'Oiliness',
          data: sortedAsc.map((l) => l.oiliness || 1),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.15)',
          tension: 0.3
        },
        {
          label: 'Irritation',
          data: sortedAsc.map((l) => l.irritation || 1),
          borderColor: '#ec4899',
          backgroundColor: 'rgba(236, 72, 153, 0.15)',
          tension: 0.3
        }
      ]
    };
  }, [history]);

  const renderRatingBar = (label, value, setter) => (
    <div className="space-y-1.5 py-0.5">
      <div className="flex items-center justify-between text-sm font-bold text-day-text dark:text-night-text">
        <span>{label}</span>
        <span className="font-extrabold text-violet-700 dark:text-night-primary">{value} / 5</span>
      </div>
      <input
        type="range"
        min="1"
        max="5"
        value={value}
        onChange={(e) => setter(parseInt(e.target.value, 10))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-black/5 dark:bg-white/5 accent-day-primary dark:accent-night-primary"
      />
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="gt-page-title tracking-tight">Skin Journal</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">
          Log your daily skin conditions, upload progress photos, and track trends over time
        </p>
      </div>

      {deleteStatus === 'success' && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold animate-fade-in-up shadow-sm">
          Skincare journal entry was successfully deleted.
        </div>
      )}
      {deleteStatus === 'error' && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold animate-fade-in-up shadow-sm">
          Failed to delete journal entry.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Log / Edit Journal Form Card */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/5 dark:border-white/5">
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-violet-700 dark:text-night-primary" />
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">
                {editingId ? 'Edit Journal Entry' : 'Daily Entry'}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleJournalSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="gt-label">Log Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-500 dark:text-slate-400" />
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="gt-input pl-10 pr-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="gt-label">Skin Condition</label>
                <select
                  value={skinCondition}
                  onChange={(e) => setSkinCondition(e.target.value)}
                  className="gt-input py-2.5 text-sm"
                >
                  {CONDITION_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="gt-label">Overall Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="gt-input py-2.5 text-sm"
                >
                  {SEVERITY_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Sliders Grid */}
              <div className="space-y-3">
                {renderRatingBar('Acne', acne, setAcne)}
                {renderRatingBar('Redness', redness, setRedness)}
                {renderRatingBar('Oiliness', oiliness, setOiliness)}
                {renderRatingBar('Dryness', dryness, setDryness)}
                {renderRatingBar('Irritation', irritation, setIrritation)}
                {renderRatingBar('Pigmentation', pigmentation, setPigmentation)}
              </div>

              {/* Multi-Photo Upload Area */}
              <div className="space-y-3">
                <label className="gt-label">Skin Photos (Up to 5)</label>

                <label className="rounded-2xl border-2 border-dashed border-gray-300 dark:border-white/15 flex flex-col items-center justify-center cursor-pointer hover:border-violet-700 hover:bg-black/5 dark:hover:bg-white/5 transition-all p-5 text-center">
                  <Upload className="w-7 h-7 text-gray-600 dark:text-slate-300 mb-2" />
                  <span className="text-sm font-bold text-day-text dark:text-night-text">Upload Skin Photos</span>
                  <span className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                    Select one or multiple PNG/JPG images
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImagesChange}
                    className="hidden"
                  />
                </label>

                {/* Previews of newly selected files */}
                {imagePreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {imagePreviews.map((src, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-black/10">
                        <img
                          src={src}
                          alt={`New preview ${idx + 1}`}
                          onClick={() => openPhotoViewer(imagePreviews.map((u) => ({ imageUrl: u, date })), idx)}
                          className="w-full h-full object-cover cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => removeDraftPhoto(idx)}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Existing saved photos when editing */}
                {editingId && existingPhotos.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-gray-500 dark:text-slate-400">Saved Photos:</span>
                    <div className="grid grid-cols-3 gap-2">
                      {existingPhotos.map((p, idx) => (
                        <div key={p._id || idx} className="relative aspect-square rounded-xl overflow-hidden border border-black/10">
                          <img
                            src={p.url}
                            alt="Saved"
                            onClick={() => openPhotoViewer(existingPhotos.map((ep) => ({ imageUrl: ep.url, date })), idx)}
                            className="w-full h-full object-cover cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedPhoto(editingId, p._id || 'legacy')}
                            className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white"
                            title="Delete saved photo"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Notes Section */}
            <div className="space-y-1.5">
              <label className="gt-label">Skincare Notes &amp; Observations</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How does your skin feel? Any breakouts, itching, or glowing results?"
                rows={3}
                className="gt-input"
              />
            </div>

            {submitStatus === 'error' && errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md transition-all cursor-pointer disabled:opacity-55 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitStatus === 'saving'
                ? 'Uploading & Saving...'
                : submitStatus === 'saved'
                ? editingId
                  ? 'Journal Entry Updated!'
                  : 'Journal Entry Saved!'
                : editingId
                ? 'Update Journal Entry'
                : 'Save Daily Journal'}
            </button>
          </form>
        </div>

        {/* History Timeline Feed (Right Side) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[700px]">
          <div className="pb-3 border-b border-black/5 dark:border-white/5 space-y-3">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">
              Journal History ({filteredHistory.length})
            </h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, date, condition..."
                className="gt-input pl-9 pr-3 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="gt-input py-1.5 text-xs"
              >
                <option value="ALL">All Severities</option>
                {SEVERITY_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value)}
                className="gt-input py-1.5 text-xs"
              >
                <option value="ALL">All Conditions</option>
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1">
            {loading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-violet-600" />
                <p className="text-sm text-gray-500 mt-2">Loading journal entries...</p>
              </div>
            ) : filteredHistory.length > 0 ? (
              filteredHistory.map((log) => {
                const photos =
                  Array.isArray(log.photos) && log.photos.length > 0
                    ? log.photos
                    : log.imageUrl
                    ? [{ _id: 'legacy', url: log.imageUrl }]
                    : [];
                const score = Math.round(
                  30 -
                    ((log.acne || 1) +
                      (log.redness || 1) +
                      (log.oiliness || 1) +
                      (log.dryness || 1) +
                      (log.pigmentation || 1) +
                      (log.irritation || 1))
                );

                return (
                  <div
                    key={log._id}
                    className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 space-y-2.5"
                  >
                    <div className="flex justify-between items-center text-xs font-bold text-gray-600 dark:text-slate-300">
                      <span>{log.date}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="flex items-center gap-1 text-violet-700 dark:text-night-primary">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {score}/24
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailLog(log)}
                          className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                          title="View full entry"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(log)}
                          className="p-1 rounded-lg text-violet-700 dark:text-night-primary hover:bg-violet-500/10"
                          title="Edit entry"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteJournalLog(log._id)}
                          className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-night-primary">
                        {log.skinCondition || 'Normal'}
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${severityBadgeClass(log.severity)}`}>
                        {log.severity || 'Mild'}
                      </span>
                    </div>

                    {photos.length > 0 && (
                      <div className={`grid gap-2 ${photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        {photos.map((p, pIdx) => (
                          <div
                            key={p._id || pIdx}
                            className="relative aspect-[4/3] rounded-xl overflow-hidden border border-black/10 group"
                          >
                            {brokenImages[`${log._id}_${pIdx}`] ? (
                              <div className="w-full h-full flex items-center justify-center bg-black/5 text-gray-500">
                                <ImageOff className="w-5 h-5" />
                              </div>
                            ) : (
                              <>
                                <img
                                  src={p.url}
                                  alt={`Skin on ${log.date}`}
                                  onClick={() =>
                                    openPhotoViewer(
                                      photos.map((ph) => ({ imageUrl: ph.url, date: log.date, notes: log.notes })),
                                      pIdx
                                    )
                                  }
                                  onError={() => setBrokenImages((prev) => ({ ...prev, [`${log._id}_${pIdx}`]: true }))}
                                  className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSavedPhoto(log._id, p._id || 'legacy')}
                                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/65 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                  title="Delete photo"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-sm text-day-text dark:text-night-text leading-relaxed italic">
                      &ldquo;{log.notes || 'Logged skin conditions checklist.'}&rdquo;
                    </p>

                    {Array.isArray(log.doctorObservations) && log.doctorObservations.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <strong>Dr. {log.doctorObservations[log.doctorObservations.length - 1].doctorName}:</strong>{' '}
                          {log.doctorObservations[log.doctorObservations.length - 1].note}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-16 text-sm text-gray-600 dark:text-slate-300">
                {history.length === 0
                  ? 'Your skincare journal is empty. Log your first entry on the left!'
                  : 'No journal entries match your search or filter.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress Tracking: Trends Chart + Photo Comparison */}
      {history.length > 0 && (
        <div id="progress" className="grid grid-cols-1 lg:grid-cols-2 gap-8 scroll-mt-20">
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-violet-700 dark:text-night-primary" />
              <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">
                Skin Condition Trends
              </h2>
            </div>
            <div className="h-64">
              <Line
                data={trendChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: { y: { min: 1, max: 5, ticks: { stepSize: 1 } } }
                }}
              />
            </div>
          </div>

          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">
                  Photo Comparison
                </h2>
              </div>
              {allPhotos.length >= 2 && (
                <div className="flex items-center gap-2 text-xs">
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
              )}
            </div>

            {allPhotos.length >= 2 ? (
              <BeforeAfterSlider
                beforeImage={allPhotos[beforeIdx]?.imageUrl}
                afterImage={allPhotos[afterIdx]?.imageUrl}
                beforeLabel={allPhotos[beforeIdx]?.date || 'Before'}
                afterLabel={allPhotos[afterIdx]?.date || 'After'}
              />
            ) : (
              <div className="h-64 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-sm text-gray-500 dark:text-slate-400 text-center p-6">
                Upload at least 2 skin photos across your journal entries to compare older and newer progress side-by-side.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Entry Detail Modal */}
      {detailLog && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-xl w-full p-6 border border-black/10 dark:border-white/10 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-extrabold text-day-text dark:text-night-text">
                  Journal Entry — {detailLog.date}
                </h3>
                <div className="flex gap-2 mt-1">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-night-primary">
                    {detailLog.skinCondition || 'Normal'}
                  </span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${severityBadgeClass(detailLog.severity)}`}>
                    {detailLog.severity || 'Mild'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                ['Acne', detailLog.acne],
                ['Redness', detailLog.redness],
                ['Oiliness', detailLog.oiliness],
                ['Dryness', detailLog.dryness],
                ['Irritation', detailLog.irritation || 1],
                ['Pigmentation', detailLog.pigmentation]
              ].map(([label, val]) => (
                <div key={label} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex justify-between font-bold">
                  <span>{label}</span>
                  <span className="text-violet-700 dark:text-night-primary">{val || 1}/5</span>
                </div>
              ))}
            </div>

            <p className="text-sm text-day-text dark:text-night-text bg-black/5 dark:bg-white/5 p-3.5 rounded-2xl">
              {detailLog.notes || 'No additional notes recorded.'}
            </p>

            {Array.isArray(detailLog.doctorObservations) && detailLog.doctorObservations.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-gray-500">Doctor Observations</h4>
                {detailLog.doctorObservations.map((obs, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs">
                    <div className="font-bold text-blue-800 dark:text-blue-200">
                      Dr. {obs.doctorName} · {new Date(obs.createdAt).toLocaleDateString()}
                    </div>
                    <p className="mt-1 text-day-text dark:text-night-text">{obs.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PhotoViewer
        isOpen={viewerOpen}
        photos={viewerPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
}
