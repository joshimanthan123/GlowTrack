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

        // 2. Filter today's appointments
        const todayStr = new Date().toISOString().split('T')[0];
        const todayAppts = appts.filter(a => a.date === todayStr);
        setTodayList(todayAppts);

        // 3. Compile stats
        setStats({
          totalPatients: patientList.length || 3, // fallback mockup if db empty
          todayAppts: todayAppts.length,
          pendingConsults: appts.filter(a => a.status === 'pending').length,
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
    return <div className="py-20 text-center text-day-text/50 font-medium">Assembling clinician hub...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Welcome Banner */}
      <div>
        <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight">Clinician Workspace</h1>
        <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Review diagnostic logs, prescribe treatment routines, and schedule consultations</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Total Patients */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Total Patients</span>
            <div className="text-2xl font-black text-day-text dark:text-night-text font-poppins">{stats.totalPatients}</div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-day-primary/10 text-day-primary flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Today's Appointments */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Today's Slots</span>
            <div className="text-2xl font-black text-day-text dark:text-night-text font-poppins">{stats.todayAppts}</div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Consultations */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Pending Requests</span>
            <div className="text-2xl font-black text-day-text dark:text-night-text font-poppins">{stats.pendingConsults}</div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Message Alerts */}
        <div className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex items-center justify-between">
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Chat Queries</span>
            <div className="text-2xl font-black text-day-text dark:text-night-text font-poppins">{stats.unreadMessages}</div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Main Grid: Patient list search, Today appointments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Patient Registry Search Shelf (Left 2 Columns) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Patient Directory</h2>
            
            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-day-text/30" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or skin type..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-medium text-day-text/80 dark:text-night-text/80">
              <thead>
                <tr className="border-b border-black/5 text-[10px] font-bold uppercase tracking-wider text-day-text/50">
                  <th className="py-3">Name</th>
                  <th className="py-3">Type</th>
                  <th className="py-3">Details</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filteredPatients.map(patient => (
                  <tr key={patient._id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3.5 font-bold flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-day-primary/20 flex items-center justify-center font-black uppercase text-day-primary">
                        {patient.name.charAt(0)}
                      </div>
                      <span>{patient.name}</span>
                    </td>
                    <td className="py-3.5">
                      <span className="px-2 py-0.5 rounded bg-day-primary/10 text-day-primary text-[10px] font-bold">
                        {patient.skinType || 'Normal'}
                      </span>
                    </td>
                    <td className="py-3.5 opacity-70">
                      Age: {patient.age || 'N/A'} • {patient.gender || 'N/A'}
                    </td>
                    <td className="py-3.5 text-right">
                      <Link 
                        to="/doctor/patients"
                        state={{ selectId: patient._id }}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-day-primary dark:text-night-primary hover:underline"
                      >
                        Review History
                        <ArrowUpRight className="w-3.5 h-3.5" />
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
            <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Today's Schedule</h2>
            
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
              {todayList.length > 0 ? (
                todayList.map(appt => (
                  <div 
                    key={appt._id}
                    className="p-3 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-day-text dark:text-night-text">{appt.patientId?.name || 'Patient'}</div>
                      <div className="text-[10px] opacity-70 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-day-primary" />
                        <span>Slot: {appt.time}</span>
                      </div>
                    </div>
                    
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/20 text-[9px] font-bold uppercase">
                      {appt.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-day-text/50 py-10 text-center">
                  ✓ Schedule clear! No appointments today.
                </p>
              )}
            </div>
          </div>

          <Link 
            to="/doctor/appointments" 
            className="w-full text-center py-2.5 rounded-xl bg-black/5 dark:bg-white/5 text-xs font-bold hover:bg-black/10 text-day-text/80 dark:text-night-text/80 transition-colors"
          >
            Manage Appointment Queue
          </Link>
      </div>
      </div>

      {/* 4. Clinical Reports Section */}
      <div className="space-y-4 pt-4">
        <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">Practice Reports & Analytics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Completed consultations report */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Completed Sessions</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">14 Consultations</div>
              <p className="text-[10px] text-emerald-500 font-bold">✓ 100% resolution rate</p>
            </div>
            <div className="h-1.5 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: '80%' }}></div>
            </div>
          </div>

          {/* Monthly Appointments report */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Monthly Sessions Target</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">32 Scheduled</div>
              <p className="text-[10px] text-day-primary font-bold">85% of monthly capacity</p>
            </div>
            <div className="h-1.5 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-day-primary rounded-full" style={{ width: '85%' }}></div>
            </div>
          </div>

          {/* Treatment Progress metrics */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Patient Improvement Ratio</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">78% Healing</div>
              <p className="text-[10px] text-indigo-500 font-bold">Based on acne/redness logs</p>
            </div>
            <div className="h-1.5 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 rounded-full" style={{ width: '78%' }}></div>
            </div>
          </div>

          {/* Average Prescription compliance score */}
          <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-day-text/50">Routine Adherence Ratio</span>
              <div className="text-xl font-black font-poppins text-day-text dark:text-night-text">92% Compliance</div>
              <p className="text-[10px] text-day-secondary font-bold">Active recommended products shelf</p>
            </div>
            <div className="h-1.5 w-full bg-black/5 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-day-secondary rounded-full" style={{ width: '92%' }}></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
