import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import CancelAppointmentModal from '../components/CancelAppointmentModal';
import { 
  appointmentService, 
  messageService, 
  prescriptionService, 
  authService,
  productService,
  notificationService
} from '../services/api';
import { 
  MessageSquare, 
  Calendar, 
  FileText, 
  Send, 
  Loader2, 
  Printer, 
  User, 
  Clock, 
  Plus, 
  Sparkles,
  Search,
  CheckCircle2,
  Stethoscope,
  X,
  Upload,
  AlertCircle,
  XCircle,
  SlidersHorizontal,
  DollarSign,
  Star,
  BellRing,
  Sun,
  Moon
} from 'lucide-react';

const timeSlots = ["09:00 AM", "10:30 AM", "11:30 AM", "02:00 PM", "03:30 PM", "05:00 PM"];

export default function PatientConsultation() {
  const currentUser = authService.getCurrentUser();
  const location = useLocation();
  const isDoctorRole = currentUser?.role === 'doctor';

  const [loading, setLoading] = useState(true);
  
  // Lists
  const [peerList, setPeerList] = useState([]); // List of doctors (for patient) or patients (for doctor)
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [catalog, setCatalog] = useState([]);
  
  // Selection & Tabs
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [activeTab, setActiveTab] = useState('chat'); // chat, book (patient), appointments, prescriptions

  // Filter & Search State (FR-2)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSpecialization, setFilterSpecialization] = useState('All');
  const [sortBy, setSortBy] = useState('rating'); // rating, fee

  // Booking Form State
  const [bookDate, setBookDate] = useState('');
  const [bookTime, setBookTime] = useState(timeSlots[0]);
  const [bookNotes, setBookNotes] = useState('');
  const [bookingStatus, setBookingStatus] = useState('');

  // Reschedule Form State (FR-6)
  const [reschedulingApptId, setReschedulingApptId] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');

  // Cancellation Modal & Notification State
  const [cancelTargetAppt, setCancelTargetAppt] = useState(null);
  const [cancellingAppt, setCancellingAppt] = useState(false);
  const [apptNotification, setApptNotification] = useState(null);
  const [rescheduleTime, setRescheduleTime] = useState(timeSlots[0]);

  // Chat Form State
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [attachingImage, setAttachingImage] = useState(false);
  const messagesEndRef = useRef(null);

  // Prescription Form State (Doctor only)
  const [showPrescModal, setShowPrescModal] = useState(false);
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [prescNotes, setPrescNotes] = useState('');
  const [medicines, setMedicines] = useState('');
  const [generalAdvice, setGeneralAdvice] = useState('');
  const [morningRecs, setMorningRecs] = useState(''); // comma separated
  const [eveningRecs, setEveningRecs] = useState(''); // comma separated
  const [savingPresc, setSavingPresc] = useState(false);

  // Dynamic doctor details generator (FR-1)
  const getDoctorDetails = (doc) => {
    const spec = (doc.skinConcerns && doc.skinConcerns[0]) || 'Dermatologist';
    const lic = (doc.allergies && doc.allergies[0]) || 'LIC-192847-IND';
    
    // Deterministic mock values based on doctor ID character codes
    const nameCode = doc.name ? doc.name.charCodeAt(0) : 65;
    const exp = (nameCode % 10) + 5; // 5 to 14 years
    const fee = 40 + (nameCode % 5) * 10; // $40 to $80
    const rating = (4.5 + (nameCode % 5) * 0.1).toFixed(1); // 4.5 to 4.9 stars
    
    return {
      specialization: spec,
      license: lic,
      experience: `${exp} Years`,
      consultationFee: `$${fee}`,
      consultationFeeVal: fee,
      rating,
      slots: timeSlots
    };
  };

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [apptList, prescList, doctorsList, catalogData, notesList] = await Promise.all([
        appointmentService.getAppointments().catch(err => {
          console.error('Error fetching appointments:', err);
          return [];
        }),
        prescriptionService.getPrescriptions().catch(err => {
          console.error('Error fetching prescriptions:', err);
          return [];
        }),
        isDoctorRole 
          ? fetch('/profile/patients', { headers: { 'Authorization': `Bearer ${localStorage.getItem('glowtrack_token')}` } })
              .then(r => r.ok ? r.json() : [])
              .catch(() => [])
          : fetch('/profile/doctors', { headers: { 'Authorization': `Bearer ${localStorage.getItem('glowtrack_token')}` } })
              .then(r => r.ok ? r.json() : [])
              .catch(() => []),
        productService.getCatalog().catch(err => {
          console.error('Error fetching catalog:', err);
          return [];
        }),
        notificationService.getNotifications().catch(err => {
          console.error('Error fetching notifications:', err);
          return [];
        })
      ]);

      setAppointments(Array.isArray(apptList) ? apptList : []);
      setPrescriptions(Array.isArray(prescList) ? prescList : []);
      setCatalog(Array.isArray(catalogData) ? catalogData : []);
      
      const safeNotes = Array.isArray(notesList) ? notesList : [];
      setNotifications(safeNotes.slice(0, 8));

      const safeDocs = Array.isArray(doctorsList) ? doctorsList : [];

      // Determine active chat peers
      if (isDoctorRole) {
        const patientMap = {};
        const safeAppts = Array.isArray(apptList) ? apptList : [];
        safeAppts.forEach(a => {
          if (a.patientId) {
            patientMap[a.patientId._id] = a.patientId;
          }
        });
        safeDocs.forEach(p => {
          patientMap[p._id] = p;
        });
        const finalPatients = Object.values(patientMap);
        setPeerList(finalPatients);
        if (finalPatients.length > 0) setSelectedPeer(finalPatients[0]);
      } else {
        setPeerList(safeDocs);
        if (safeDocs.length > 0) setSelectedPeer(safeDocs[0]);
      }

    } catch (error) {
      console.error('Error loading consultation details:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [currentUser?._id]);

  // Load chat messages
  const loadChatMessages = async () => {
    if (!selectedPeer) return;
    try {
      const history = await messageService.getChatHistory(selectedPeer._id);
      setMessages(prev => {
        if (prev.length !== history.length) {
          scrollToBottom();
          return history;
        }
        return prev;
      });
    } catch (e) {
      console.error('Error loading messages:', e);
    }
  };

  useEffect(() => {
    loadChatMessages();
    const interval = setInterval(loadChatMessages, 3500);
    return () => clearInterval(interval);
  }, [selectedPeer]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedPeer) return;

    setSendingMsg(true);
    const textToSend = inputText;
    setInputText('');

    try {
      const sent = await messageService.sendMessage({
        receiverId: selectedPeer._id,
        text: textToSend
      });
      setMessages(prev => [...prev, sent]);
      scrollToBottom();
    } catch (error) {
      console.error('Send Error:', error);
    } finally {
      setSendingMsg(false);
    }
  };

  // Upload skin photographs before consultation (FR-11)
  const handleUploadSkinImage = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedPeer) return;

    setAttachingImage(true);
    try {
      // Convert to base64 for embedding directly inside standard chat messages
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const base64String = reader.result;
        const sent = await messageService.sendMessage({
          receiverId: selectedPeer._id,
          text: `[IMAGE]${base64String}`
        });
        setMessages(prev => [...prev, sent]);
        scrollToBottom();
      };
    } catch (err) {
      console.error('Skin photo attachment failed:', err);
    } finally {
      setAttachingImage(false);
    }
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!selectedPeer || !bookDate || !bookTime) {
      return setBookingStatus('Please configure all slots');
    }

    setBookingStatus('submitting');
    try {
      await appointmentService.bookAppointment({
        doctorId: selectedPeer._id,
        date: bookDate,
        time: bookTime,
        notes: bookNotes
      });
      setBookingStatus('success');
      setBookNotes('');
      
      // Send notification context
      await notificationService.getNotifications(); // Reload list
      
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
      setTimeout(() => {
        setBookingStatus('');
        setActiveTab('appointments');
      }, 1500);
    } catch (error) {
      console.error('Booking error:', error);
      setBookingStatus('error');
      setTimeout(() => setBookingStatus(''), 3000);
    }
  };

  // Cancel Appointment (FR-5)
  const handleCancelAppointment = (appt) => {
    setCancelTargetAppt(appt);
  };

  const confirmCancelAppointment = async () => {
    if (!cancelTargetAppt || cancellingAppt) return;
    setCancellingAppt(true);
    try {
      if (isDoctorRole) {
        await appointmentService.updateAppointment(cancelTargetAppt._id, { status: 'cancelled' });
      } else {
        await appointmentService.cancelAppointment(cancelTargetAppt._id);
      }
      setAppointments(prev => prev.map(a => a._id === cancelTargetAppt._id ? { ...a, status: 'cancelled' } : a));
      setApptNotification({ type: 'success', message: 'Appointment cancelled successfully.' });
      setCancelTargetAppt(null);
    } catch (err) {
      console.error('Error cancelling appointment:', err);
      setApptNotification({ type: 'error', message: err.message || 'Failed to cancel appointment.' });
      setCancelTargetAppt(null);
    } finally {
      setCancellingAppt(false);
      setTimeout(() => setApptNotification(null), 4000);
    }
  };

  // Reschedule Appointment (FR-6)
  const handleRescheduleAppointment = async (e) => {
    e.preventDefault();
    if (!reschedulingApptId || !rescheduleDate || !rescheduleTime) return;

    try {
      await appointmentService.updateAppointment(reschedulingApptId, {
        date: rescheduleDate,
        time: rescheduleTime,
        status: 'pending' // Revert to pending for approval
      });
      setReschedulingApptId(null);
      setRescheduleDate('');
      // Refresh list
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
    } catch (err) {
      console.error('Error rescheduling appointment:', err);
    }
  };

  // Accept Appointment (Doctor only)
  const handleAcceptAppointment = async (apptId) => {
    try {
      await appointmentService.updateAppointment(apptId, { status: 'accepted' });
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
    } catch (err) {
      console.error('Error accepting appointment:', err);
    }
  };

  // Complete Appointment (Doctor only)
  const handleCompleteAppointment = async (apptId) => {
    try {
      await appointmentService.updateAppointment(apptId, { status: 'completed' });
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
    } catch (err) {
      console.error('Error completing appointment:', err);
    }
  };

  const handleCreatePrescription = async (e) => {
    e.preventDefault();
    if (!selectedPeer || !diagnosis) return;

    setSavingPresc(true);
    try {
      const morningArray = morningRecs.split(',').map(s => s.trim()).filter(Boolean);
      const eveningArray = eveningRecs.split(',').map(s => s.trim()).filter(Boolean);

      await prescriptionService.createPrescription({
        patientId: selectedPeer._id,
        diagnosis,
        treatment,
        notes: prescNotes,
        medicines,
        generalAdvice,
        morningRoutine: morningArray,
        eveningRoutine: eveningArray
      });

      setShowPrescModal(false);
      setDiagnosis('');
      setTreatment('');
      setPrescNotes('');
      setMedicines('');
      setGeneralAdvice('');
      setMorningRecs('');
      setEveningRecs('');

      const list = await prescriptionService.getPrescriptions();
      setPrescriptions(list);
    } catch (error) {
      console.error('Prescription saving failed:', error);
    } finally {
      setSavingPresc(false);
    }
  };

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
            <div class="logo">✦ GLOWTRACK CLINICAL CLINIC</div>
            <div class="doc-info">Certified Dermatologist Diagnosis & Skincare Treatment Record</div>
          </div>
          <div class="section">
            <div class="section-title">PATIENT INFORMATION</div>
            <p><strong>Patient ID:</strong> ${presc.patientId?._id || 'N/A'}</p>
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

  // FR-2: Search & Filter Logic
  const getFilteredPeers = () => {
    return peerList.filter(peer => {
      // 1. Search Query
      const matchesSearch = peer.name.toLowerCase().includes(searchQuery.toLowerCase());
      
      // 2. Specialization
      const docDetails = getDoctorDetails(peer);
      const matchesSpecialization = filterSpecialization === 'All' || docDetails.specialization === filterSpecialization;
      
      return matchesSearch && matchesSpecialization;
    }).sort((a, b) => {
      const detailsA = getDoctorDetails(a);
      const detailsB = getDoctorDetails(b);
      
      if (sortBy === 'rating') {
        return parseFloat(detailsB.rating) - parseFloat(detailsA.rating);
      } else if (sortBy === 'fee') {
        return detailsA.consultationFeeVal - detailsB.consultationFeeVal;
      }
      return 0;
    });
  };

  const filteredPeers = getFilteredPeers();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-8 space-y-8 animate-fade-in-up">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="gt-page-title tracking-tight flex items-center gap-2.5">
            <Stethoscope className="w-8 h-8 text-violet-700 dark:text-night-primary" /> Clinical Consultation
          </h1>
          <p className="text-base text-gray-600 dark:text-slate-300 mt-1">Connect with practitioners, manage appointments, and read prescriptions</p>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-base text-gray-600 dark:text-slate-300 font-medium">Assembling clinic logs...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Peer List Sidebar (Left Column) - FR-1 & FR-2 */}
          <div className="lg:col-span-1 p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[650px] space-y-4">
            <h3 className="font-bold text-base uppercase tracking-wider text-day-text dark:text-night-text pb-2 border-b border-black/10 dark:border-white/10 flex items-center gap-2">
              <User className="w-4 h-4 text-violet-700 dark:text-night-primary" /> {isDoctorRole ? 'Active Patients' : 'Skincare Doctors'}
            </h3>

            {/* FR-2 Search & Filter Inputs */}
            {!isDoctorRole && (
              <div className="space-y-2 pb-2 border-b border-black/10 dark:border-white/10">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-3 w-4 h-4 text-gray-600 dark:text-slate-300" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search doctor name..."
                    className="gt-input pl-9 pr-3 py-2 text-sm"
                  />
                </div>

                {/* Specialization Filter */}
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <select
                    value={filterSpecialization}
                    onChange={(e) => setFilterSpecialization(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-white dark:bg-night-bg/60 border border-gray-300 dark:border-white/15 focus:outline-none font-bold text-day-text dark:text-night-text"
                  >
                    <option value="All">All Specs</option>
                    <option value="Dermatologist">Dermatologist</option>
                    <option value="Cosmetologist">Cosmetologist</option>
                    <option value="Aesthetician">Aesthetician</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-white dark:bg-night-bg/60 border border-gray-300 dark:border-white/15 focus:outline-none font-bold text-day-text dark:text-night-text"
                  >
                    <option value="rating">Top Rated</option>
                    <option value="fee">Lowest Fee</option>
                  </select>
                </div>
              </div>
            )}

            {/* Peers List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredPeers.length > 0 ? (
                filteredPeers.map(peer => {
                  const details = getDoctorDetails(peer);
                  return (
                    <div
                      key={peer._id}
                      onClick={() => { setSelectedPeer(peer); setActiveTab('chat'); }}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex flex-col gap-2 select-none ${
                        selectedPeer?._id === peer._id
                          ? 'bg-day-primary/15 border-violet-700/40 text-violet-700 dark:bg-night-primary/20 dark:border-night-primary/40 dark:text-night-primary font-bold shadow-sm'
                          : 'bg-day-bg/60 border-black/10 dark:bg-night-bg/30 dark:border-white/10 text-day-text dark:text-night-text hover:bg-black/5'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-day-primary/25 dark:bg-night-primary/30 flex items-center justify-center font-bold text-sm uppercase text-violet-700 dark:text-night-primary shrink-0">
                          {peer.name.charAt(0)}
                        </div>
                        <div className="truncate flex-1">
                          <div className="text-[15px] font-bold truncate">{peer.name}</div>
                          <div className="text-xs text-gray-600 dark:text-slate-300 truncate font-semibold">
                            {isDoctorRole ? `Patient • Skin: ${peer.skinType || 'Normal'}` : details.specialization}
                          </div>
                        </div>
                      </div>

                      {!isDoctorRole && (
                        <div className="flex items-center justify-between text-xs text-gray-600 dark:text-slate-300 border-t border-black/10 dark:border-white/10 pt-2">
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {details.experience}</span>
                          <span className="flex items-center gap-0.5 font-semibold text-day-text dark:text-night-text"><DollarSign className="w-3.5 h-3.5" /> {details.consultationFee}</span>
                          <span className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-bold"><Star className="w-3.5 h-3.5 fill-amber-500" /> {details.rating}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-20 text-sm text-gray-600 dark:text-slate-300">
                  {isDoctorRole ? 'No patients have booked yet.' : 'No matched doctors found.'}
                </div>
              )}
            </div>
          </div>

          {/* Consultation Workspace (Right 3 Columns) */}
          <div className="lg:col-span-3 p-6 sm:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[650px]">
            {selectedPeer ? (
              <>
                {/* Header & Tabs */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-black/10 dark:border-white/10 gap-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-poppins text-day-text dark:text-night-text">{selectedPeer.name}</h2>
                    <p className="text-sm text-gray-600 dark:text-slate-300">
                      {isDoctorRole ? `Patient Details • Age: ${selectedPeer.age || 'N/A'} • Gender: ${selectedPeer.gender || 'N/A'}` : 'Practitioner Consultation Profile'}
                    </p>
                  </div>

                  {/* Tabs */}
                  <div className="flex flex-wrap p-1 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/10 dark:border-white/10 self-start sm:self-auto text-sm font-bold gap-1">
                    <button
                      onClick={() => setActiveTab('chat')}
                      className={`px-3.5 py-1.5 rounded-lg transition-all ${
                        activeTab === 'chat' ? 'bg-white dark:bg-night-card shadow-sm text-violet-700 dark:text-night-primary' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'
                      }`}
                    >
                      Chat Room
                    </button>
                    {!isDoctorRole && (
                      <button
                        onClick={() => setActiveTab('book')}
                        className={`px-3.5 py-1.5 rounded-lg transition-all ${
                          activeTab === 'book' ? 'bg-white dark:bg-night-card shadow-sm text-violet-700 dark:text-night-primary' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'
                        }`}
                      >
                        Book Slot
                      </button>
                    )}
                    <button
                      onClick={() => setActiveTab('appointments')}
                      className={`px-3.5 py-1.5 rounded-lg transition-all ${
                        activeTab === 'appointments' ? 'bg-white dark:bg-night-card shadow-sm text-violet-700 dark:text-night-primary' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'
                      }`}
                    >
                      Appointments ({appointments.filter(a => isDoctorRole ? a.patientId?._id === selectedPeer._id : a.doctorId?._id === selectedPeer._id).length})
                    </button>
                    <button
                      onClick={() => setActiveTab('prescriptions')}
                      className={`px-3.5 py-1.5 rounded-lg transition-all ${
                        activeTab === 'prescriptions' ? 'bg-white dark:bg-night-card shadow-sm text-violet-700 dark:text-night-primary' : 'text-gray-600 dark:text-slate-300 hover:text-day-text dark:hover:text-night-text'
                      }`}
                    >
                      Prescriptions ({prescriptions.filter(p => isDoctorRole ? p.patientId?._id === selectedPeer._id : p.doctorId?._id === selectedPeer._id).length})
                    </button>
                  </div>
                </div>

                {/* Tab Workspace Panel */}
                <div className="flex-1 overflow-hidden py-4 flex flex-col">
                  
                  {/* Tab 1: Chat Room */}
                  {activeTab === 'chat' && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {/* Message Log */}
                      <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
                        {messages.length > 0 ? (
                          messages.map(msg => {
                            const isOwn = msg.senderId === currentUser._id;
                            const isImage = msg.text.startsWith('[IMAGE]');
                            const imageUrl = isImage ? msg.text.substring(7) : '';
                            return (
                              <div
                                key={msg._id}
                                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[75%] px-4 py-3 rounded-2xl text-[15px] font-medium leading-relaxed ${
                                    isOwn
                                      ? 'bg-day-hover text-white dark:bg-night-primary dark:text-slate-900 rounded-tr-none shadow-sm'
                                      : 'bg-day-bg dark:bg-night-bg/60 text-day-text dark:text-night-text rounded-tl-none border border-black/10 dark:border-white/10'
                                  }`}
                                >
                                  {isImage ? (
                                    <div className="space-y-1">
                                      <span className="text-xs opacity-90 block">Skin Photograph Uploaded:</span>
                                      <img src={imageUrl} alt="Skin diagnosis attachment" className="max-w-[220px] rounded-lg border border-black/10" />
                                    </div>
                                  ) : (
                                    msg.text
                                  )}
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-20 text-base text-gray-600 dark:text-slate-300">
                            No messages in this chat. Start the conversation by typing below.
                          </div>
                        )}
                        <div ref={messagesEndRef} />
                      </div>

                      {/* Chat Footer Bar */}
                      <form onSubmit={handleSendMessage} className="flex gap-2 items-center">
                        {/* File Upload Trigger (FR-11) */}
                        {!isDoctorRole && (
                          <div className="relative">
                            <input
                              type="file"
                              accept="image/*"
                              id="skinFileChat"
                              onChange={handleUploadSkinImage}
                              className="hidden"
                            />
                            <label
                              htmlFor="skinFileChat"
                              title="Upload skin photographs before consultation"
                              className="p-3.5 rounded-2xl border border-gray-300 dark:border-white/15 hover:bg-black/5 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              {attachingImage ? <Loader2 className="w-4 h-4 animate-spin text-violet-700 dark:text-night-primary" /> : <Upload className="w-4 h-4 text-violet-700 dark:text-night-primary" />}
                            </label>
                          </div>
                        )}

                        <input
                          type="text"
                          value={inputText}
                          onChange={(e) => setInputText(e.target.value)}
                          placeholder={isDoctorRole ? "Explain treatment steps..." : "Ask your doctor about routine products..."}
                          className="gt-input flex-1 py-3.5 text-[15px]"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg || !inputText.trim()}
                          className="p-3.5 rounded-2xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary text-white dark:text-slate-900 shadow hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                        {isDoctorRole && (
                          <button
                            type="button"
                            onClick={() => setShowPrescModal(true)}
                            className="px-4 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            Prescribe
                          </button>
                        )}
                      </form>
                    </div>
                  )}

                  {/* Tab 2: Book slot (Patient only) */}
                  {activeTab === 'book' && !isDoctorRole && (
                    <form onSubmit={handleBookAppointment} className="space-y-4 max-w-md mx-auto w-full pt-4">
                      {bookingStatus === 'success' && (
                        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-bold">
                          Appointment requested successfully! Redirecting...
                        </div>
                      )}
                      {bookingStatus === 'error' && (
                        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
                          Error scheduling slot. Please try another slot.
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Select Date */}
                        <div className="space-y-1.5">
                          <label className="gt-label">Choose Date</label>
                          <input
                            type="date"
                            required
                            min={new Date().toISOString().split('T')[0]}
                            value={bookDate}
                            onChange={(e) => setBookDate(e.target.value)}
                            className="gt-input py-2.5 text-[15px]"
                          />
                        </div>

                        {/* Select Time slot */}
                        <div className="space-y-1.5">
                          <label className="gt-label">Select Slot</label>
                          <select
                            value={bookTime}
                            onChange={(e) => setBookTime(e.target.value)}
                            className="gt-input py-2.5 text-[15px]"
                          >
                            {timeSlots.map(slot => (
                              <option key={slot} value={slot}>{slot}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Reason Notes */}
                      <div className="space-y-1.5">
                        <label className="gt-label">Reason / Notes</label>
                        <textarea
                          value={bookNotes}
                          onChange={(e) => setBookNotes(e.target.value)}
                          placeholder="Discuss breakouts, ingredient reactions..."
                          rows={4}
                          className="gt-input text-[15px]"
                        />
                      </div>

                      {/* Submit */}
                      <button
                        type="submit"
                        disabled={bookingStatus === 'submitting'}
                        className="w-full py-3.5 rounded-xl bg-day-hover hover:bg-violet-700 dark:bg-night-primary text-white dark:text-slate-900 text-base font-bold shadow flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {bookingStatus === 'submitting' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                        Confirm Appointment Request
                      </button>
                    </form>
                  )}

                  {/* Tab 3: Appointments List (FR-4, FR-5, FR-6, FR-7) */}
                  {activeTab === 'appointments' && (
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                      {apptNotification && (
                        <div className={`p-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2 ${
                          apptNotification.type === 'success'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                            : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300'
                        }`}>
                          {apptNotification.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                          <span>{apptNotification.message}</span>
                        </div>
                      )}
                      {/* Reschedule Drawer Panel Overlay */}
                      {reschedulingApptId && (
                        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-bold text-amber-900 dark:text-amber-200">Reschedule Consultation Schedule</span>
                            <button onClick={() => setReschedulingApptId(null)} className="text-amber-900 dark:text-amber-200"><X className="w-4 h-4" /></button>
                          </div>
                          <form onSubmit={handleRescheduleAppointment} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="date"
                              required
                              value={rescheduleDate}
                              min={new Date().toISOString().split('T')[0]}
                              onChange={(e) => setRescheduleDate(e.target.value)}
                              className="px-3 py-2 bg-white dark:bg-night-card border border-gray-300 dark:border-white/15 rounded-xl text-sm text-day-text dark:text-night-text"
                            />
                            <select
                              value={rescheduleTime}
                              onChange={(e) => setRescheduleTime(e.target.value)}
                              className="px-3 py-2 bg-white dark:bg-night-card border border-gray-300 dark:border-white/15 rounded-xl text-sm text-day-text dark:text-night-text"
                            >
                              {timeSlots.map(slot => <option key={slot} value={slot}>{slot}</option>)}
                            </select>
                            <button type="submit" className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-bold shadow-sm">
                              Confirm Reschedule
                            </button>
                          </form>
                        </div>
                      )}

                      {appointments.filter(a => isDoctorRole ? a.patientId?._id === selectedPeer._id : a.doctorId?._id === selectedPeer._id).length > 0 ? (
                        appointments
                          .filter(a => isDoctorRole ? a.patientId?._id === selectedPeer._id : a.doctorId?._id === selectedPeer._id)
                          .map(appt => (
                            <div
                              key={appt._id}
                              className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-sm"
                            >
                              <div>
                                <div className="font-bold text-base text-day-text dark:text-night-text flex items-center gap-2">
                                  <span>Slot: {new Date(appt.date).toLocaleDateString()} at {appt.time}</span>
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs uppercase font-bold ${
                                    appt.status === 'completed' ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' :
                                    appt.status === 'accepted' ? 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300' :
                                    appt.status === 'cancelled' ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300' : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  }`}>
                                    {appt.status}
                                  </span>
                                </div>
                                <p className="text-day-text dark:text-night-text mt-1">Reason: "{appt.notes || 'None'}"</p>
                                <p className="text-xs font-semibold text-gray-600 dark:text-slate-300 mt-0.5">Mode: Secure Digital Video Consultation</p>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {/* Doctor Approval Actions */}
                                {isDoctorRole && appt.status === 'pending' && (
                                  <button
                                    onClick={() => handleAcceptAppointment(appt._id)}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow"
                                  >
                                    Accept Booking
                                  </button>
                                )}
                                {isDoctorRole && appt.status === 'accepted' && (
                                  <button
                                    onClick={() => handleCompleteAppointment(appt._id)}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow"
                                  >
                                    Mark Completed
                                  </button>
                                )}

                                {/* Reschedule Slots */}
                                {appt.status !== 'cancelled' && appt.status !== 'completed' && appt.status !== 'rejected' && (
                                  <button
                                    onClick={() => { setReschedulingApptId(appt._id); setRescheduleDate(appt.date.split('T')[0]); }}
                                    className="px-3.5 py-2 bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-lg text-xs font-bold"
                                  >
                                    Reschedule
                                  </button>
                                )}

                                {/* Cancellation */}
                                {appt.status !== 'cancelled' && appt.status !== 'completed' && appt.status !== 'rejected' && (
                                  <button
                                    onClick={() => handleCancelAppointment(appt)}
                                    disabled={cancellingAppt}
                                    className="px-3.5 py-2 bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                                  >
                                    Cancel Appointment
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className="text-center py-20 text-base text-gray-600 dark:text-slate-300">
                          No appointments booked yet.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 4: Prescriptions (FR-9, FR-10) */}
                  {activeTab === 'prescriptions' && (
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                      {prescriptions.filter(p => isDoctorRole ? p.patientId?._id === selectedPeer._id : p.doctorId?._id === selectedPeer._id).length > 0 ? (
                        prescriptions
                          .filter(p => isDoctorRole ? p.patientId?._id === selectedPeer._id : p.doctorId?._id === selectedPeer._id)
                          .map(presc => (
                            <div
                              key={presc._id}
                              className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 space-y-3"
                            >
                              <div className="flex justify-between items-center pb-2 border-b border-black/10 dark:border-white/10">
                                <div className="flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-violet-700 dark:text-night-primary" />
                                  <span className="text-sm font-bold text-day-text dark:text-night-text">
                                    Prescription - {new Date(presc.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handlePrintPrescription(presc)}
                                  className="flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-night-primary hover:underline border border-day-primary/30 px-2.5 py-1 rounded bg-white dark:bg-night-card shadow-sm"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  Print / Save PDF
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                <div>
                                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-0.5">Diagnosis</strong>
                                  <p className="text-day-text dark:text-night-text font-semibold">{presc.diagnosis}</p>
                                </div>
                                <div>
                                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-0.5">Treatment Plan</strong>
                                  <p className="text-day-text dark:text-night-text font-semibold">{presc.treatment || 'No clinical products recommended.'}</p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-1">
                                <div>
                                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-0.5">Prescribed Medicines</strong>
                                  <p className="text-day-text dark:text-night-text font-semibold">{presc.medicines || 'None'}</p>
                                </div>
                                <div>
                                  <strong className="block text-xs uppercase font-bold text-gray-600 dark:text-slate-300 mb-0.5">General Advice</strong>
                                  <p className="text-day-text dark:text-night-text font-semibold">{presc.generalAdvice || 'Follow routine consistently.'}</p>
                                </div>
                              </div>

                              {/* Routine details */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm">
                                <div className="p-3 rounded-xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10">
                                  <h5 className="font-bold text-xs uppercase text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                    <Sun className="w-3.5 h-3.5 animate-spin-slow" /> Morning Recommendations
                                  </h5>
                                  <ul className="mt-1.5 space-y-1 list-disc list-inside text-sm font-medium text-day-text dark:text-night-text">
                                    {presc.morningRoutine.map((item, idx) => <li key={idx}>{item}</li>)}
                                    {presc.morningRoutine.length === 0 && <li className="list-none text-gray-600 dark:text-slate-300">No changes.</li>}
                                  </ul>
                                </div>
                                <div className="p-3 rounded-xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10">
                                  <h5 className="font-bold text-xs uppercase text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                                    <Moon className="w-3.5 h-3.5" /> Evening Recommendations
                                  </h5>
                                  <ul className="mt-1.5 space-y-1 list-disc list-inside text-sm font-medium text-day-text dark:text-night-text">
                                    {presc.eveningRoutine.map((item, idx) => <li key={idx}>{item}</li>)}
                                    {presc.eveningRoutine.length === 0 && <li className="list-none text-gray-600 dark:text-slate-300">No changes.</li>}
                                  </ul>
                                </div>
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className="text-center py-20 text-base text-gray-600 dark:text-slate-300">
                          No prescriptions issued for this patient record yet.
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <MessageSquare className="w-12 h-12 text-violet-700/60 animate-pulse" />
                <h3 className="text-xl font-bold text-day-text dark:text-night-text">Clinic Chat Room</h3>
                <p className="text-base text-gray-600 dark:text-slate-300 max-w-sm">
                  Select a practitioner or patient from the sidebar list to load consultation history and book sessions.
                </p>
              </div>
            )}
          </div>

        </div>
      )}

      {/* Appointment Notifications / Status Feed Panel (FR-8) */}
      {!loading && notifications.length > 0 && (
        <div className="p-6 rounded-3xl bg-white dark:bg-night-card border border-black/5 dark:border-white/5 space-y-4 shadow-soft">
          <h3 className="font-bold text-base uppercase tracking-wider text-day-text dark:text-night-text flex items-center gap-2">
            <BellRing className="w-4 h-4 text-violet-700 dark:text-night-primary" /> Active Clinic Notifications & Reminders
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {notifications.map(note => (
              <div key={note._id} className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 flex items-start gap-2.5 text-sm font-medium">
                <AlertCircle className="w-4 h-4 text-violet-700 dark:text-night-primary shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-day-text dark:text-night-text">{note.title}</div>
                  <p className="text-gray-600 dark:text-slate-300 mt-0.5 leading-relaxed">{note.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Write Prescription Modal (Doctor only) */}
      {showPrescModal && selectedPeer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 space-y-5 animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-lg sm:text-xl font-poppins text-day-text dark:text-night-text pb-2 border-b border-black/10 dark:border-white/10">
              Issue Medical Prescription to {selectedPeer.name}
            </h3>

            <form onSubmit={handleCreatePrescription} className="space-y-4">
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

              {/* Treatment */}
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

              {/* Routine additions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-amber-700 dark:text-amber-400">Morning Routine (comma separated)</label>
                  <input
                    type="text"
                    value={morningRecs}
                    onChange={(e) => setMorningRecs(e.target.value)}
                    placeholder="SPF 50 Sunscreen, Vitamin C Serum"
                    className="gt-input py-2 text-sm"
                  />
                  {catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setMorningRecs(prev => prev ? `${prev}, ${val}` : val);
                        e.target.value = '';
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-night-bg/60 text-xs font-bold border border-gray-300 dark:border-white/15 text-day-text dark:text-night-text focus:outline-none cursor-pointer"
                    >
                      <option value="">+ Add from Catalog</option>
                      {catalog.map(item => (
                        <option key={item._id} value={item.name}>{item.name} ({item.brand})</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-indigo-700 dark:text-indigo-400">Evening Routine (comma separated)</label>
                  <input
                    type="text"
                    value={eveningRecs}
                    onChange={(e) => setEveningRecs(e.target.value)}
                    placeholder="Salicylic Acid Wash, Niacinamide"
                    className="gt-input py-2 text-sm"
                  />
                  {catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setEveningRecs(prev => prev ? `${prev}, ${val}` : val);
                        e.target.value = '';
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-night-bg/60 text-xs font-bold border border-gray-300 dark:border-white/15 text-day-text dark:text-night-text focus:outline-none cursor-pointer"
                    >
                      <option value="">+ Add from Catalog</option>
                      {catalog.map(item => (
                        <option key={item._id} value={item.name}>{item.name} ({item.brand})</option>
                      ))}
                    </select>
                  )}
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
                    className="gt-input py-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="gt-label">General Advice</label>
                  <input
                    type="text"
                    value={generalAdvice}
                    onChange={(e) => setGeneralAdvice(e.target.value)}
                    placeholder="E.g. Drink 3L water, avoid sun exposure..."
                    className="gt-input py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Doctor Notes */}
              <div className="space-y-1">
                <label className="gt-label">Doctor Notes & Directions</label>
                <textarea
                  value={prescNotes}
                  onChange={(e) => setPrescNotes(e.target.value)}
                  placeholder="Avoid physical scrubs. Limit dairy intake for 2 weeks."
                  rows={3}
                  className="gt-input py-2.5 text-sm"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowPrescModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 text-[15px] font-bold text-day-text dark:text-night-text hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPresc}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[15px] font-bold shadow-sm"
                >
                  {savingPresc ? 'Issuing...' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CancelAppointmentModal
        isOpen={!!cancelTargetAppt}
        appointment={cancelTargetAppt}
        loading={cancellingAppt}
        onConfirm={confirmCancelAppointment}
        onClose={() => !cancellingAppt && setCancelTargetAppt(null)}
      />

    </div>
  );
}
