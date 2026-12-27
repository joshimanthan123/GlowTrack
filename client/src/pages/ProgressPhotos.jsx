import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { skinService } from '../services/api';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import PhotoViewer from '../components/PhotoViewer';
import { Image as ImageIcon, Calendar, Sparkles, AlertCircle, RefreshCw, BookOpen, Upload, ZoomIn, ImageOff } from 'lucide-react';

export default function ProgressPhotos() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [photoLogs, setPhotoLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Before & After selection indices
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);

  // Full-screen Photo Viewer State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});

  const loadLogs = async () => {
    try {
      setLoading(true);
      const data = await skinService.getLogs();
      setLogs(data);
      
      // Filter out entries with images (support both imageUrl and photos[])
      const imagesOnly = (data || [])
        .map((log) => ({
          ...log,
          imageUrl: log.imageUrl || log.photos?.[0]?.url || ''
        }))
        .filter((log) => log.imageUrl && log.imageUrl.trim() !== '');
      setPhotoLogs(imagesOnly);

      // Auto-set defaults: Before is the oldest photo, After is the newest photo
      if (imagesOnly.length > 1) {
        setBeforeIdx(imagesOnly.length - 1); // Oldest (at the end since sorted desc)
        setAfterIdx(0); // Newest (at the start)
      } else if (imagesOnly.length === 1) {
        setBeforeIdx(0);
        setAfterIdx(0);
      }
    } catch (err) {
      console.error('Error loading progress photos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Progress Gallery</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Visualize your skincare progress over time and compare your results</p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link
            to="/journal"
            className="flex items-center gap-2 px-5 py-3 rounded-2xl border border-gray-300 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5 text-day-text dark:text-night-text text-[15px] font-bold shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <BookOpen className="w-4 h-4 text-violet-700 dark:text-night-primary" />
            <span>Go to Skin Journal</span>
          </Link>
          <Link
            to="/journal"
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-[15px] font-bold shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Photo</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Loading progress gallery...</div>
      ) : photoLogs.length > 0 ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Comparison tool column (Left/Mid) */}
            <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-black/5 dark:border-white/5 gap-3">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                  <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Before & After Slider</h2>
                </div>
                
                {/* Select dropdowns for photos */}
                <div className="flex items-center gap-2 text-sm">
                  <div className="flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-xl border border-gray-300 dark:border-white/15">
                    <span className="text-gray-600 dark:text-slate-300 font-medium">Before:</span>
                    <select 
                      value={beforeIdx} 
                      onChange={(e) => setBeforeIdx(parseInt(e.target.value))}
                      className="font-bold bg-transparent text-day-text dark:text-night-text focus:outline-none"
                    >
                      {photoLogs.map((log, idx) => (
                        <option key={log._id} value={idx} className="dark:bg-night-card">{log.date}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-xl border border-gray-300 dark:border-white/15">
                    <span className="text-gray-600 dark:text-slate-300 font-medium">After:</span>
                    <select 
                      value={afterIdx} 
                      onChange={(e) => setAfterIdx(parseInt(e.target.value))}
                      className="font-bold bg-transparent text-day-text dark:text-night-text focus:outline-none"
                    >
                      {photoLogs.map((log, idx) => (
                        <option key={log._id} value={idx} className="dark:bg-night-card">{log.date}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Slider Widget */}
              {photoLogs[beforeIdx] && photoLogs[afterIdx] ? (
                <div className="max-w-2xl mx-auto">
                  <BeforeAfterSlider 
                    beforeImage={photoLogs[beforeIdx].imageUrl}
                    afterImage={photoLogs[afterIdx].imageUrl}
                    beforeLabel={`${photoLogs[beforeIdx].date}`}
                    afterLabel={`${photoLogs[afterIdx].date}`}
                  />
                </div>
              ) : (
                <p className="text-center py-10 text-sm text-gray-600 dark:text-slate-300">Error rendering comparison slider.</p>
              )}
            </div>

            {/* Photo Timeline gallery (Right Side - for Before/After selection) */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[520px]">
              <h2 className="text-lg sm:text-xl font-bold font-poppins pb-3 border-b border-black/5 dark:border-white/5 text-day-text dark:text-night-text">Compare Selector</h2>
              
              <div className="flex-1 overflow-y-auto mt-4 pr-1">
                <div className="grid grid-cols-2 gap-3">
                  {photoLogs.map((log, idx) => (
                    <div 
                      key={log._id}
                      className="relative aspect-square rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 cursor-pointer hover:scale-[1.03] transition-transform group"
                      onClick={() => {
                        // Click to select photos for comparison
                        if (idx > afterIdx) setBeforeIdx(idx);
                        else setAfterIdx(idx);
                      }}
                    >
                      {brokenImages[log._id] ? (
                        <div className="w-full h-full bg-black/5 dark:bg-white/5 flex items-center justify-center text-gray-500 dark:text-slate-400">
                          <ImageOff className="w-6 h-6" />
                        </div>
                      ) : (
                        <img
                          src={log.imageUrl}
                          alt={log.date}
                          onError={() => setBrokenImages(prev => ({ ...prev, [log._id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end justify-between gap-1 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBeforeIdx(idx);
                          }}
                          className="px-2 py-1 rounded bg-day-hover text-white text-[10px] font-bold"
                        >
                          Before
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAfterIdx(idx);
                          }}
                          className="px-2 py-1 rounded bg-pink-600 text-white text-[10px] font-bold"
                        >
                          After
                        </button>
                      </div>
                      {/* Selected Badges */}
                      {beforeIdx === idx && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-day-hover text-white text-[10px] font-bold shadow-sm">
                          BEFORE
                        </span>
                      )}
                      {afterIdx === idx && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-pink-600 text-white text-[10px] font-bold shadow-sm">
                          AFTER
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>

          {/* All Journal Photos Grid */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold font-poppins text-day-text dark:text-night-text">All Journal Photos ({photoLogs.length})</h2>
                <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">Click any photo to open full-screen preview with zoom and navigation</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
              {photoLogs.map((log, idx) => (
                <div
                  key={log._id}
                  onClick={() => { setViewerIndex(idx); setViewerOpen(true); }}
                  className="group rounded-2xl overflow-hidden bg-day-bg/60 dark:bg-night-bg/40 border border-black/10 dark:border-white/10 shadow-sm hover:shadow-soft-lg transition-all cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {brokenImages[log._id] ? (
                      <div className="w-full h-full bg-black/5 dark:bg-white/5 flex flex-col items-center justify-center gap-1 text-gray-600 dark:text-slate-300">
                        <ImageOff className="w-6 h-6" />
                        <span className="text-xs font-semibold">Unavailable</span>
                      </div>
                    ) : (
                      <img
                        src={log.imageUrl}
                        alt={`Journal photo from ${log.date}`}
                        onError={() => setBrokenImages(prev => ({ ...prev, [log._id]: true }))}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-bold flex items-center gap-1.5 shadow">
                        <ZoomIn className="w-3.5 h-3.5" /> View
                      </span>
                    </div>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-day-text dark:text-night-text">{log.date}</span>
                    <span className="text-xs font-semibold text-violet-700 dark:text-night-primary">
                      Score: {Math.round(25 - ((log.acne || 1) + (log.redness || 1) + (log.oiliness || 1) + (log.dryness || 1) + (log.pigmentation || 1)))}/25
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-20 bg-white dark:bg-night-card rounded-3xl border border-black/5 p-8 max-w-xl mx-auto space-y-4">
          <ImageIcon className="w-12 h-12 text-violet-700 dark:text-night-primary mx-auto" />
          <h3 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">No Progress Photos</h3>
          <p className="text-base text-gray-600 dark:text-slate-300">
            You haven't uploaded any skincare progress photos yet. When logging skin journal entries, attach a progress image to see them here!
          </p>
          <button
            onClick={() => navigate('/journal')}
            className="px-6 py-3 rounded-2xl bg-day-hover text-white text-[15px] font-bold shadow hover:bg-violet-700"
          >
            Go to Skin Journal
          </button>
        </div>
      )}

      <PhotoViewer
        isOpen={viewerOpen}
        photos={photoLogs}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
}
