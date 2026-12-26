import React, { useState, useEffect, useMemo } from 'react';
import { productService, appointmentService, prescriptionService } from '../services/api';
import { SearchBar, FilterDropdown, LoadingSpinner, EmptyState } from '../components/doctor/DoctorUI';
import { ShoppingBag, Sparkles, CheckCircle2, Loader2, X } from 'lucide-react';

export default function DoctorRecommendations() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [recommendTarget, setRecommendTarget] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [routineSlot, setRoutineSlot] = useState('morning');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [cat, appts] = await Promise.all([
          productService.getCatalog(),
          appointmentService.getAppointments().catch(() => [])
        ]);
        setCatalog(Array.isArray(cat) ? cat : []);
        const pMap = {};
        (Array.isArray(appts) ? appts : []).forEach((a) => {
          if (a.patientId?._id) pMap[a.patientId._id] = a.patientId;
        });
        const pList = Object.values(pMap);
        setPatients(pList);
        if (pList[0]?._id) setSelectedPatientId(pList[0]._id);
      } catch (err) {
        setError(err.message || 'Unable to load product catalog');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(catalog.map((p) => p.category).filter(Boolean));
    return [{ value: 'ALL', label: 'All Categories' }, ...Array.from(set).map((c) => ({ value: c, label: c }))];
  }, [catalog]);

  const filteredProducts = useMemo(() => {
    return catalog.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.name || ''} ${p.brand || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, categoryFilter, searchQuery]);

  const handleRecommendSubmit = async (e) => {
    e.preventDefault();
    if (!recommendTarget || !selectedPatientId) return;
    setSubmitting(true);
    setError('');
    try {
      await prescriptionService.createPrescription({
        patientId: selectedPatientId,
        diagnosis: `Product Recommendation: ${recommendTarget.name}`,
        treatment: `${routineSlot === 'morning' ? 'Morning (AM)' : 'Evening (PM)'} Skincare Addition`,
        notes: instructions.trim() || `Recommended ${recommendTarget.name} (${recommendTarget.category})`,
        generalAdvice: instructions.trim(),
        morningRoutine: routineSlot === 'morning' ? [recommendTarget.name] : [],
        eveningRoutine: routineSlot === 'evening' ? [recommendTarget.name] : []
      });
      setFeedback(`Recommended "${recommendTarget.name}" to patient's ${routineSlot.toUpperCase()} shelf!`);
      setRecommendTarget(null);
      setInstructions('');
      setTimeout(() => setFeedback(''), 3500);
    } catch (err) {
      setError(err.message || 'Failed to recommend product');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading clinical product catalog..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="gt-page-title tracking-tight">Product Recommendations</h1>
        <p className="gt-secondary mt-1">
          Browse clinic-approved skincare products and assign them directly to a patient&apos;s AM/PM routine.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
          {error}
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {feedback}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search product, brand, or ingredient..." className="flex-1" />
        <FilterDropdown value={categoryFilter} onChange={setCategoryFilter} options={categories} className="sm:w-56" />
      </div>

      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No products match your filter"
          description="Try clearing the search or selecting another category."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <div
              key={product._id}
              className="p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="aspect-[16/10] rounded-2xl bg-slate-100 dark:bg-night-bg/60 overflow-hidden flex items-center justify-center">
                  {product.image ? (
                    <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <Sparkles className="w-8 h-8 text-day-primaryText/50 dark:text-night-primary/50" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-day-primary/15 text-day-primaryText dark:bg-night-primary/15 dark:text-night-primary">
                      {product.category || 'Skincare'}
                    </span>
                    <span className="text-sm font-black font-poppins">
                      ${Number(product.price || 0).toFixed(2)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-poppins text-day-text dark:text-night-text">
                    {product.name}
                  </h3>
                  {product.brand && (
                    <p className="text-xs font-semibold text-gray-500 dark:text-slate-400">{product.brand}</p>
                  )}
                  <p className="text-xs text-gray-600 dark:text-slate-300 line-clamp-2">
                    {product.description || product.notes || 'Dermatologist-curated clinical skincare formulation.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={patients.length === 0}
                onClick={() => setRecommendTarget(product)}
                className="w-full py-2.5 rounded-2xl bg-day-primaryText hover:bg-violet-800 dark:bg-night-primary dark:text-slate-900 text-white text-xs font-bold shadow disabled:opacity-50"
              >
                {patients.length === 0 ? 'No Assigned Patients' : 'Recommend to Patient'}
              </button>
            </div>
          ))}
        </div>
      )}

      {recommendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleRecommendSubmit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-night-card shadow-2xl border border-black/10 dark:border-white/10 p-6 space-y-4 animate-fade-in-up"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold font-poppins">Recommend Product</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">{recommendTarget.name}</p>
              </div>
              <button type="button" onClick={() => setRecommendTarget(null)} className="p-1.5 rounded-xl hover:bg-black/5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="gt-label text-xs">Patient</label>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                required
                className="gt-input text-sm"
              >
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="gt-label text-xs">Routine Slot</label>
              <select value={routineSlot} onChange={(e) => setRoutineSlot(e.target.value)} className="gt-input text-sm">
                <option value="morning">Morning Routine (AM)</option>
                <option value="evening">Evening Routine (PM)</option>
              </select>
            </div>

            <div>
              <label className="gt-label text-xs">Usage Instructions</label>
              <textarea
                rows={3}
                placeholder="Apply a thin layer after cleansing..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="gt-input text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRecommendTarget(null)} className="px-4 py-2 rounded-xl border border-black/10 dark:border-white/15 text-xs font-bold">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-day-primaryText text-white dark:bg-night-primary dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Send Recommendation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
