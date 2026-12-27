import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import { ProfileAvatar } from './ProfileAvatar';
import { Camera, Trash2, Upload, ZoomIn, CheckCircle2, AlertCircle, X, Loader2 } from 'lucide-react';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export const ProfilePhotoManager = ({ onUpdated }) => {
  const { user, setUser } = useAuth();
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);

  const [rawImageSrc, setRawImageSrc] = useState('');
  const [loadedImg, setLoadedImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Draw cropped preview onto canvas whenever zoom/offset/image changes
  useEffect(() => {
    if (!loadedImg || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const size = 240;
    canvas.width = size;
    canvas.height = size;

    ctx.clearRect(0, 0, size, size);
    const baseScale = Math.max(size / loadedImg.width, size / loadedImg.height);
    const scale = baseScale * zoom;
    const drawW = loadedImg.width * scale;
    const drawH = loadedImg.height * scale;
    const dx = (size - drawW) / 2 + offset.x;
    const dy = (size - drawH) / 2 + offset.y;

    ctx.drawImage(loadedImg, dx, dy, drawW, drawH);
  }, [loadedImg, zoom, offset]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setSuccess('');

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError('Invalid file type. Please select a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File is too large. Maximum allowed size is 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setLoadedImg(img);
        setRawImageSrc(reader.result);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.onerror = () => setError('Could not read the selected image file.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCropped = async () => {
    if (!canvasRef.current) return;
    setUploading(true);
    setProgress(0);
    setError('');
    setSuccess('');

    try {
      const blob = await new Promise((resolve) =>
        canvasRef.current.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
      );
      if (!blob) throw new Error('Failed to process cropped image');

      const formData = new FormData();
      formData.append('photo', blob, `avatar_${Date.now()}.jpg`);

      const res = await authService.uploadProfilePhoto(formData, setProgress);
      if (setUser) {
        setUser((prev) => (prev ? { ...prev, profileImage: res.profileImage } : prev));
      }
      if (onUpdated) onUpdated(res.profileImage);

      setRawImageSrc('');
      setLoadedImg(null);
      setSuccess('Profile photo updated!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to upload profile photo');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleDeletePhoto = async () => {
    if (!user?.profileImage) return;
    if (!window.confirm('Are you sure you want to remove your profile photo?')) return;

    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await authService.deleteProfilePhoto();
      if (setUser) {
        setUser((prev) => (prev ? { ...prev, profileImage: '' } : prev));
      }
      if (onUpdated) onUpdated('');
      setSuccess('Profile photo removed.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to remove profile photo');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/10 shadow-soft space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ProfileAvatar user={user} size="xl" />
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-day-text dark:text-night-text">
              Profile Photo
            </h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              JPG, JPEG, PNG, or WebP up to 5MB. Updates across all portals immediately.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" />
            {user?.profileImage ? 'Change Photo' : 'Upload Photo'}
          </button>
          {user?.profileImage && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeletePhoto}
              className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Remove Photo
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {success}
        </div>
      )}

      {/* Crop & Position Editor Modal/Inline */}
      {rawImageSrc && (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg border border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-gray-600 dark:text-slate-300">
              Crop &amp; Position Photo (Drag to reposition)
            </span>
            <button
              type="button"
              onClick={() => {
                setRawImageSrc('');
                setLoadedImg(null);
              }}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div
              onPointerDown={(e) => {
                setDragging(true);
                setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
              }}
              onPointerMove={(e) => {
                if (!dragging) return;
                setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
              }}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className="w-60 h-60 rounded-full overflow-hidden border-4 border-violet-500/40 shadow-md cursor-move touch-none shrink-0 bg-black/5"
            >
              <canvas ref={canvasRef} className="w-full h-full" />
            </div>

            <div className="flex-1 w-full space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-600 dark:text-slate-300 flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5" /> Zoom ({zoom.toFixed(1)}x)
                </label>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-white/10 accent-violet-600"
                />
              </div>

              {uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-violet-700 dark:text-night-primary">
                    <span>Uploading...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-violet-600 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleSaveCropped}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Saving...' : 'Save Profile Photo'}
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setRawImageSrc('');
                    setLoadedImg(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs sm:text-sm font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
