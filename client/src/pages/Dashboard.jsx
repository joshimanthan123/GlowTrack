import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../components/ThemeProvider';
import { 
  authService, 
  routineService, 
  productService, 
  skinService, 
  appointmentService, 
  prescriptionService, 
  notificationService
} from '../services/api';
import { 
  Sun, 
  Moon, 
  Flame, 
  CheckCircle2, 
  AlertCircle, 
  Plus, 
  BookOpen, 
  Image as ImageIcon,
  Droplet,
  Shield,
  Activity,
  ChevronRight,
  TrendingUp,
  Calendar,
  Stethoscope,
  Clock,
  User,
  Heart,
  Sparkles,
  Bell,
  Printer,
  Compass,
  ArrowUpRight,
  CalendarDays,
  Sparkle
} from 'lucide-react';

export default function Dashboard() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser();

  // FR-1 & NFR-2 Authentication Check
  useEffect(() => {
    if (!currentUser || !localStorage.getItem('glowtrack_token')) {
      navigate('/login');
    }
  }, [currentUser, navigate]);

  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState('Welcome Back');
  const [timeOfDay, setTimeOfDay] = useState('morning'); // morning, afternoon, evening
  
  // Platform stats (FR-3)
  const [streakCount, setStreakCount] = useState(12);
  const [skinHealthScore, setSkinHealthScore] = useState(78);
  const [hydrationScore, setHydrationScore] = useState(85);
  
  // Data lists
  const [products, setProducts] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [photoLogs, setPhotoLogs] = useState([]);

  // Checklists (FR-4)
  const [checkedMorning, setCheckedMorning] = useState({});
  const [checkedEvening, setCheckedEvening] = useState({});
  const [consistencyPercent, setConsistencyPercent] = useState(65);

  // SVG Skin Analytics Trends (FR-10)
  const [complianceTrend, setComplianceTrend] = useState([70, 85, 90, 60, 80, 95, 75]);
  const [hydrationTrend, setHydrationTrend] = useState([65, 70, 72, 68, 75, 82, 85]);

  const loadDashboardData = async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const nowStr = new Date().toISOString().split('T')[0];

      const [shelfList, appts, prescs, notesList, logsList] = await Promise.all([
        productService.getProducts().catch(() => []),
        appointmentService.getAppointments().catch(() => []),
        prescriptionService.getPrescriptions().catch(() => []),
        notificationService.getNotifications().catch(() => []),
        skinService.getLogs().catch(() => [])
      ]);

      setProducts(shelfList);
      setAppointments(appts);
      setPrescriptions(prescs);
      setNotifications(notesList.slice(0, 5)); // Get latest 5 notifications
      
      const imagesOnly = logsList.filter(l => l.imageUrl);
      setPhotoLogs(imagesOnly);

      // Seed checkboxes based on current active shelf products
      const mornItems = shelfList.filter(p => p.status === 'Active' && p.category !== 'Treatment');
      const eveItems = shelfList.filter(p => p.status === 'Active' && p.category !== 'Sunscreen');

      // Hydrate checked status from localStorage
      const savedMorn = JSON.parse(localStorage.getItem(`morn_${nowStr}`) || '{}');
      const savedEve = JSON.parse(localStorage.getItem(`eve_${nowStr}`) || '{}');

      const initialMorn = {};
      mornItems.forEach(p => {
        initialMorn[p._id] = savedMorn[p._id] || false;
      });

      const initialEve = {};
      eveItems.forEach(p => {
        initialEve[p._id] = savedEve[p._id] || false;
      });

      setCheckedMorning(initialMorn);
      setCheckedEvening(initialEve);

      // Calculate initial consistency percentages
      const total = Object.keys(initialMorn).length + Object.keys(initialEve).length;
      const completed = Object.values(initialMorn).filter(Boolean).length + Object.values(initialEve).filter(Boolean).length;
      const compliance = total > 0 ? Math.round((completed / total) * 100) : 75;
      setConsistencyPercent(compliance);

      // Update weekly compliance trend last index
      setComplianceTrend([70, 85, 90, 60, 80, 95, compliance]);

      // Calculate dynamically: Health Score based on routine checkboxes and logged entries (FR-3)
      const logsRatio = Math.min(logsList.length / 5, 1); // Max score scaling from logs
      const computedScore = Math.round(40 + (compliance * 0.3) + (logsRatio * 30));
      setSkinHealthScore(computedScore);

      // Hydration mapping
      const latestHydration = logsList[0]?.moistureLevel || 80;
      setHydrationScore(latestHydration);
      setHydrationTrend([65, 70, 72, 68, 75, 82, latestHydration]);

    } catch (e) {
      console.error('Error fetching dashboard statistics:', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleCheck = (id, type) => {
    const nowStr = new Date().toISOString().split('T')[0];
    if (type === 'morning') {
      const nextChecked = { ...checkedMorning, [id]: !checkedMorning[id] };
      setCheckedMorning(nextChecked);
      localStorage.setItem(`morn_${nowStr}`, JSON.stringify(nextChecked));
      
      const total = Object.keys(nextChecked).length + Object.keys(checkedEvening).length;
      const completed = Object.values(nextChecked).filter(Boolean).length + Object.values(checkedEvening).filter(Boolean).length;
      const compliance = total > 0 ? Math.round((completed / total) * 100) : 75;
      setConsistencyPercent(compliance);
      setComplianceTrend(prev => [...prev.slice(0, 6), compliance]);
      
      routineService.logRoutine({ date: nowStr, morning: { completed: true } }).catch(() => {});
    } else {
      const nextChecked = { ...checkedEvening, [id]: !checkedEvening[id] };
      setCheckedEvening(nextChecked);
      localStorage.setItem(`eve_${nowStr}`, JSON.stringify(nextChecked));
      
      const total = Object.keys(checkedMorning).length + Object.keys(nextChecked).length;
      const completed = Object.values(checkedMorning).filter(Boolean).length + Object.values(nextChecked).filter(Boolean).length;
      const compliance = total > 0 ? Math.round((completed / total) * 100) : 75;
      setConsistencyPercent(compliance);
      setComplianceTrend(prev => [...prev.slice(0, 6), compliance]);
      
      routineService.logRoutine({ date: nowStr, evening: { completed: true } }).catch(() => {});
    }
  };

  const handleCancelAppointment = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this consultation slot?')) return;
    try {
      await appointmentService.updateAppointment(id, { status: 'cancelled' });
      setAppointments(appointments.map(a => a._id === id ? { ...a, status: 'cancelled' } : a));
    } catch (err) {
      console.error('Error cancelling appointment slot:', err);
    }
  };

  useEffect(() => {
    // FR-2: Differentiating greeting zones based on hour boundaries
    const updateTimeWidgets = () => {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) {
        setGreeting('Good Morning');
        setTimeOfDay('morning');
      } else if (hour >= 12 && hour < 17) {
        setGreeting('Good Afternoon');
        setTimeOfDay('afternoon');
      } else {
        setGreeting('Good Evening');
        setTimeOfDay('evening');
      }
    };

    updateTimeWidgets();
    loadDashboardData();
  }, []);

  const handlePrintPrescription = (presc) => {
    const printWindow = window.open('', '_blank');
    const morningList = presc.morningRoutine.map(i => `<li>✓ ${i}</li>`).join('');
    const eveningList = presc.eveningRoutine.map(i => `<li>✓ ${i}</li>`).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>GlowTrack Skincare Prescription - ${presc._id}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
            .header { text-align: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 20px; margin-bottom: 30px; }
            .logo { font-size: 24px; font-weight: bold; color: #EC4899; }
            .doc-info { margin-top: 5px; font-size: 14px; color: #666; }
            .section { margin-bottom: 25px; }
            .section-title { font-size: 12px; font-weight: bold; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid #EDF2F7; padding-bottom: 5px; margin-bottom: 10px; }
            .routine-box { background: #F7FAFC; border: 1px solid #E2E8F0; padding: 15px; border-radius: 8px; }
            .footer { text-align: center; margin-top: 50px; font-size: 11px; color: #A0AEC0; border-top: 1px solid #E2E8F0; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo">✦ GLOWTRACK CLINICAL PORTAL</div>
            <div class="doc-info">Certified Dermatologist Diagnosis & Skincare Treatment Record</div>
          </div>
          <div class="section">
            <div class="section-title">PATIENT NAME</div>
            <p><strong>${currentUser?.name || 'N/A'}</strong></p>
          </div>
          <div class="section">
            <div class="section-title">DIAGNOSIS</div>
            <p><strong>${presc.diagnosis}</strong></p>
          </div>
          <div class="section">
            <div class="section-title">PRESCRIBED MEDICINES</div>
            <p>${presc.medicines || 'None prescribed.'}</p>
          </div>
          <div class="section">
            <div class="section-title">TREATMENT PLAN & CLINICAL PRODUCTS</div>
            <p>${presc.treatment || 'No clinical products recommended.'}</p>
          </div>
          <div class="section">
            <div class="section-title">GENERAL ADVICE</div>
            <p>${presc.generalAdvice || 'Follow the recommended routine and track daily skin health.'}</p>
          </div>
          <div class="section">
            <div class="section-title">RECOMMENDED SKINCARE ROUTINE</div>
            <div class="routine-grid" style="display: flex; gap: 20px;">
              <div class="routine-box" style="flex: 1;">
                <h4>🌞 Morning Routine</h4>
                <ul style="list-style: none; padding-left: 0;">${morningList || '<li>No changes.</li>'}</ul>
              </div>
              <div class="routine-box" style="flex: 1;">
                <h4>🌙 Evening Routine</h4>
                <ul style="list-style: none; padding-left: 0;">${eveningList || '<li>No changes.</li>'}</ul>
              </div>
            </div>
          </div>
          <div class="section">
            <div class="section-title">DOCTOR NOTES</div>
            <p><em>"${presc.notes || 'Apply consistently. Track skin redness daily.'}"</em></p>
          </div>
          <div class="footer">
            This is a computer generated clinical skincare record verified by GlowTrack Portal.
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // FR-5: Next Scheduled Appointment filter
  const nextAppt = appointments.find(a => a.status === 'accepted' || a.status === 'pending');

  // FR-8: Product replenishment reminders (low quantities, PAO warnings, or expiring soon)
  const productReminders = products.filter(p => {
    if (p.status !== 'Active') return false;
    
    // 1. Expiry date check (within 30 days)
    if (p.expiryDate) {
      const daysLeft = (new Date(p.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24);
      if (daysLeft > 0 && daysLeft <= 30) return true;
    }

    // 2. PAO warning (opened for more than PAO limit minus 1 month)
    if (p.openedDate && p.pao) {
      const monthsOpened = (new Date().getTime() - new Date(p.openedDate).getTime()) / (1000 * 3600 * 24 * 30.4);
      if (p.pao - monthsOpened <= 1 && p.pao - monthsOpened > 0) return true;
    }

    return false;
  });

  // Check if Sunscreen is active on shelf to trigger daily UV reminders
  const hasActiveSunscreen = products.some(p => p.status === 'Active' && p.category === 'Sunscreen');

  // FR-10: SVG Compliance Chart Rendering
  const renderComplianceChart = () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const maxVal = 100;
    const chartHeight = 80;
    return (
      <svg className="w-full h-28" viewBox="0 0 350 110">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        {complianceTrend.map((val, idx) => {
          const x = 20 + idx * 45;
          const barHeight = (val / maxVal) * chartHeight;
          const y = chartHeight - barHeight + 10;
          return (
            <g key={idx} className="group cursor-pointer">
              <rect
                x={x}
                y={y}
                width="22"
                height={barHeight}
                rx="6"
                fill="url(#barGrad)"
                className="transition-all duration-300 hover:opacity-80"
              />
              <text x={x + 11} y={chartHeight + 25} textAnchor="middle" className="text-[9px] fill-day-text/50 dark:fill-night-text/50 font-bold">
                {days[idx]}
              </text>
              <text x={x + 11} y={y - 5} textAnchor="middle" className="text-[8px] font-black fill-day-primary dark:fill-night-primary opacity-0 group-hover:opacity-100 transition-opacity">
                {val}%
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  // FR-10: SVG Hydration Progression Line Chart
  const renderProgressLineChart = () => {
    const points = hydrationTrend.map((val, idx) => {
      const x = 30 + idx * 45;
      const y = 80 - (val / 100) * 60;
      return { x, y };
    });

    const pathData = points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, '');

    return (
      <svg className="w-full h-28" viewBox="0 0 350 110">
        <defs>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        {/* Path line */}
        <path
          d={pathData}
          fill="none"
          stroke="url(#lineGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Interactive dots */}
        {points.map((p, idx) => (
          <g key={idx} className="group cursor-pointer">
            <circle
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill="#FFFFFF"
              stroke="#3B82F6"
              strokeWidth="2.5"
              className="transition-all duration-200 group-hover:scale-125"
            />
            <text x={p.x} y={p.y - 8} textAnchor="middle" className="text-[8px] font-bold fill-day-text dark:fill-night-text opacity-0 group-hover:opacity-100 transition-opacity">
              {hydrationTrend[idx]}%
            </text>
          </g>
        ))}
        {/* X axis labels */}
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => (
          <text key={idx} x={30 + idx * 45} y="98" textAnchor="middle" className="text-[9px] fill-day-text/50 dark:fill-night-text/50 font-bold">
            {day}
          </text>
        ))}
      </svg>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 pb-24 md:pb-8 animate-fade-in-up">
      
      {/* 1. Welcome Card Banner (FR-2) */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-day-primary to-day-secondary dark:from-night-primary dark:to-night-secondary flex items-center justify-center font-black text-lg text-white font-poppins uppercase shadow-md shrink-0">
            {currentUser?.name?.charAt(0) || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-day-primary dark:text-night-primary">
              {timeOfDay === 'morning' ? <Sun className="w-4 h-4 text-amber-500 animate-spin-slow" /> : <Moon className="w-4 h-4 text-indigo-400" />}
              <span className="text-[10px] font-bold uppercase tracking-widest">{greeting}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-poppins tracking-tight mt-0.5 text-day-text dark:text-night-text">
              Hey, {currentUser?.name || 'Skincare Enthusiast'}
            </h1>
            <p className="text-xs text-day-text/50 dark:text-night-text/50">Your routine compliance is looking fantastic today!</p>
          </div>
        </div>

        {/* Badges Streak */}
        <div className="flex flex-wrap gap-4">
          <div className="px-4 py-2 rounded-2xl bg-orange-500/10 border border-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center gap-2 text-xs font-bold shadow-sm">
            <Flame className="w-4.5 h-4.5 fill-current" />
            <span>Streak: {streakCount} Days 🔥</span>
          </div>

          <div className="px-4 py-2 rounded-2xl bg-day-primary/10 border border-day-primary/10 text-day-primary dark:text-night-primary flex items-center gap-2 text-xs font-bold shadow-sm">
            <Sparkles className="w-4.5 h-4.5" />
            <span>Skin Health: {skinHealthScore}%</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-day-text/50 font-medium">Assembling skincare metrics...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* LEFT 2 COLUMNS: Profile, Quick Actions, Routines, and Prescriptions */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Row: Profile Card (FR-12) & Quick Action Shortcuts (FR-11) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* FR-12: Profile Overview Card */}
              <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-4">
                <h3 className="text-sm font-bold font-poppins text-day-text/50 dark:text-night-text/50 uppercase tracking-wider pb-2 border-b border-black/5 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-day-primary" /> Profile Overview
                </h3>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-black text-xl text-white shadow-lg">
                    {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-day-text dark:text-night-text">{currentUser?.name || 'Skincare User'}</h4>
                    <span className="inline-block px-2.5 py-0.5 mt-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] uppercase font-bold">
                      Account Status: Active Verified ✓
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 text-center text-[10px] font-bold">
                  <div className="p-2.5 rounded-xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                    <span className="block text-day-text/40 dark:text-night-text/40 mb-0.5">Skin Type</span>
                    <span className="text-day-text dark:text-night-text">{currentUser?.skinType || 'Sensitive'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                    <span className="block text-day-text/40 dark:text-night-text/40 mb-0.5">User Age</span>
                    <span className="text-day-text dark:text-night-text">{currentUser?.age || '22'} Yrs</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                    <span className="block text-day-text/40 dark:text-night-text/40 mb-0.5">Gender</span>
                    <span className="text-day-text dark:text-night-text">{currentUser?.gender || 'Male'}</span>
                  </div>
                </div>
              </div>

              {/* FR-11: Quick Action Grid Shortcuts */}
              <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-4">
                <h3 className="text-sm font-bold font-poppins text-day-text/50 dark:text-night-text/50 uppercase tracking-wider pb-2 border-b border-black/5 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-day-primary" /> Quick Actions
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/consultation"
                    className="p-3 rounded-2xl bg-day-primary/5 hover:bg-day-primary/10 border border-day-primary/10 text-day-primary flex items-center gap-2 font-bold text-xs shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <Stethoscope className="w-4.5 h-4.5" />
                    <span>Book Slot</span>
                  </Link>

                  <Link
                    to="/journal"
                    className="p-3 rounded-2xl bg-indigo-500/5 hover:bg-indigo-500/10 border border-indigo-500/10 text-indigo-500 flex items-center gap-2 font-bold text-xs shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <BookOpen className="w-4.5 h-4.5" />
                    <span>Write Log</span>
                  </Link>

                  <Link
                    to="/photos"
                    className="p-3 rounded-2xl bg-emerald-500/5 hover:bg-emerald-500/10 border border-emerald-500/10 text-emerald-500 flex items-center gap-2 font-bold text-xs shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <ImageIcon className="w-4.5 h-4.5" />
                    <span>Upload Photo</span>
                  </Link>

                  <Link
                    to="/products"
                    className="p-3 rounded-2xl bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/10 text-amber-500 flex items-center gap-2 font-bold text-xs shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <Droplet className="w-4.5 h-4.5" />
                    <span>My Shelf</span>
                  </Link>
                </div>
              </div>

            </div>

            {/* FR-4: Today's Skincare Routine Checklist */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Today's Skincare Routine</h2>
                  <p className="text-xs text-day-text/50 dark:text-night-text/50 mt-0.5">Check off completed steps to log compliance</p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-day-primary/10 text-day-primary text-xs font-extrabold shadow-sm">
                  {consistencyPercent}% Compliance Today
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                
                {/* Morning Routine Checklist */}
                <div className="space-y-3.5 p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                  <h3 className="text-xs uppercase font-extrabold tracking-wider text-amber-500 flex items-center gap-1.5 pb-2 border-b border-black/5">
                    <Sun className="w-4 h-4 animate-spin-slow" /> Morning Routine
                  </h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {Object.keys(checkedMorning).length > 0 ? (
                      products.filter(p => p.status === 'Active' && p.category !== 'Treatment').map(p => (
                        <div 
                          key={p._id}
                          onClick={() => toggleCheck(p._id, 'morning')}
                          className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-night-card border border-black/5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer select-none text-xs transition-colors"
                        >
                          <div className="flex flex-col">
                            <span className="font-bold text-day-text dark:text-night-text truncate max-w-[150px]">{p.name}</span>
                            <span className="text-[10px] text-day-text/50">{p.brand}</span>
                          </div>
                          <CheckCircle2 className={`w-5 h-5 ${checkedMorning[p._id] ? 'text-day-primary fill-current' : 'opacity-20'}`} />
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-xs text-day-text/40 space-y-2">
                        <p>No active morning routine products.</p>
                        <Link to="/products" className="inline-block px-3 py-1.5 bg-day-primary/10 text-day-primary text-[10px] font-bold rounded-lg">+ Add Products</Link>
                      </div>
                    )}
                  </div>
                </div>

                {/* Night Routine Checklist */}
                <div className="space-y-3.5 p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                  <h3 className="text-xs uppercase font-extrabold tracking-wider text-indigo-500 flex items-center gap-1.5 pb-2 border-b border-black/5">
                    <Moon className="w-4 h-4 text-night-accent" /> Night Routine
                  </h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {Object.keys(checkedEvening).length > 0 ? (
                      products.filter(p => p.status === 'Active' && p.category !== 'Sunscreen').map(p => (
                        <div 
                          key={p._id}
                          onClick={() => toggleCheck(p._id, 'evening')}
                          className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-night-card border border-black/5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer select-none text-xs transition-colors"
                        >
                          <div className="flex flex-col">
                            <span className="font-bold text-day-text dark:text-night-text truncate max-w-[150px]">{p.name}</span>
                            <span className="text-[10px] text-day-text/50">{p.brand}</span>
                          </div>
                          <CheckCircle2 className={`w-5 h-5 ${checkedEvening[p._id] ? 'text-day-primary fill-current' : 'opacity-20'}`} />
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-xs text-day-text/40 space-y-2">
                        <p>No active night routine products.</p>
                        <Link to="/products" className="inline-block px-3 py-1.5 bg-day-primary/10 text-day-primary text-[10px] font-bold rounded-lg">+ Add Products</Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* FR-6: Recent Prescription */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-black/5">
                <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-day-primary" /> Active Skincare Prescription
                </h2>
                {prescriptions.length > 0 && (
                  <button
                    onClick={() => handlePrintPrescription(prescriptions[0])}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-day-primary dark:text-night-primary hover:underline border border-day-primary/20 px-2 py-1 rounded bg-white dark:bg-night-card shadow-sm"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print PDF
                  </button>
                )}
              </div>
              
              {prescriptions.length > 0 ? (
                <div className="p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">Clinical Diagnosis</strong>
                      <p className="text-day-text dark:text-night-text font-bold">{prescriptions[0].diagnosis}</p>
                    </div>
                    <div>
                      <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">Medicines Prescribed</strong>
                      <p className="text-day-text dark:text-night-text font-bold">{prescriptions[0].medicines || 'None'}</p>
                    </div>
                    <div>
                      <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">General Advice</strong>
                      <p className="text-day-text dark:text-night-text font-bold">{prescriptions[0].generalAdvice || 'Follow routine daily.'}</p>
                    </div>
                  </div>

                  {/* Recommendations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="p-3 rounded-xl bg-white dark:bg-night-card border border-black/5">
                      <h5 className="font-bold text-[10px] uppercase text-amber-500">🌞 Morning Recommendations</h5>
                      <ul className="mt-1.5 space-y-1 list-disc list-inside text-[11px] font-semibold text-day-text/75">
                        {prescriptions[0].morningRoutine.map((r, idx) => <li key={idx}>{r}</li>)}
                        {prescriptions[0].morningRoutine.length === 0 && <li className="list-none text-day-text/40">No changes.</li>}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-night-card border border-black/5">
                      <h5 className="font-bold text-[10px] uppercase text-indigo-500">🌙 Evening Recommendations</h5>
                      <ul className="mt-1.5 space-y-1 list-disc list-inside text-[11px] font-semibold text-day-text/75">
                        {prescriptions[0].eveningRoutine.map((r, idx) => <li key={idx}>{r}</li>)}
                        {prescriptions[0].eveningRoutine.length === 0 && <li className="list-none text-day-text/40">No changes.</li>}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-day-text/40 py-8 text-center bg-day-bg/40 dark:bg-night-bg/30 rounded-2xl border border-black/5">
                  No prescriptions logged. Complete doctor consultations to receive clinical treatment records.
                </p>
              )}
            </div>

          </div>

          {/* RIGHT 1 COLUMN: Health Indicator, Photos, Appointments, Product Reminders */}
          <div className="space-y-8">
            
            {/* FR-3: Skin Health Score Circle Radial */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col items-center justify-center space-y-4">
              <h2 className="text-base font-bold font-poppins text-day-text dark:text-night-text">Skin Health Score</h2>
              
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" className="stroke-black/5" strokeWidth="6" fill="none" />
                  <circle 
                    cx="50" 
                    cy="50" 
                    r="42" 
                    className="stroke-day-primary" 
                    strokeWidth="7" 
                    fill="none" 
                    strokeDasharray="263.8"
                    strokeDashoffset={263.8 - (263.8 * skinHealthScore) / 100}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-black font-poppins text-day-text dark:text-night-text">{skinHealthScore}</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-500 mt-0.5">Healthy Score</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-bold">
                <TrendingUp className="w-4 h-4" />
                <span>+3.5% vs last week</span>
              </div>
            </div>

            {/* FR-10: Skin Analytics Charts (Interactive SVG) */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-base font-bold font-poppins text-day-text dark:text-night-text">Skin Health Analytics</h2>
              
              {/* Chart 1: Compliance */}
              <div className="space-y-2">
                <h4 className="text-[10px] uppercase font-bold text-day-text/50">Weekly Compliance Trend</h4>
                <div className="p-2 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                  {renderComplianceChart()}
                </div>
              </div>

              {/* Chart 2: Hydration */}
              <div className="space-y-2">
                <h4 className="text-[10px] uppercase font-bold text-day-text/50">Weekly Hydration Score</h4>
                <div className="p-2 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5">
                  {renderProgressLineChart()}
                </div>
              </div>
            </div>

            {/* FR-7: Progress Photo Preview side-by-side */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-base font-bold font-poppins text-day-text dark:text-night-text">Skin Progress Photos</h2>
              
              {photoLogs.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-day-text/50 block">Previous log</span>
                      <img 
                        src={photoLogs[photoLogs.length - 1]?.imageUrl} 
                        alt="Previous log" 
                        className="w-full h-24 object-cover rounded-xl border border-black/5"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-day-text/50 block">Latest log</span>
                      <img 
                        src={photoLogs[0]?.imageUrl} 
                        alt="Latest log" 
                        className="w-full h-24 object-cover rounded-xl border border-black/5"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Link 
                      to="/photos" 
                      className="flex-1 text-center py-2.5 rounded-xl bg-day-primary hover:bg-day-hover text-white text-xs font-bold shadow-sm"
                    >
                      Compare view
                    </Link>
                    <Link 
                      to="/journal" 
                      className="px-3.5 py-2.5 rounded-xl border border-black/5 hover:bg-black/5 text-xs font-bold"
                    >
                      Upload New
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-black/10 rounded-2xl space-y-3">
                  <ImageIcon className="w-8 h-8 text-day-text/30 mx-auto" />
                  <p className="text-xs text-day-text/50">No weekly photos uploaded yet.</p>
                  <Link to="/journal" className="inline-block px-4 py-2 rounded-xl bg-day-primary/10 text-day-primary text-xs font-bold">
                    Upload Photo
                  </Link>
                </div>
              )}
            </div>

            {/* FR-5: Upcoming Appointment Summary */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-base font-bold font-poppins text-day-text dark:text-night-text">Upcoming Appointment</h2>
              
              {nextAppt ? (
                <div className="p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 space-y-3 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-day-text dark:text-night-text">{nextAppt.doctorId?.name || 'Doctor'}</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                      nextAppt.status === 'accepted' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                    }`}>
                      {nextAppt.status}
                    </span>
                  </div>
                  <div className="text-[11px] opacity-70 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-day-primary" />
                    <span>Date: {nextAppt.date} at {nextAppt.time}</span>
                  </div>
                  
                  <div className="flex gap-2 pt-1.5">
                    <Link 
                      to="/consultation" 
                      className="flex-1 text-center py-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 text-[10px] font-bold"
                    >
                      Reschedule
                    </Link>
                    <button 
                      onClick={() => handleCancelAppointment(nextAppt._id)}
                      className="px-3 py-1.5 rounded-lg border border-rose-500/20 text-rose-500 text-[10px] font-bold hover:bg-rose-500/5"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-black/10 rounded-2xl space-y-3">
                  <CalendarDays className="w-8 h-8 text-day-text/30 mx-auto" />
                  <p className="text-xs text-day-text/50">No upcoming consultations.</p>
                  <Link to="/consultation" className="inline-block px-4 py-2 rounded-xl bg-day-primary/10 text-day-primary text-xs font-bold">
                    Book Slot
                  </Link>
                </div>
              )}
            </div>

            {/* FR-8: Product Reminder Warnings */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-base font-bold font-poppins text-day-text dark:text-night-text">Skincare Reminders</h2>
              
              {/* UV/Sunscreen Reminder alert */}
              {hasActiveSunscreen && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 flex items-start gap-2.5 text-xs font-semibold animate-pulse">
                  <Sun className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Daily Sunscreen Prompt</span>
                    <p className="text-[10px] opacity-80 mt-0.5">Remember to apply SPF 50 sunscreen today to maintain skin barrier health!</p>
                  </div>
                </div>
              )}

              {/* Expiry/PAO warnings */}
              <div className="space-y-2">
                {productReminders.length > 0 ? (
                  productReminders.map(prod => {
                    const daysLeft = prod.expiryDate 
                      ? Math.round((new Date(prod.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24))
                      : 999;
                    
                    const isExpiry = daysLeft <= 30;

                    return (
                      <div 
                        key={prod._id}
                        className="p-3 rounded-2xl bg-rose-500/5 dark:bg-rose-500/10 border border-rose-500/10 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-day-text dark:text-night-text">{prod.name}</div>
                          <div className="text-[10px] opacity-70">Category: {prod.category}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 text-[10px] font-bold">
                          {isExpiry ? `${daysLeft} Days Expiry ⚠️` : 'PAO Warning ⚠️'}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-day-text/50 py-4 text-center">✓ All products fresh. No alerts!</p>
                )}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* FR-9: System Notifications Feed Panel */}
      {!loading && notifications.length > 0 && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
          <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text flex items-center gap-2">
            <Bell className="w-5 h-5 text-day-primary" />
            <span>Clinic Notifications & Alerts Feed</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {notifications.map(n => (
              <div 
                key={n._id}
                className="p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 flex items-start gap-3 text-xs"
              >
                <div className="w-2.5 h-2.5 bg-day-primary rounded-full mt-1 shrink-0 animate-pulse" />
                <div>
                  <h4 className="font-bold text-day-text dark:text-night-text">{n.title}</h4>
                  <p className="text-day-text/75 dark:text-night-text/75 mt-0.5 leading-snug">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
