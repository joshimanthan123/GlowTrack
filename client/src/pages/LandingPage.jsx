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
          <span className="font-poppins font-black text-lg tracking-tight bg-gradient-to-r from-day-primary to-day-secondary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary">
            GlowTrack
          </span>
        </div>

        {/* Links */}
        <div className="hidden md:flex items-center gap-8 text-xs font-bold uppercase tracking-wider text-day-text/70 dark:text-night-text/70">
          <a href="#about" className="hover:text-day-primary dark:hover:text-night-primary transition-colors">About</a>
          <a href="#features" className="hover:text-day-primary dark:hover:text-night-primary transition-colors">Features</a>
          <a href="#contact" className="hover:text-day-primary dark:hover:text-night-primary transition-colors">Contact</a>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-3">
          <Link 
            to="/login"
            className="px-4 py-2 rounded-xl border border-black/5 hover:bg-black/5 dark:border-white/5 dark:hover:bg-white/5 text-xs font-bold transition-all"
          >
            Sign In
          </Link>
          <Link 
            to="/register"
            className="px-4 py-2 rounded-xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
          >
            Register <ArrowRight className="w-3.5 h-3.5" />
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
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-day-primary/10 border border-day-primary/20 text-day-primary dark:bg-night-primary/25 dark:border-night-primary/30 dark:text-night-primary text-[10px] font-bold uppercase tracking-widest">
            <Sparkles className="w-3 h-3 fill-current" /> AI-Powered Skincare Intelligence
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-extrabold font-poppins tracking-tight leading-[1.1] text-day-text dark:text-night-text">
            Elevate Your Skincare <br />
            <span className="bg-gradient-to-r from-day-primary via-day-secondary to-day-primary bg-clip-text text-transparent dark:from-night-primary dark:to-night-secondary">
              Track, Match, Consult
            </span>
          </h1>

          <p className="text-sm sm:text-lg text-day-text/60 dark:text-night-text/60 font-medium leading-relaxed max-w-xl mx-auto">
            GlowTrack helps you log your routines, map ingredient metrics, compare visual timelines, and consult directly with clinical dermatologists.
          </p>

          <div className="flex flex-wrap justify-center gap-4 pt-4">
            <Link
              to="/register"
              className="px-8 py-4 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary dark:hover:bg-night-hover text-white font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-sm flex items-center gap-2 cursor-pointer"
            >
              Start Tracking For Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="px-8 py-4 rounded-2xl border border-black/10 hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5 font-bold transition-all text-sm"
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
            <h2 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">
              Scientific Progress Tracking
            </h2>
            <p className="text-sm text-day-text/60 dark:text-night-text/60 font-medium leading-relaxed">
               skincares shouldn't be guesswork. GlowTrack introduces clinical structure to your beauty routine, allowing you to trace changes over time. By logging metrics like oiliness, redness, and hydration daily, we dynamically generate charts and notify you before expensive serums reach their expiration dates.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-night-card shadow-sm border border-black/5">
                <div className="text-day-primary text-xl font-bold">94%</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-day-text/50">Consistency Score Improvement</div>
              </div>
              <div className="p-4 rounded-2xl bg-white dark:bg-night-card shadow-sm border border-black/5">
                <div className="text-day-primary text-xl font-bold">1-on-1</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-day-text/50">Dermatologist Consultation</div>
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
          <h2 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">Core Platform Features</h2>
          <p className="text-sm text-day-text/50 dark:text-night-text/50 font-medium">Everything you need to maintain skin health and tracking compliance</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Routine Tracker */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-10 h-10 rounded-2xl bg-day-primary/10 text-day-primary flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-day-text dark:text-night-text font-poppins">Routine Compliance</h3>
            <p className="text-xs text-day-text/60 dark:text-night-text/60 leading-relaxed font-medium">
              Track morning and evening steps. Log cleansers, serums, and sunscreen applications to generate consistency analytics reports.
            </p>
          </div>

          {/* Card 2: Dermatologist Sessions */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-day-text dark:text-night-text font-poppins">Clinical Portals</h3>
            <p className="text-xs text-day-text/60 dark:text-night-text/60 leading-relaxed font-medium">
              Book time slots, secure chat rooms, and receive digital prescriptions detailing medicines, general advice, and routine alterations.
            </p>
          </div>

          {/* Card 3: Photo Comparisons */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 shadow-soft hover:shadow-soft-lg hover:-translate-y-1 transition-all duration-350 space-y-4">
            <div className="w-10 h-10 rounded-2xl bg-day-secondary/10 text-day-secondary flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-day-text dark:text-night-text font-poppins">Progress Comparisons</h3>
            <p className="text-xs text-day-text/60 dark:text-night-text/60 leading-relaxed font-medium">
              Upload weekly photos to visualize your skin's healing path. Use interactive sliders to review redness, dryness, and pigmentation.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Contact Section */}
      <section id="contact" className="max-w-4xl mx-auto px-4 py-16 border-t border-black/5 dark:border-white/5 space-y-8">
        <div className="text-center space-y-3">
          <h2 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text">Get in Touch</h2>
          <p className="text-sm text-day-text/50 dark:text-night-text/50 font-medium">Have inquiries regarding dermatologist partnerships or platform features?</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-day-primary/10 text-day-primary flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Email Support</div>
              <a href="mailto:support@glowtrack.com" className="text-xs font-bold text-day-primary hover:underline">support@glowtrack.com</a>
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white dark:bg-night-card border border-black/5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Call Center</div>
              <span className="text-xs font-bold">+1 (555) 019-2834</span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-black/5 dark:border-white/5 flex flex-col sm:flex-row items-center justify-between text-xs text-day-text/40 dark:text-night-text/40 font-medium gap-4">
        <span>© 2026 GlowTrack Wellness Portal. All rights reserved.</span>
        <div className="flex gap-6">
          <a href="#" className="hover:underline">Privacy Policy</a>
          <a href="#" className="hover:underline">Terms of Service</a>
        </div>
      </footer>

    </div>
  );
}
