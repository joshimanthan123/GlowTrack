import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { skinService } from '../services/api';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { Image as ImageIcon, Calendar, Sparkles, AlertCircle, RefreshCw, BookOpen, Upload } from 'lucide-react';

export default function ProgressPhotos() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [photoLogs, setPhotoLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Before & After selection indices
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const data = await skinService.getLogs();
      setLogs(data);
      
      // Filter out entries with images
      const imagesOnly = data.filter(log => log.imageUrl && log.imageUrl.trim() !== '');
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
          <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Progress Gallery</h1>
          <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Visualize your skincare progress over time and compare your results</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            to="/journal"
            className="flex items-center gap-2 px-5 py-3 rounded-2xl border border-black/10 hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5 text-day-text dark:text-night-text text-xs font-bold shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <BookOpen className="w-4 h-4 text-day-primary" />
            <span>Go to Skin Journal</span>
          </Link>
          <Link
            to="/journal"
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-xs font-bold shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Photo</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-day-text/50 font-medium">Loading progress gallery...</div>
      ) : photoLogs.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Comparison tool column (Left/Mid) */}
          <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-black/5 dark:border-white/5 gap-3">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-day-primary" />
                <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Before & After Slider</h2>
              </div>
              
              {/* Select dropdowns for photos */}
              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 px-2.5 py-1.5 rounded-xl border border-black/5 dark:border-white/5">
                  <span className="opacity-60">Before:</span>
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

                <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 px-2.5 py-1.5 rounded-xl border border-black/5 dark:border-white/5">
                  <span className="opacity-60">After:</span>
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
              <p className="text-center py-10 text-xs text-day-text/50">Error rendering comparison slider.</p>
            )}
          </div>

          {/* Photo Timeline gallery (Right Side) */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[520px]">
            <h2 className="text-lg font-bold font-poppins pb-3 border-b border-black/5 dark:border-white/5 text-day-text dark:text-night-text">Photo Timeline</h2>
            
            <div className="flex-1 overflow-y-auto mt-4 pr-1">
              <div className="grid grid-cols-2 gap-3">
                {photoLogs.map((log, idx) => (
                  <div 
                    key={log._id}
                    className="relative aspect-square rounded-2xl overflow-hidden border border-black/5 cursor-pointer hover:scale-[1.03] transition-transform group"
                    onClick={() => {
                      // Click to select photos for comparison
                      // If clicked photo is older than current 'after', set it as 'before', else 'after'
                      if (idx > afterIdx) setBeforeIdx(idx);
                      else setAfterIdx(idx);
                    }}
                  >
                    <img src={log.imageUrl} alt={log.date} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-[9px] text-white font-bold">{log.date}</span>
                    </div>
                    {/* Selected Badges */}
                    {beforeIdx === idx && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-day-primary text-white text-[8px] font-bold shadow-sm">
                        BEFORE
                      </span>
                    )}
                    {afterIdx === idx && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-day-secondary text-white text-[8px] font-bold shadow-sm">
                        AFTER
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-20 bg-white dark:bg-night-card rounded-3xl border border-black/5 p-8 max-w-xl mx-auto space-y-4">
          <ImageIcon className="w-12 h-12 text-day-primary mx-auto" />
          <h3 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">No Progress Photos</h3>
          <p className="text-sm text-day-text/60 dark:text-night-text/60">
            You haven't uploaded any skincare progress photos yet. When logging skin journal entries, attach a progress image to see them here!
          </p>
          <button
            onClick={() => navigate('/journal')}
            className="px-6 py-2.5 rounded-2xl bg-day-primary text-white text-xs font-bold shadow hover:bg-day-hover"
          >
            Go to Skin Journal
          </button>
        </div>
      )}
    </div>
  );
}
