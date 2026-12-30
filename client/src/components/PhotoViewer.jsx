import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ImageOff
} from 'lucide-react';

export default function PhotoViewer({
  isOpen,
  photos = [],
  initialIndex = 0,
  onClose
}) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState('fit'); // 'fit' | 'original'
  const [imgError, setImgError] = useState(false);

  // Touch gesture tracking for mobile swipe
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  useEffect(() => {
    if (isOpen) {
      const safeIndex = Math.max(0, Math.min(initialIndex, Math.max(0, photos.length - 1)));
      setCurrentIndex(safeIndex);
      setZoom(1);
      setViewMode('fit');
      setImgError(false);
    }
  }, [isOpen, initialIndex, photos.length]);

  useEffect(() => {
    setZoom(1);
    setViewMode('fit');
    setImgError(false);
  }, [currentIndex]);

  // Keyboard navigation & Escape close
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        setCurrentIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    // Lock body scroll while viewer is open
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, photos.length, onClose]);

  if (!isOpen || !photos || photos.length === 0) return null;

  const currentPhoto = photos[currentIndex] || photos[0];

  const handlePrev = (e) => {
    e?.stopPropagation();
    if (photos.length <= 1) return;
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    if (photos.length <= 1) return;
    setCurrentIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
  };

  const handleZoomIn = (e) => {
    e?.stopPropagation();
    setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
  };

  const handleZoomOut = (e) => {
    e?.stopPropagation();
    setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
  };

  const toggleViewMode = (e) => {
    e?.stopPropagation();
    if (viewMode === 'fit') {
      setViewMode('original');
      setZoom(1);
    } else {
      setViewMode('fit');
      setZoom(1);
    }
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      touchStartX.current = e.touches[0].clientX;
      touchEndX.current = null;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1) {
      touchEndX.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    if (zoom > 1 || photos.length <= 1) return;

    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm select-none animate-fade-in-up"
      role="dialog"
      aria-modal="true"
      aria-label="Photo Preview Viewer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-neutral-900 text-white shadow-2xl border border-white/15 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-black/40 border-b border-white/10 z-10">
          {/* Counter & Date */}
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-full bg-white/15 text-xs sm:text-sm font-bold tracking-wide">
              {currentIndex + 1} of {photos.length}
            </span>
            {currentPhoto?.date && (
              <span className="text-sm font-semibold text-gray-200">
                {currentPhoto.date}
              </span>
            )}
          </div>

          {/* Zoom & View Mode Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              title="Zoom Out"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <span className="text-xs font-bold min-w-[42px] text-center">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 3}
              title="Zoom In"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleViewMode}
              title={viewMode === 'fit' ? 'Original Size' : 'Fit to Window'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer ml-1"
            >
              {viewMode === 'fit' ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Original</span>
                </>
              ) : (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Fit</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo preview"
              title="Close (Esc)"
              className="p-1.5 rounded-xl bg-rose-500/80 hover:bg-rose-600 text-white transition-colors cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Image Stage */}
        <div
          className="relative flex-1 flex items-center justify-center overflow-auto p-4 min-h-[260px]"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Previous Button */}
          {photos.length > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/65 hover:bg-black/85 border border-white/20 text-white shadow-lg transition-all hover:scale-105 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Image Container */}
          <div className="flex items-center justify-center transition-transform duration-200 ease-out">
            {imgError || !currentPhoto?.imageUrl ? (
              <div className="flex flex-col items-center justify-center gap-3 p-8 rounded-2xl bg-white/5 border border-white/10 text-gray-300">
                <ImageOff className="w-10 h-10 text-gray-400" />
                <p className="text-sm font-semibold">Image unavailable or deleted</p>
              </div>
            ) : (
              <img
                src={currentPhoto.imageUrl}
                alt={currentPhoto.date ? `Skin progress on ${currentPhoto.date}` : 'Journal photo preview'}
                onError={() => setImgError(true)}
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className={`rounded-xl shadow-lg transition-transform duration-200 ${
                  viewMode === 'fit'
                    ? 'max-h-[55vh] max-w-full w-auto h-auto object-contain'
                    : 'max-w-none w-auto h-auto'
                }`}
              />
            )}
          </div>

          {/* Next Button */}
          {photos.length > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/65 hover:bg-black/85 border border-white/20 text-white shadow-lg transition-all hover:scale-105 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Bottom Caption Bar (if notes exist) */}
        {currentPhoto?.notes && (
          <div className="px-4 py-2.5 bg-black/40 border-t border-white/10 text-center z-10">
            <p className="text-sm text-gray-200 max-w-xl mx-auto italic line-clamp-2">
              "{currentPhoto.notes}"
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
