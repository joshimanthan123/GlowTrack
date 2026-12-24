import React, { useState, useEffect } from 'react';
import { skinService } from '../services/api';
import PhotoViewer from '../components/PhotoViewer';
import { Calendar, Plus, Upload, BookOpen, AlertCircle, Sparkles, Star, Trash2, ZoomIn, ImageOff } from 'lucide-react';

export default function SkinJournal() {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  
  // Skin condition ratings (1-5)
  const [acne, setAcne] = useState(1);
  const [oiliness, setOiliness] = useState(1);
  const [dryness, setDryness] = useState(1);
  const [pigmentation, setPigmentation] = useState(1);
  const [redness, setRedness] = useState(1);

  // File Upload State
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');
  const [deleteStatus, setDeleteStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Photo Viewer State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerPhotos, setViewerPhotos] = useState([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});

  const openPhotoViewer = (photosList, index = 0) => {
    setViewerPhotos(photosList);
    setViewerIndex(index);
    setViewerOpen(true);
  };

  const loadHistory = async () => {
    try {
      setLoading(true);
      const logs = await skinService.getLogs();
      setHistory(logs);
    } catch (err) {
      console.error('Error fetching skin logs history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleDeleteJournalLog = async (id) => {
    if (!window.confirm('Are you sure you want to delete this skin log entry?')) return;
    try {
      setDeleteStatus('deleting');
      await skinService.deleteLog(id);
      setHistory(prev => prev.filter(log => {
        const logId = log._id ? log._id.toString() : '';
        const targetId = id ? id.toString() : '';
        return logId !== targetId;
      }));
      setDeleteStatus('success');
      setTimeout(() => setDeleteStatus(''), 3000);
    } catch (error) {
      console.error('Error deleting skin log entry:', error);
      setDeleteStatus('error');
      setTimeout(() => setDeleteStatus(''), 4000);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleJournalSubmit = async (e) => {
    e.preventDefault();
    if (!date) return;

    setSubmitting(true);
    setSubmitStatus('saving');

    try {
      const formData = new FormData();
      formData.append('date', date);
      formData.append('acne', acne);
      formData.append('oiliness', oiliness);
      formData.append('dryness', dryness);
      formData.append('pigmentation', pigmentation);
      formData.append('redness', redness);
      formData.append('notes', notes);
      
      if (imageFile) {
        formData.append('image', imageFile);
      }

      await skinService.logSkin(formData);
      
      setSubmitStatus('saved');
      // Clear form
      setNotes('');
      setImageFile(null);
      setImagePreview('');
      
      // Reload history logs list
      await loadHistory();
      setTimeout(() => setSubmitStatus(''), 2000);
    } catch (err) {
      console.error('Error saving skin log:', err);
      setErrorMessage(err.message || 'Server error saving skin log');
      setSubmitStatus('error');
      setTimeout(() => { setSubmitStatus(''); setErrorMessage(''); }, 5000);
    } finally {
      setSubmitting(false);
    }
  };

  const renderRatingBar = (label, value, setter) => {
    return (
      <div className="space-y-2 py-1">
        <div className="flex items-center justify-between text-[15px] font-bold text-day-text dark:text-night-text">
          <span>{label}</span>
          <span className="font-extrabold text-violet-700 dark:text-night-primary">{value} / 5</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min="1"
            max="5"
            value={value}
            onChange={(e) => setter(parseInt(e.target.value))}
            className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-black/5 dark:bg-white/5 accent-day-primary dark:accent-night-primary"
          />
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div>
        <h1 className="gt-page-title tracking-tight">Skin Journal</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Log your daily skin conditions and snap a progress photo</p>
      </div>

      {deleteStatus === 'success' && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold animate-fade-in-up shadow-sm">
          ✓ Skincare journal entry was successfully deleted!
        </div>
      )}
      {deleteStatus === 'deleting' && (
        <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-day-text dark:text-night-text text-sm font-bold animate-pulse">
          Removing skin log entry...
        </div>
      )}
      {deleteStatus === 'error' && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold animate-fade-in-up shadow-sm">
          ❌ Failed to delete journal entry. Please verify the backend server is running and restarted.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Log Journal Form Card */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-black/5 dark:border-white/5">
            <BookOpen className="w-5 h-5 text-violet-700 dark:text-night-primary" />
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Daily Entry</h2>
          </div>

          <form onSubmit={handleJournalSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              
              {/* Sliders Grid */}
              <div className="space-y-4">
                {renderRatingBar('Acne severity', acne, setAcne)}
                {renderRatingBar('Redness', redness, setRedness)}
                {renderRatingBar('Oiliness', oiliness, setOiliness)}
                {renderRatingBar('Dryness', dryness, setDryness)}
                {renderRatingBar('Pigmentation', pigmentation, setPigmentation)}
              </div>

              {/* Photo Upload Area */}
              <div className="flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <label className="gt-label">
                    Progress Photo (Optional)
                  </label>
                  
                  {imagePreview ? (
                    <div
                      onClick={() => openPhotoViewer([{ imageUrl: imagePreview, date, notes: notes || 'Draft journal photo' }], 0)}
                      className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-sm group cursor-pointer"
                    >
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-bold flex items-center gap-1.5">
                          <ZoomIn className="w-3.5 h-3.5" /> Preview
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setImageFile(null); setImagePreview(''); }}
                        className="absolute top-2 right-2 px-3 py-1 rounded-full bg-rose-600 text-white hover:scale-105 transition-transform text-xs font-bold z-10"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <label className="aspect-[4/3] rounded-2xl border-2 border-dashed border-gray-300 dark:border-white/15 flex flex-col items-center justify-center cursor-pointer hover:border-violet-700 hover:bg-black/5 dark:hover:bg-white/5 transition-all p-4 text-center">
                      <Upload className="w-8 h-8 text-gray-600 dark:text-slate-300 mb-2" />
                      <span className="text-sm font-bold text-day-text dark:text-night-text">Upload Progress Photo</span>
                      <span className="text-[13px] text-gray-600 dark:text-slate-300 mt-1">Accepts PNG, JPG (Max 5MB) • Displays in Progress Gallery</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {/* Calendar Date Picker */}
                <div className="space-y-1.5">
                  <label className="gt-label">
                    Log Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-4 w-4 h-4 text-gray-600 dark:text-slate-300" />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                      className="gt-input pl-11 pr-4"
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* Notes Section */}
            <div className="space-y-1.5">
              <label className="gt-label">
                Skincare Notes & Observations
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How does your skin feel? Any breakouts, itching, or glowing results?"
                rows={4}
                className="gt-input"
              />
            </div>

            {submitStatus === 'error' && (
              <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold animate-fade-in-up">
                ❌ Error: {errorMessage}
              </div>
            )}

            {/* Save Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 cursor-pointer disabled:opacity-55"
            >
              {submitStatus === 'saving' 
                ? 'Uploading & Saving...' 
                : submitStatus === 'saved' 
                ? 'Journal Entry Saved! ✓' 
                : 'Save Daily Journal'}
            </button>
          </form>
        </div>

        {/* History Timeline feed (Right Side) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[600px]">
          <h2 className="text-lg sm:text-xl font-bold font-poppins pb-3 border-b border-black/5 dark:border-white/5 text-day-text dark:text-night-text">Journal Feed</h2>
          
          <div className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1">
            {loading ? (
              <p className="text-center py-10 text-sm text-gray-600 dark:text-slate-300">Loading timeline feed...</p>
            ) : history.length > 0 ? (
              history.map(log => (
                <div 
                  key={log._id}
                  className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 space-y-3"
                >
                  <div className="flex justify-between items-center text-sm font-bold text-gray-600 dark:text-slate-300">
                    <span>{log.date}</span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-violet-700 dark:text-night-primary">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>Score: {Math.round(25 - (log.acne + log.redness + log.oiliness + log.dryness + log.pigmentation))} / 25</span>
                      </div>
                      <button
                        onClick={() => handleDeleteJournalLog(log._id)}
                        className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete journal log"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {log.imageUrl && (
                    brokenImages[log._id] ? (
                      <div className="aspect-[4/3] rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex flex-col items-center justify-center gap-1.5 text-gray-600 dark:text-slate-300">
                        <ImageOff className="w-6 h-6" />
                        <span className="text-xs font-semibold">Image unavailable</span>
                      </div>
                    ) : (
                      <div
                        onClick={() => {
                          const allJournalPhotos = history.filter(item => item.imageUrl && item.imageUrl.trim() !== '');
                          const clickedIndex = allJournalPhotos.findIndex(item => item._id === log._id);
                          openPhotoViewer(allJournalPhotos, clickedIndex >= 0 ? clickedIndex : 0);
                        }}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden shadow-sm border border-black/10 dark:border-white/10 cursor-pointer group"
                      >
                        <img
                          src={log.imageUrl}
                          alt={`Skin progress on ${log.date}`}
                          onError={() => setBrokenImages(prev => ({ ...prev, [log._id]: true }))}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-bold flex items-center gap-1.5 shadow">
                            <ZoomIn className="w-3.5 h-3.5" /> View Photo
                          </span>
                        </div>
                      </div>
                    )
                  )}

                  <p className="text-[15px] text-day-text dark:text-night-text leading-relaxed italic">
                    "{log.notes || 'Logged skin conditions checklist.'}"
                  </p>

                  {/* Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {log.acne > 2 && <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">Acne ({log.acne})</span>}
                    {log.redness > 2 && <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300">Red ({log.redness})</span>}
                    {log.oiliness > 3 && <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300">Oily ({log.oiliness})</span>}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-20 text-sm text-gray-600 dark:text-slate-300">
                Your skincare journal is empty. Log your first entry on the left!
              </div>
            )}
          </div>
        </div>

      </div>

      <PhotoViewer
        isOpen={viewerOpen}
        photos={viewerPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
}
