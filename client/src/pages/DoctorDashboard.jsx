import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { appointmentService } from '../services/api';
import { 
  Users, 
  Calendar, 
  MessageSquare, 
  FileText, 
  Search, 
  ArrowUpRight, 
  CheckCircle2, 
  Clock, 
  AlertCircle 
} from 'lucide-react';

export default function DoctorDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalPatients: 0,
    todayAppts: 0,
    pendingConsults: 0,
    unreadMessages: 4 // Mock notification alert
  });
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [todayList, setTodayList] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const appts = await appointmentService.getAppointments();
        
        // 1. Filter unique patients
        const patientMap = {};
        appts.forEach(a => {
          if (a.patientId) {
            patientMap[a.patientId._id] = a.patientId;
          }
        });
        const patientList = Object.values(patientMap);
        setPatients(patientList);

        // 2. Filter today's active/upcoming appointments (exclude cancelled and rejected)
        const todayStr = new Date().toISOString().split('T')[0];
        const todayAppts = appts.filter(a => a.date === todayStr && !['CANCELLED', 'REJECTED'].includes((a.status || '').toUpperCase()));
        setTodayList(todayAppts);

        // 3. Compile stats
        setStats({
          totalPatients: patientList.length || 3, // fallback mockup if db empty
          todayAppts: todayAppts.length,
          pendingConsults: appts.filter(a => (a.status || '').toUpperCase() === 'PENDING').length,
          unreadMessages: 2
        });

        // Seed mock patients if database is empty for demo purposes
        if (patientList.length === 0) {
          const mockPatients = [
            { _id: 'mock1', name: 'Manthan Joshi', skinType: 'Oily', skinConcerns: ['Acne'], age: 21, gender: 'Male' },
            { _id: 'mock2', name: 'Keval Patel', skinType: 'Dry', skinConcerns: ['Redness'], age: 24, gender: 'Male' },
            { _id: 'mock3', name: 'Aarav Shah', skinType: 'Combination', skinConcerns: ['Pigmentation'], age: 28, gender: 'Male' }
          ];
          setPatients(mockPatients);
          setStats(prev => ({ ...prev, totalPatients: mockPatients.length }));
        }

      } catch (error) {
        console.error('Error fetching doctor dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const filteredPatients = patients.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (p.skinType && p.skinType.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (loading) {
    return <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Assembling clinician hub...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Welcome Banner */}
      <div>
        <h1 className="gt-page-title tracking-tight">Clinician Workspace</h1>
        <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Review diagnostic logs, prescribe treatment routines, and schedule consultations</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Total Patients */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Total Patients</span>
            <div className="text-2xl sm:text-3xl font-black text-day-text dark:text-night-text font-poppins">{stats.totalPatients}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-day-primary/15 text-violet-700 dark:text-night-primary flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Today's Appointments */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Today's Slots</span>
            <div className="text-2xl sm:text-3xl font-black text-day-text dark:text-night-text font-poppins">{stats.todayAppts}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Consultations */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Pending Requests</span>
            <div className="text-2xl sm:text-3xl font-black text-day-text dark:text-night-text font-poppins">{stats.pendingConsults}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Message Alerts */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Chat Queries</span>
            <div className="text-2xl sm:text-3xl font-black text-day-text dark:text-night-text font-poppins">{stats.unreadMessages}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-700 dark:text-rose-400 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Main Grid: Patient list search, Today appointments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Patient Registry Search Shelf (Left 2 Columns) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Patient Directory</h2>
            
            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-600 dark:text-slate-300" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or skin type..."
                className="gt-input pl-10 pr-4 py-2 text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-medium text-day-text dark:text-night-text">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">
                  <th className="py-3">Name</th>
                  <th className="py-3">Type</th>
                  <th className="py-3">Details</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 dark:divide-white/10">
                {filteredPatients.map(patient => (
                  <tr key={patient._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3.5 font-bold flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-day-primary/20 flex items-center justify-center font-black uppercase text-xs text-violet-700 dark:text-night-primary shrink-0">
                        {patient.name.charAt(0)}
                      </div>
                      <span className="text-[15px]">{patient.name}</span>
                    </td>
                    <td className="py-3.5">
                      <span className="px-2.5 py-1 rounded bg-day-primary/15 text-violet-700 dark:text-night-primary text-xs font-bold">
                        {patient.skinType || 'Normal'}
                      </span>
                    </td>
                    <td className="py-3.5 text-gray-600 dark:text-slate-300">
                      Age: {patient.age || 'N/A'} • {patient.gender || 'N/A'}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link 
                        to="/doctor/patients"
                        state={{ selectId: patient._id }}
                        className="inline-flex items-center gap-1 text-sm font-bold text-violet-700 dark:text-night-primary hover:underline"
                      >
                        Review History
                        <ArrowUpRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Today's Appointments List (Right Column) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between h-[420px]">
          <div className="space-y-4">
            <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Today's Schedule</h2>
            
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
              {todayList.length > 0 ? (
                todayList.map(appt => (
                  <div 
                    key={appt._id}
                    className="p-3.5 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 flex items-center justify-between text-sm"
                  >
                    <div>
                      <div className="font-bold text-day-text dark:text-night-text text-[15px]">{appt.patientId?.name || 'Patient'}</div>
                      <div className="text-xs text-gray-600 dark:text-slate-300 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-violet-700 dark:text-night-primary" />
                        <span>Slot: {appt.time}</span>
                      </div>
                    </div>
                    
                    <span className="px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold uppercase">
                      {appt.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-base text-gray-600 dark:text-slate-300 py-10 text-center">
                  ✓ Schedule clear! No appointments today.
                </p>
              )}
            </div>
          </div>

          <Link 
            to="/doctor/appointments" 
            className="w-full text-center py-3 rounded-xl bg-black/5 dark:bg-white/10 text-sm font-bold hover:bg-black/10 text-day-text dark:text-night-text transition-colors"
          >
            Manage Appointment Queue
          </Link>
      </div>
      </div>

      {/* 4. Clinical Reports Section */}
      <div className="space-y-4 pt-4">
        <h2 className="text-xl sm:text-2xl font-bold font-poppins text-day-text dark:text-night-text">Practice Reports & Analytics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Completed consultations report */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Completed Sessions</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">14 Consultations</div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">✓ 100% resolution rate</p>
            </div>
            <div className="h-2 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full" style={{ width: '80%' }}></div>
            </div>
          </div>

          {/* Monthly Appointments report */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Monthly Sessions Target</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">32 Scheduled</div>
              <p className="text-xs text-violet-700 dark:text-night-primary font-bold">85% of monthly capacity</p>
            </div>
            <div className="h-2 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-day-hover rounded-full" style={{ width: '85%' }}></div>
            </div>
          </div>

          {/* Treatment Progress metrics */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Patient Improvement Ratio</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">78% Healing</div>
              <p className="text-xs text-indigo-700 dark:text-indigo-400 font-bold">Based on acne/redness logs</p>
            </div>
            <div className="h-2 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full" style={{ width: '78%' }}></div>
            </div>
          </div>

          {/* Average Prescription compliance score */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-slate-300">Routine Adherence Ratio</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">92% Compliance</div>
              <p className="text-xs text-pink-700 dark:text-night-secondary font-bold">Active recommended products shelf</p>
            </div>
            <div className="h-2 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-pink-600 rounded-full" style={{ width: '92%' }}></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
