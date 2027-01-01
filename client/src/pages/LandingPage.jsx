import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, Activity, Calendar, ShieldCheck, Heart, Mail, Smartphone, Globe } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-tr from-[#FAF8FC] via-[#FAFAFC] to-[#FDF8FA] dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] text-day-text dark:text-night-text theme-transition pb-12">
      
      {/* 1. Navigation Bar */}
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between border-b border-black/5 dark:border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center shadow-md">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-poppins font-black text-xl tracking-tight text-violet-700 dark:text-night-primary">
            GlowTrack
          </span>
        </div>

        {/* Links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-bold uppercase tracking-wider text-day-text dark:text-night-text">
          <a href="#about" className="hover:text-violet-700 dark:hover:text-night-primary transition-colors">About</a>
          <a href="#features" className="hover:text-violet-700 dark:hover:text-night-primary transition-colors">Features</a>
          <a href="#contact" className="hover:text-violet-700 dark:hover:text-night-primary transition-colors">Contact</a>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link 
            to="/login"
            className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-gray-300 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 text-sm sm:text-[15px] font-bold text-day-text dark:text-night-text transition-all whitespace-nowrap"
          >
            Sign In
          </Link>
          <Link 
            to="/register"
            className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-sm sm:text-[15px] font-bold shadow-md transition-all flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
          >
            Register <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-3xl mx-auto space-y-6"
        >
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-day-primary/15 border border-day-primary/30 text-violet-700 dark:bg-night-primary/25 dark:border-night-primary/30 dark:text-night-primary text-xs sm:text-sm font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 fill-current" /> AI-Powered Skincare Intelligence
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-extrabold font-poppins tracking-tight leading-[1.1] text-day-text dark:text-night-text">
            Elevate Your Skincare <br />
            <span className="text-violet-700 dark:text-night-primary">
              Track, Match, Consult
            </span>
          </h1>

          <p className="text-base sm:text-lg text-gray-600 dark:text-slate-300 font-medium leading-relaxed max-w-xl mx-auto">
            GlowTrack helps you log your routines, map ingredient metrics, compare visual timelines, and consult directly with clinical dermatologists.
          </p>

          <div className="flex flex-wrap justify-center gap-4 pt-4">
            <Link
              to="/register"
              className="px-8 py-4 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-base flex items-center gap-2 cursor-pointer"
            >
              Start Tracking For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="px-8 py-4 rounded-2xl border border-gray-300 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5 text-day-text dark:text-night-text font-bold transition-all text-base"
            >
              Explore Features
            </a>
          </div>
        </motion.div>

        {/* Hero Abstract Graphic */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="max-w-4xl mx-auto relative p-4 rounded-3xl bg-white/20 dark:bg-white/5 border border-black/5 dark:border-white/5 shadow-2xl backdrop-blur-md"
        >
          <img 
            src="https://images.unsplash.com/photo-1556228720-195a672e8a03?w=1000&q=80" 
            alt="Premium wellness skincare display" 
            className="w-full h-80 sm:h-96 object-cover rounded-2xl opacity-90 dark:opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FAFAFC] via-transparent to-transparent dark:from-[#0F172A] rounded-2xl" />
        </motion.div>
      </section>

      {/* 3. About Section */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-black/5 dark:border-white/5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">
              Scientific Progress Tracking
            </h2>
            <p className="text-base text-day-text dark:text-night-text font-normal leading-relaxed">
               Skincare shouldn't be guesswork. GlowTrack introduces clinical structure to your beauty routine, allowing you to trace changes over time. By logging metrics like oiliness, redness, and hydration daily, we dynamically generate charts and notify you before expensive serums reach their expiration dates.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-night-card shadow-sm border border-black/10 dark:border-white/10">
                <div className="text-violet-700 dark:text-night-primary text-2xl font-bold">94%</div>
                <div className="text-sm font-semibold text-gray-600 dark:text-slate-300 mt-1">Consistency Score Improvement</div>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-night-card shadow-sm border border-black/10 dark:border-white/10">
                <div className="text-violet-700 dark:text-night-primary text-2xl font-bold">1-on-1</div>
                <div className="text-sm font-semibold text-gray-600 dark:text-slate-300 mt-1">Dermatologist Consultation</div>
              </div>
            </div>
          </div>
          <div>
            <img 
              src="https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&q=80" 
              alt="Skincare application detail" 
              className="w-full h-80 object-cover rounded-3xl shadow-soft"
            />
          </div>
        </div>
      </section>

      {/* 4. Features Section */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-black/5 dark:border-white/5 space-y-12">
        <div className="text-center max-w-xl mx-auto space-y-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">Core Platform Features</h2>
          <p className="text-base text-gray-600 dark:text-slate-300 font-medium">Everything you need to maintain skin health and tracking compliance</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Routine Tracker */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg sm:text-xl text-day-text dark:text-night-text font-poppins">Routine Compliance</h3>
            <p className="text-[15px] text-gray-600 dark:text-slate-300 leading-relaxed font-normal">
              Track morning and evening steps. Log cleansers, serums, and sunscreen applications to generate consistency analytics reports.
            </p>
          </div>

          {/* Card 2: Dermatologist Sessions */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg sm:text-xl text-day-text dark:text-night-text font-poppins">Clinical Portals</h3>
            <p className="text-[15px] text-gray-600 dark:text-slate-300 leading-relaxed font-normal">
              Book time slots, secure chat rooms, and receive digital prescriptions detailing medicines, general advice, and routine alterations.
            </p>
          </div>

          {/* Card 3: Photo Comparisons */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-pink-500/15 text-pink-700 dark:text-night-secondary flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-lg sm:text-xl text-day-text dark:text-night-text font-poppins">Progress Comparisons</h3>
            <p className="text-[15px] text-gray-600 dark:text-slate-300 leading-relaxed font-normal">
              Upload weekly photos to visualize your skin's healing path. Use interactive sliders to review redness, dryness, and pigmentation.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Contact Section */}
      <section id="contact" className="max-w-4xl mx-auto px-4 py-16 border-t border-black/5 dark:border-white/5 space-y-8">
        <div className="text-center space-y-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">Get in Touch</h2>
          <p className="text-base text-gray-600 dark:text-slate-300 font-medium">Have inquiries regarding dermatologist partnerships or platform features?</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-600 dark:text-slate-300">Email Support</div>
              <a href="mailto:support@glowtrack.com" className="text-[15px] font-bold text-violet-700 dark:text-night-primary hover:underline">support@glowtrack.com</a>
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-600 dark:text-slate-300">Call Center</div>
              <span className="text-[15px] font-bold text-day-text dark:text-night-text">+1 (555) 019-2834</span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between text-sm text-gray-600 dark:text-slate-300 font-medium gap-4">
        <span>© 2026 GlowTrack Wellness Portal. All rights reserved.</span>
        <div className="flex gap-6">
          <a href="#" className="hover:underline">Privacy Policy</a>
          <a href="#" className="hover:underline">Terms of Service</a>
        </div>
      </footer>

    </div>
  );
}
