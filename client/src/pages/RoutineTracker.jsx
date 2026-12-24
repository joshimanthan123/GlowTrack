import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { productService, routineService } from '../services/api';
import { Sun, Moon, CheckCircle, Circle, Save, Calendar, CheckSquare, Sparkles } from 'lucide-react';

export default function RoutineTracker() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [routineLog, setRoutineLog] = useState({
    morning: { completed: false, products: [] },
    evening: { completed: false, products: [] }
  });
  const [saveStatus, setSaveStatus] = useState('');

  // Fetch products and today's logs
  const loadData = async (selectedDate) => {
    try {
      setLoading(true);
      const [allProducts, logs] = await Promise.all([
        productService.getProducts(),
        routineService.getLogs()
      ]);

      setProducts(allProducts.filter(p => p.status === 'Active'));

      const dayLog = logs.find(l => l.date === selectedDate);
      if (dayLog) {
        setRoutineLog({
          morning: {
            completed: dayLog.morning?.completed || false,
            products: dayLog.morning?.products || []
          },
          evening: {
            completed: dayLog.evening?.completed || false,
            products: dayLog.evening?.products || []
          }
        });
      } else {
        setRoutineLog({
          morning: { completed: false, products: [] },
          evening: { completed: false, products: [] }
        });
      }
    } catch (err) {
      console.error('Error fetching routine data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(date);
  }, [date]);

  // Filter products by routine category
  const getMorningProducts = () => {
    // Cleanser, Toner, Serum, Moisturizer, Sunscreen, Other
    return products.filter(p => p.category !== 'Treatment');
  };

  const getNightProducts = () => {
    // Cleanser, Toner, Serum, Moisturizer, Treatment, Mask, Other (all except sunscreen)
    return products.filter(p => p.category !== 'Sunscreen');
  };

  const handleProductToggle = (type, productId) => {
    const activeProducts = [...routineLog[type].products];
    const index = activeProducts.indexOf(productId);
    
    if (index > -1) {
      activeProducts.splice(index, 1);
    } else {
      activeProducts.push(productId);
    }

    setRoutineLog({
      ...routineLog,
      [type]: {
        ...routineLog[type],
        products: activeProducts,
        // Mark completed if at least one product is checked (or let them toggle main complete checkbox)
        completed: activeProducts.length > 0 ? true : routineLog[type].completed
      }
    });
  };

  const handleRoutineStatusToggle = (type) => {
    const isCompleted = !routineLog[type].completed;
    
    // Auto-select all products if marking as completed, or empty them if marking as incomplete
    let updatedProducts = [];
    if (isCompleted) {
      const availableProducts = type === 'morning' ? getMorningProducts() : getNightProducts();
      updatedProducts = availableProducts.map(p => p._id);
    }

    setRoutineLog({
      ...routineLog,
      [type]: {
        completed: isCompleted,
        products: updatedProducts
      }
    });
  };

  const saveRoutine = async () => {
    try {
      setSaveStatus('saving');
      const payload = {
        date,
        morning: routineLog.morning,
        evening: routineLog.evening
      };
      await routineService.logRoutine(payload);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(''), 2000);
    } catch (err) {
      console.error('Error saving routine:', err);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus(''), 3000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Header & Date Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight">Routine Tracker</h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Check off products as you apply them in your routine</p>
        </div>

        {/* Date Selector */}
        <div className="flex items-center gap-2.5 bg-white dark:bg-night-card border border-gray-300 dark:border-white/15 px-3.5 py-2.5 rounded-2xl shadow-soft self-start sm:self-auto">
          <Calendar className="w-4 h-4 text-violet-700 dark:text-night-primary" />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            max={new Date().toISOString().split('T')[0]}
            className="text-[15px] font-semibold focus:outline-none bg-transparent text-day-text dark:text-night-text"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-base font-medium text-gray-600 dark:text-slate-300">
          Loading routines checklist...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* Morning Routine Column */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <Sun className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Morning Routine</h2>
                    <p className="text-sm text-gray-600 dark:text-slate-300">Apply Sunscreen & Hydrate</p>
                  </div>
                </div>
                
                {/* Check off whole routine */}
                <button
                  onClick={() => handleRoutineStatusToggle('morning')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-bold transition-all border ${
                    routineLog.morning.completed
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                      : 'bg-black/5 border-gray-300 dark:border-white/15 text-day-text dark:bg-white/5 dark:text-night-text'
                  }`}
                >
                  {routineLog.morning.completed ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 fill-current" />
                      Completed
                    </>
                  ) : (
                    <>
                      <Circle className="w-3.5 h-3.5" />
                      Mark Done
                    </>
                  )}
                </button>
              </div>

              {/* Morning Products List */}
              <div className="space-y-3">
                {getMorningProducts().length > 0 ? (
                  getMorningProducts().map((prod) => {
                    const isChecked = routineLog.morning.products.includes(prod._id);
                    return (
                      <div 
                        key={prod._id}
                        onClick={() => handleProductToggle('morning', prod._id)}
                        className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all select-none ${
                          isChecked 
                            ? 'bg-day-primary/5 border-day-primary/30 dark:bg-night-primary/10 dark:border-night-primary/30' 
                            : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <div>
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase bg-day-primary/15 text-violet-700 dark:bg-night-primary/20 dark:text-night-primary">
                            {prod.category}
                          </span>
                          <h4 className="text-base font-bold mt-1.5 text-day-text dark:text-night-text">{prod.name}</h4>
                          <p className="text-sm text-gray-600 dark:text-slate-300">{prod.brand}</p>
                        </div>
                        {isChecked ? (
                          <CheckSquare className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                        ) : (
                          <div className="w-5 h-5 rounded-lg border-2 border-gray-400 dark:border-white/25" />
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-6 text-sm text-gray-600 dark:text-slate-300">
                    No active morning products. Add products in the Product Shelf!
                  </div>
                )}
              </div>
            </div>

            {/* Evening Routine Column */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                    <Moon className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">Night Routine</h2>
                    <p className="text-sm text-gray-600 dark:text-slate-300">Recover & Rejuvenate</p>
                  </div>
                </div>

                {/* Check off whole routine */}
                <button
                  onClick={() => handleRoutineStatusToggle('evening')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-bold transition-all border ${
                    routineLog.evening.completed
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                      : 'bg-black/5 border-gray-300 dark:border-white/15 text-day-text dark:bg-white/5 dark:text-night-text'
                  }`}
                >
                  {routineLog.evening.completed ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 fill-current" />
                      Completed
                    </>
                  ) : (
                    <>
                      <Circle className="w-3.5 h-3.5" />
                      Mark Done
                    </>
                  )}
                </button>
              </div>

              {/* Evening Products List */}
              <div className="space-y-3">
                {getNightProducts().length > 0 ? (
                  getNightProducts().map((prod) => {
                    const isChecked = routineLog.evening.products.includes(prod._id);
                    return (
                      <div 
                        key={prod._id}
                        onClick={() => handleProductToggle('evening', prod._id)}
                        className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all select-none ${
                          isChecked 
                            ? 'bg-day-primary/5 border-day-primary/30 dark:bg-night-primary/10 dark:border-night-primary/30' 
                            : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <div>
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase bg-pink-500/15 text-pink-700 dark:bg-night-secondary/20 dark:text-night-secondary">
                            {prod.category}
                          </span>
                          <h4 className="text-base font-bold mt-1.5 text-day-text dark:text-night-text">{prod.name}</h4>
                          <p className="text-sm text-gray-600 dark:text-slate-300">{prod.brand}</p>
                        </div>
                        {isChecked ? (
                          <CheckSquare className="w-5 h-5 text-violet-700 dark:text-night-primary" />
                        ) : (
                          <div className="w-5 h-5 rounded-lg border-2 border-gray-400 dark:border-white/25" />
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-6 text-sm text-gray-600 dark:text-slate-300">
                    No active evening products. Add products in the Product Shelf!
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Floating/Bottom Action Bar */}
          <div className="flex items-center justify-center py-4">
            <button
              onClick={saveRoutine}
              disabled={saveStatus === 'saving'}
              className="px-8 py-4 rounded-3xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary dark:hover:bg-night-hover text-white dark:text-slate-900 text-base font-bold shadow-lg flex items-center gap-2 hover:scale-[1.02] active:scale-95 transition-all duration-200 cursor-pointer disabled:opacity-55"
            >
              <Save className="w-4 h-4" />
              {saveStatus === 'saving' ? 'Saving Checklist...' : saveStatus === 'saved' ? 'Checklist Saved! ✓' : 'Save Routine Checklist'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
