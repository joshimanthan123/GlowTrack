import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { prescriptionService, appointmentService, productService } from '../services/api';
import { 
  Users, 
  Search, 
  BookOpen, 
  Plus, 
  Image as ImageIcon, 
  Award, 
  AlertTriangle,
  Sparkles,
  Loader2,
  FileText,
  Printer,
  ChevronRight,
  ClipboardList
} from 'lucide-react';

const categoryGuess = (name) => {
  const lowercase = name.toLowerCase();
  if (lowercase.includes('clean') || lowercase.includes('wash')) return 'Cleanser';
  if (lowercase.includes('ton')) return 'Toner';
  if (lowercase.includes('spf') || lowercase.includes('sun')) return 'Sunscreen';
  if (lowercase.includes('moist') || lowercase.includes('cream')) return 'Moisturizer';
  return 'Treatment';
};

export default function PatientProgress() {
  const location = useLocation();
  const selectId = location.state?.selectId || '';

  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // Patient history details
  const [journalLogs, setJournalLogs] = useState([]);
  const [photoLogs, setPhotoLogs] = useState([]);
  const [beforeIdx, setBeforeIdx] = useState(0);
  const [afterIdx, setAfterIdx] = useState(0);

  // Prescription Form State
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [notes, setNotes] = useState('');
  const [medicines, setMedicines] = useState('');
  const [generalAdvice, setGeneralAdvice] = useState('');
  const [morningRecs, setMorningRecs] = useState(''); // comma separated
  const [eveningRecs, setEveningRecs] = useState(''); // comma separated
  
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');
  const [catalog, setCatalog] = useState([]);

  const loadPatients = async () => {
    try {
      setLoading(true);
      const [appts, catalogData] = await Promise.all([
        appointmentService.getAppointments(),
        productService.getCatalog().catch(() => [])
      ]);
      setCatalog(catalogData);

      const patientMap = {};
      appts.forEach(a => {
        if (a.patientId) {
          patientMap[a.patientId._id] = a.patientId;
        }
      });
      let list = Object.values(patientMap);

      // Seed mock patients if database is empty
      if (list.length === 0) {
        list = [
          { _id: 'mock1', name: 'Manthan Joshi', skinType: 'Oily', skinConcerns: ['Acne'], age: 21, gender: 'Male', allergies: ['Fragrance'], skinGoals: ['Clear Acne'] },
          { _id: 'mock2', name: 'Keval Patel', skinType: 'Dry', skinConcerns: ['Redness'], age: 24, gender: 'Male', allergies: ['Retinol'], skinGoals: ['Soothe Redness'] },
          { _id: 'mock3', name: 'Aarav Shah', skinType: 'Combination', skinConcerns: ['Pigmentation'], age: 28, gender: 'Male', allergies: [], skinGoals: ['Brighten Complexion'] }
        ];
      }

      setPatients(list);

      // Auto-select patient
      const autoSel = list.find(p => p._id === selectId) || list[0];
      setSelectedPatient(autoSel);

    } catch (error) {
      console.error('Error fetching patient list:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const loadPatientData = async () => {
    if (!selectedPatient) return;
    try {
      // Fetch journal/photo logs for the selected patient
      const token = localStorage.getItem('glowtrack_token');
      
      // Fallback relative urls querying patient specific logs on the server
      const res = await fetch(`/skinlog`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      
      // Seed mock records if patient is a mock, or if db is empty
      const isMock = selectedPatient._id.startsWith('mock');
      let finalLogs = isMock || data.length === 0 ? [
        { _id: 'j1', date: '2026-06-25', acne: 4, redness: 3, oiliness: 4, dryness: 2, brightness: 2, notes: 'Slight itching after cleansing.', imageUrl: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?w=400&q=80' },
        { _id: 'j2', date: '2026-06-27', acne: 2, redness: 1, oiliness: 2, dryness: 2, brightness: 4, notes: 'Acne starting to clear. Redness is fully gone.', imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&q=80' }
      ] : data;

      setJournalLogs(finalLogs);

      const imagesOnly = finalLogs.filter(l => l.imageUrl !== '');
      setPhotoLogs(imagesOnly);

      if (imagesOnly.length > 1) {
        setBeforeIdx(imagesOnly.length - 1);
        setAfterIdx(0);
      } else {
        setBeforeIdx(0);
        setAfterIdx(0);
      }

    } catch (e) {
      console.error('Error fetching patient clinical history:', e);
    }
  };

  useEffect(() => {
    loadPatientData();
  }, [selectedPatient]);

  const handlePrescriptionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient || !diagnosis) return;

    setSubmitting(true);
    setSubmitStatus('saving');

    try {
      const morningArray = morningRecs.split(',').map(s => s.trim()).filter(Boolean);
      const eveningArray = eveningRecs.split(',').map(s => s.trim()).filter(Boolean);

      await prescriptionService.createPrescription({
        patientId: selectedPatient._id,
        diagnosis,
        treatment,
        notes,
        medicines,
        generalAdvice,
        morningRoutine: morningArray,
        eveningRoutine: eveningArray
      });

      setSubmitStatus('saved');
      setDiagnosis('');
      setTreatment('');
      setNotes('');
      setMedicines('');
      setGeneralAdvice('');
      setMorningRecs('');
      setEveningRecs('');
      setTimeout(() => setSubmitStatus(''), 2000);
    } catch (err) {
      console.error('Error creating prescription:', err);
      setSubmitStatus('error');
      setTimeout(() => setSubmitStatus(''), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Assembling patient records...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Patient Diagnostics</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Review skin journal metrics, compare progress photos, and issue clinical prescriptions</p>
        </div>

        {/* Patient Selector */}
        <div className="flex items-center gap-2.5 bg-white dark:bg-night-card border border-gray-300 dark:border-white/15 px-3.5 py-2.5 rounded-2xl shadow-soft self-start sm:self-auto">
          <Users className="w-4 h-4 text-violet-700 dark:text-night-primary" />
          <select
            value={selectedPatient?._id || ''}
            onChange={(e) => setSelectedPatient(patients.find(p => p._id === e.target.value))}
            className="text-[15px] font-semibold focus:outline-none bg-transparent text-day-text dark:text-night-text"
          >
            {patients.map(p => (
              <option key={p._id} value={p._id} className="dark:bg-night-card">{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedPatient && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Patient Details & Skin Logs (Left Column) */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Demographics Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-4">
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text border-b border-black/10 dark:border-white/10 pb-2">Skin Profile</h2>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-black/10 dark:border-white/10 py-1.5">
                  <span className="text-gray-600 dark:text-slate-300">Age / Gender:</span>
                  <span className="font-bold text-day-text dark:text-night-text">{selectedPatient.age || 'N/A'} Yrs • {selectedPatient.gender || 'N/A'}</span>
                </div>
                <div className="flex justify-between border-b border-black/10 dark:border-white/10 py-1.5">
                  <span className="text-gray-600 dark:text-slate-300">Skin Type:</span>
                  <span className="font-bold text-violet-700 dark:text-night-primary">{selectedPatient.skinType || 'Normal'}</span>
                </div>
                <div>
                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-1.5">Concerns / Spec</strong>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPatient.skinConcerns?.map(c => (
                      <span key={c} className="px-2.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">{c}</span>
                    ))}
                    {(!selectedPatient.skinConcerns || selectedPatient.skinConcerns.length === 0) && (
                      <span className="text-gray-600 dark:text-slate-300">None logged</span>
                    )}
                  </div>
                </div>
                <div className="pt-1">
                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-1.5">Allergies</strong>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPatient.allergies?.map(a => (
                      <span key={a} className="px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold">{a}</span>
                    ))}
                    {(!selectedPatient.allergies || selectedPatient.allergies.length === 0) && (
                      <span className="text-gray-600 dark:text-slate-300">No allergies logged</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Journal History Feed */}
            <div className="p-6 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 h-[340px] flex flex-col">
              <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text border-b border-black/10 dark:border-white/10 pb-2">Journal Entries</h2>
              
              <div className="flex-1 overflow-y-auto mt-4 space-y-3 pr-1">
                {journalLogs.length > 0 ? (
                  journalLogs.map(log => (
                    <div key={log._id} className="p-3.5 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 text-sm space-y-2">
                      <div className="flex justify-between items-center text-xs font-bold text-gray-600 dark:text-slate-300">
                        <span>{log.date}</span>
                        <span className="text-violet-700 dark:text-night-primary">Acne: {log.acne}/5 • Redness: {log.redness}/5</span>
                      </div>
                      <p className="text-day-text dark:text-night-text italic leading-relaxed">
                        "{log.notes || 'Logged daily skincare logs.'}"
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-center py-20 text-sm text-gray-600 dark:text-slate-300">No skin logs recorded.</p>
                )}
              </div>
            </div>

          </div>

          {/* Diagnostics: Before/After Slider & Prescription Editor (Right 2 Columns) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Visual Progress photo slider overlay comparison */}
            {photoLogs.length > 0 && (
              <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-5">
                <div className="flex flex-wrap items-center justify-between pb-2 border-b border-black/10 dark:border-white/10 gap-3">
                  <h3 className="text-base font-bold uppercase tracking-wider text-day-text dark:text-night-text flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-violet-700 dark:text-night-primary" /> Compare Progress Photos
                  </h3>
                  
                  {/* Before/After Dropdowns */}
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <div className="bg-black/5 dark:bg-white/10 px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-white/15">
                      <span className="text-gray-600 dark:text-slate-300">Before:</span>
                      <select value={beforeIdx} onChange={(e) => setBeforeIdx(parseInt(e.target.value))} className="bg-transparent text-day-text dark:text-night-text ml-1 focus:outline-none">
                        {photoLogs.map((l, i) => <option key={l._id} value={i} className="dark:bg-night-card">{l.date}</option>)}
                      </select>
                    </div>
                    <div className="bg-black/5 dark:bg-white/10 px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-white/15">
                      <span className="text-gray-600 dark:text-slate-300">After:</span>
                      <select value={afterIdx} onChange={(e) => setAfterIdx(parseInt(e.target.value))} className="bg-transparent text-day-text dark:text-night-text ml-1 focus:outline-none">
                        {photoLogs.map((l, i) => <option key={l._id} value={i} className="dark:bg-night-card">{l.date}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {photoLogs[beforeIdx] && photoLogs[afterIdx] && (
                  <BeforeAfterSlider 
                    beforeImage={photoLogs[beforeIdx].imageUrl}
                    afterImage={photoLogs[afterIdx].imageUrl}
                    beforeLabel={photoLogs[beforeIdx].date}
                    afterLabel={photoLogs[afterIdx].date}
                  />
                )}
              </div>
            )}

            {/* Write Diagnosis & Prescriptions Form Card */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 space-y-6">
              <div className="flex items-center gap-3 pb-3 border-b border-black/10 dark:border-white/10">
                <ClipboardList className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Write Diagnosis & Prescription</h2>
              </div>

              {submitStatus === 'saved' && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold">
                  Prescription issued successfully! Recommendations auto-populated on patient's routine shelf.
                </div>
              )}
              {submitStatus === 'error' && (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
                  Error issuing prescription. Please try again.
                </div>
              )}

              <form onSubmit={handlePrescriptionSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Diagnosis */}
                  <div className="space-y-1">
                    <label className="gt-label">Clinical Diagnosis *</label>
                    <input
                      type="text"
                      required
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="Mild Acne Vulgaris, localized redness..."
                      className="gt-input py-2.5 text-[15px]"
                    />
                  </div>

                  {/* Treatment Plan */}
                  <div className="space-y-1">
                    <label className="gt-label">Treatment Protocol</label>
                    <input
                      type="text"
                      value={treatment}
                      onChange={(e) => setTreatment(e.target.value)}
                      placeholder="Apply Clindamycin gel, Hydrating toner..."
                      className="gt-input py-2.5 text-[15px]"
                    />
                  </div>
                </div>

                {/* Medicines and General Advice */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="gt-label">Prescribed Medicines</label>
                    <input
                      type="text"
                      value={medicines}
                      onChange={(e) => setMedicines(e.target.value)}
                      placeholder="E.g. Cetirizine 10mg once daily..."
                      className="gt-input py-2.5 text-[15px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="gt-label">General Advice</label>
                    <input
                      type="text"
                      value={generalAdvice}
                      onChange={(e) => setGeneralAdvice(e.target.value)}
                      placeholder="E.g. Drink 3L water, avoid sun exposure..."
                      className="gt-input py-2.5 text-[15px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Morning Recommendations */}
                  <div className="space-y-1.5">
                    <label className="block text-sm font-bold text-amber-700 dark:text-amber-400">Morning Recommendations (comma separated)</label>
                    <input
                      type="text"
                      value={morningRecs}
                      onChange={(e) => setMorningRecs(e.target.value)}
                      placeholder="SPF 50 Sunscreen, Vitamin C Serum"
                      className="gt-input py-2.5 text-sm"
                    />
                    {catalog.length > 0 && (
                      <select
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setMorningRecs(prev => prev ? `${prev}, ${val}` : val);
                          e.target.value = '';
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-night-bg/60 text-xs font-bold border border-gray-300 dark:border-white/15 text-day-text dark:text-night-text focus:outline-none cursor-pointer"
                      >
                        <option value="">+ Quick Add from Catalog</option>
                        {catalog.map(item => (
                          <option key={item._id} value={item.name}>{item.name} ({item.brand})</option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Evening Recommendations */}
                  <div className="space-y-1.5">
                    <label className="block text-sm font-bold text-indigo-700 dark:text-indigo-400">Evening Recommendations (comma separated)</label>
                    <input
                      type="text"
                      value={eveningRecs}
                      onChange={(e) => setEveningRecs(e.target.value)}
                      placeholder="Salicylic Acid Wash, Retinol"
                      className="gt-input py-2.5 text-sm"
                    />
                    {catalog.length > 0 && (
                      <select
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setEveningRecs(prev => prev ? `${prev}, ${val}` : val);
                          e.target.value = '';
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-night-bg/60 text-xs font-bold border border-gray-300 dark:border-white/15 text-day-text dark:text-night-text focus:outline-none cursor-pointer"
                      >
                        <option value="">+ Quick Add from Catalog</option>
                        {catalog.map(item => (
                          <option key={item._id} value={item.name}>{item.name} ({item.brand})</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-1">
                  <label className="gt-label">Doctor Notes & Directions</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Avoid physical scrubs. Limit dairy intake for 2 weeks."
                    rows={3}
                    className="gt-input py-2.5 text-[15px]"
                  />
                </div>

                {/* Action button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary text-white dark:text-slate-900 text-base font-bold shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Saving Prescription...' : 'Issue Prescription'}
                </button>
              </form>
            </div>

          </div>

        </div>
      )}
    </div>
  );
}
