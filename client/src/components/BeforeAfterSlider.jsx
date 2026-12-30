import React, { useState, useRef, useEffect, useCallback } from 'react';

export const BeforeAfterSlider = ({
  beforeImage,
  afterImage,
  beforeLabel = 'Before',
  afterLabel = 'After'
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);

  const updatePosition = useCallback((clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const x = clientX - rect.left;
    const position = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(position);
  }, []);

  const handlePointerDown = (e) => {
    setIsDragging(true);
    updatePosition(e.clientX);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e) => {
      updatePosition(e.clientX);
    };
    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging, updatePosition]);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      role="slider"
      aria-label="Before and after comparison slider"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(sliderPosition)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setSliderPosition((p) => Math.max(0, p - 5));
        if (e.key === 'ArrowRight') setSliderPosition((p) => Math.min(100, p + 5));
      }}
      className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden shadow-soft-lg select-none touch-none cursor-ew-resize border border-black/5 dark:border-white/5"
    >
      {/* After Image (Background) */}
      <img
        src={afterImage}
        alt="After Skincare"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      <div className="absolute right-4 bottom-4 bg-night-card/80 backdrop-blur text-white text-xs px-3 py-1.5 rounded-full font-medium tracking-wide uppercase pointer-events-none">
        {afterLabel}
      </div>

      {/* Before Image (Foreground, Clipped) */}
      <div
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{
          clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)`
        }}
      >
        <img
          src={beforeImage}
          alt="Before Skincare"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute left-4 bottom-4 bg-day-hover text-white text-xs px-3 py-1.5 rounded-full font-medium tracking-wide uppercase shadow-sm">
          {beforeLabel}
        </div>
      </div>

      {/* Slider Bar & Handle */}
      <div
        className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize flex items-center justify-center pointer-events-none shadow"
        style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
      >
        <div className="w-9 h-9 rounded-full bg-white shadow-md border border-day-primary/20 flex items-center justify-center text-violet-700 pointer-events-auto hover:scale-110 active:scale-95 transition-transform duration-150">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 15L5.25 12l3-3m7.5 6l3-3-3-3" />
          </svg>
        </div>
      </div>
    </div>
  );
};
