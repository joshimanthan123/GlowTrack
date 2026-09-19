import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export const SplashScreen = ({ onComplete }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onComplete, 500); // Allow fadeout animation to complete
    }, 2200);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-tr from-[#FAF8FC] via-[#FAFAFC] to-[#FDF8FA] dark:from-[#0B0F19] dark:via-[#0F172A] dark:to-[#17101E] theme-transition"
        >
          {/* Soothing glowing background rings */}
          <div className="absolute w-80 h-80 rounded-full bg-day-primary/5 dark:bg-night-primary/5 blur-3xl" />
          <div className="absolute w-60 h-60 rounded-full bg-day-secondary/5 dark:bg-night-secondary/5 blur-2xl" />

          {/* Animated Logo Container */}
          <div className="relative flex flex-col items-center">
            {/* Glowing outer pulse */}
            <motion.div
              animate={{ 
                scale: [1, 1.15, 1],
                opacity: [0.3, 0.6, 0.3]
              }}
              transition={{ 
                duration: 2, 
                repeat: Infinity,
                ease: 'easeInOut'
              }}
              className="absolute w-24 h-24 rounded-full bg-gradient-to-tr from-day-primary to-day-secondary opacity-20 blur-md dark:from-night-primary dark:to-night-secondary"
            />
            
            {/* Core logo icon */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-lg border border-white/25 dark:border-white/10"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8 text-white">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21L14.907 15.772M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </motion.div>

            {/* Glowing sparkle spark */}
            <motion.span
              animate={{ 
                opacity: [0.4, 1, 0.4],
                rotate: [0, 45, 0]
              }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="absolute -top-3 -right-3 text-2xl text-amber-300 pointer-events-none"
            >
              ✨
            </motion.span>
          </div>

          {/* App Name & Subtext */}
          <div className="mt-6 text-center z-10">
            <motion.h1
              initial={{ y: 15, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="text-3xl font-extrabold tracking-wide bg-gradient-to-r from-day-primary to-day-secondary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary font-poppins"
            >
              GlowTrack
            </motion.h1>
            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 0.6 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className="mt-2 text-xs uppercase tracking-widest text-day-text dark:text-night-text font-medium"
            >
              AI Skincare Companion
            </motion.p>
          </div>

          {/* Subtle loading indicator */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: 140 }}
            transition={{ duration: 1.8, ease: 'easeInOut' }}
            className="h-1 bg-gradient-to-r from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary rounded-full mt-10 opacity-70"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
