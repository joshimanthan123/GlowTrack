import React, { useState, useEffect } from 'react';
import { analyticsService } from '../services/api';
import { useTheme } from '../components/ThemeProvider';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { BarChart3, AlertCircle, TrendingDown, RefreshCw } from 'lucide-react';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function Analytics() {
  const { resolvedTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const data = await analyticsService.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error('Error fetching analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) {
    return <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Compiling skincare charts...</div>;
  }

  if (!analytics || !analytics.skinProgress || analytics.skinProgress.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-20 px-8 text-center bg-white dark:bg-night-card rounded-3xl border border-black/5 dark:border-white/5 space-y-4 animate-fade-in-up">
        <BarChart3 className="w-12 h-12 text-violet-700 dark:text-night-primary mx-auto" />
        <h3 className="text-xl font-bold font-poppins text-day-text dark:text-night-text">No Skincare Data</h3>
        <p className="text-base text-gray-600 dark:text-slate-300">
          Not enough historical logs to render charts. Start logging your routines and skin journal metrics to unlock interactive analytics!
        </p>
      </div>
    );
  }

  // 1. Line Chart: Skin metrics progress
  const skinLogs = analytics.skinProgress;
  const lineLabels = skinLogs.map(log => log.date);
  
  const isDark = resolvedTheme === 'dark';
  const primaryColor = isDark ? '#C4B5FD' : '#A78BFA'; // Lavender/Purple
  const secondaryColor = isDark ? '#F472B6' : '#F9A8D4'; // Pink
  const accentColor = isDark ? '#60A5FA' : '#3B82F6'; // Sky Blue
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  const fontColor = isDark ? '#F8FAFC' : '#111827';

  const lineData = {
    labels: lineLabels,
    datasets: [
      {
        label: 'Acne Severity',
        data: skinLogs.map(log => log.acne),
        borderColor: secondaryColor,
        backgroundColor: secondaryColor + '20',
        borderWidth: 3,
        tension: 0.3,
        fill: true
      },
      {
        label: 'Redness Severity',
        data: skinLogs.map(log => log.redness),
        borderColor: primaryColor,
        backgroundColor: primaryColor + '20',
        borderWidth: 3,
        tension: 0.3,
        fill: true
      },
      {
        label: 'Oiliness',
        data: skinLogs.map(log => log.oiliness),
        borderColor: accentColor,
        backgroundColor: accentColor + '20',
        borderWidth: 2,
        tension: 0.3,
        fill: false
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    plugins: {
      legend: { 
        position: 'top',
        labels: { color: fontColor, font: { family: 'Inter', weight: 'bold' } }
      }
    },
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: fontColor } },
      y: { 
        min: 1, 
        max: 5, 
        grid: { color: gridColor }, 
        ticks: { stepSize: 1, color: fontColor } 
      }
    }
  };

  // 2. Bar Chart: Routine Completion
  const comp = analytics.routineCompletion;
  const barData = {
    labels: ['Morning Routine', 'Night Routine'],
    datasets: [
      {
        label: 'Checklists Logged',
        data: [comp.morningCompleted, comp.eveningCompleted],
        backgroundColor: [primaryColor, secondaryColor],
        borderRadius: 12,
        barThickness: 45
      }
    ]
  };

  const barOptions = {
    responsive: true,
    plugins: {
      legend: { display: false }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: fontColor, font: { weight: 'bold' } } },
      y: { grid: { color: gridColor }, ticks: { color: fontColor, stepSize: 1 } }
    }
  };

  // 3. Doughnut Chart: Categories Breakdown
  const catStats = analytics.productStats.categoriesBreakdown;
  const catLabels = Object.keys(catStats);
  const catDataPoints = Object.values(catStats);

  const doughnutData = {
    labels: catLabels,
    datasets: [
      {
        data: catDataPoints,
        backgroundColor: [
          '#60A5FA', // Cleanser
          '#6366F1', // Toner
          '#A78BFA', // Serum
          '#F9A8D4', // Moisturizer
          '#FBBF24', // Sunscreen
          '#34D399', // Treatment
          '#2DD4BF', // Mask
          '#94A3B8'  // Other
        ],
        borderWidth: 0
      }
    ]
  };

  const doughnutOptions = {
    responsive: true,
    plugins: {
      legend: { 
        position: 'bottom',
        labels: { color: fontColor, boxWidth: 12, font: { family: 'Inter', size: 13 } }
      }
    },
    cutout: '65%'
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="gt-page-title tracking-tight">Skincare Analytics</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Visualize skin improvements alongside routine consistency trends</p>
        </div>

        <button 
          onClick={loadAnalytics}
          className="p-3 rounded-2xl bg-white dark:bg-night-card border border-gray-300 dark:border-white/15 hover:scale-105 transition-all text-day-text dark:text-night-text shadow-soft"
          title="Refresh Analytics"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main Line graph (Trends) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div>
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Skin Severity Progress</h2>
            <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">Acne and redness ratings tracked over time (lower is better)</p>
          </div>
          <div className="relative w-full">
            <Line data={lineData} options={lineOptions} />
          </div>
        </div>

        {/* Product Shelf Breakdown (Doughnut) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col justify-between space-y-6">
          <div>
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Product Categories</h2>
            <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">Breakdown of product types configured on your shelf</p>
          </div>
          <div className="relative max-w-[200px] mx-auto w-full">
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </div>
          <div className="grid grid-cols-2 gap-3 text-center pt-4 border-t border-black/5 dark:border-white/5">
            <div className="p-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/10 dark:border-white/10">
              <div className="text-lg font-extrabold text-violet-700 dark:text-night-primary">{analytics.productStats.active}</div>
              <div className="text-xs text-gray-600 dark:text-slate-300 uppercase font-bold tracking-wider mt-0.5">Active Products</div>
            </div>
            <div className="p-3 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/10 dark:border-white/10">
              <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400">{analytics.productStats.expiringSoon}</div>
              <div className="text-xs text-gray-600 dark:text-slate-300 uppercase font-bold tracking-wider mt-0.5">Expiring Soon</div>
            </div>
          </div>
        </div>

        {/* Consistency rate (Bar) */}
        <div className="lg:col-span-3 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Skincare Completion Rate</h2>
              <p className="text-sm text-gray-600 dark:text-slate-300 mt-0.5">Routine checklists checked off for this month</p>
            </div>
            <div className="text-right">
              <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-400 font-poppins">{analytics.consistencyScore}%</div>
              <div className="text-xs uppercase font-bold tracking-wider text-gray-600 dark:text-slate-300">Consistency Index</div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-2 relative w-full">
              <Bar data={barData} options={barOptions} />
            </div>
            
            {/* Quick stats details summary card */}
            <div className="p-6 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 space-y-4">
              <h4 className="text-base font-bold uppercase tracking-wider text-day-text dark:text-night-text">Completion Report</h4>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between border-b border-black/10 dark:border-white/10 py-1.5 text-day-text dark:text-night-text">
                  <span>Days Tracked:</span>
                  <span className="font-bold">{comp.totalDaysTracked} Days</span>
                </div>
                <div className="flex justify-between border-b border-black/10 dark:border-white/10 py-1.5 text-amber-800 dark:text-amber-300">
                  <span>Morning Completed:</span>
                  <span className="font-bold">{comp.morningCompleted} ({comp.morningCompletionRate}%)</span>
                </div>
                <div className="flex justify-between border-b border-black/10 dark:border-white/10 py-1.5 text-indigo-700 dark:text-indigo-300">
                  <span>Night Completed:</span>
                  <span className="font-bold">{comp.eveningCompleted} ({comp.eveningCompletionRate}%)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
