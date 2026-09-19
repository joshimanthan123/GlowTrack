import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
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
  const handleCancelAppointment = async (apptId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await appointmentService.updateAppointment(apptId, { status: 'cancelled' });
      // Refresh list
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
    } catch (err) {
      console.error('Error cancelling appointment:', err);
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
          <h1 className="text-3xl font-extrabold font-poppins text-day-text dark:text-night-text tracking-tight flex items-center gap-2">
            <Stethoscope className="w-8 h-8 text-day-primary" /> Clinical Consultation
          </h1>
          <p className="text-sm text-day-text/60 dark:text-night-text/60 mt-1">Connect with practitioners, manage appointments, and read prescriptions</p>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-day-text/50 font-medium">Assembling clinic logs...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Peer List Sidebar (Left Column) - FR-1 & FR-2 */}
          <div className="lg:col-span-1 p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-[650px] space-y-4">
            <h3 className="font-bold text-sm uppercase tracking-wider text-day-text/60 dark:text-night-text/60 pb-2 border-b border-black/5 flex items-center gap-2">
              <User className="w-4 h-4" /> {isDoctorRole ? 'Active Patients' : 'Skincare Doctors'}
            </h3>

            {/* FR-2 Search & Filter Inputs */}
            {!isDoctorRole && (
              <div className="space-y-2 pb-2 border-b border-black/5">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-day-text/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search doctor name..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-[11px] font-semibold"
                  />
                </div>

                {/* Specialization Filter */}
                <div className="grid grid-cols-2 gap-1 text-[10px]">
                  <select
                    value={filterSpecialization}
                    onChange={(e) => setFilterSpecialization(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none font-bold"
                  >
                    <option value="All">All Specs</option>
                    <option value="Dermatologist">Dermatologist</option>
                    <option value="Cosmetologist">Cosmetologist</option>
                    <option value="Aesthetician">Aesthetician</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none font-bold"
                  >
                    <option value="rating">Top Rated</option>
                    <option value="fee">Lowest Fee</option>
                  </select>
                </div>
              </div>
            )}

            {/* Peers List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredPeers.length > 0 ? (
                filteredPeers.map(peer => {
                  const details = getDoctorDetails(peer);
                  return (
                    <div
                      key={peer._id}
                      onClick={() => { setSelectedPeer(peer); setActiveTab('chat'); }}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex flex-col gap-1.5 select-none ${
                        selectedPeer?._id === peer._id
                          ? 'bg-day-primary/10 border-day-primary/30 text-day-primary dark:bg-night-primary/20 dark:border-night-primary/30 dark:text-night-primary font-bold shadow-sm'
                          : 'bg-day-bg/40 border-black/5 dark:bg-night-bg/30 dark:border-white/5 text-day-text/80 dark:text-night-text/80 hover:bg-black/5'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-day-primary/25 dark:bg-night-primary/30 flex items-center justify-center font-bold text-xs uppercase text-day-primary dark:text-night-primary">
                          {peer.name.charAt(0)}
                        </div>
                        <div className="truncate text-xs flex-1">
                          <div className="font-bold truncate">{peer.name}</div>
                          <div className="opacity-70 truncate text-[10px] font-semibold">
                            {isDoctorRole ? `Patient • Skin: ${peer.skinType || 'Normal'}` : details.specialization}
                          </div>
                        </div>
                      </div>

                      {!isDoctorRole && (
                        <div className="flex items-center justify-between text-[10px] opacity-70 border-t border-black/5 pt-1.5">
                          <span className="flex items-center gap-0.5"><Clock className="w-3 h-3" /> {details.experience}</span>
                          <span className="flex items-center gap-0.5"><DollarSign className="w-3 h-3" /> {details.consultationFee}</span>
                          <span className="flex items-center gap-0.5 text-amber-500 font-bold"><Star className="w-3 h-3 fill-amber-500" /> {details.rating}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-20 text-xs text-day-text/50">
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-black/5 dark:border-white/5 gap-3">
                  <div>
                    <h2 className="text-lg font-bold font-poppins text-day-text dark:text-night-text">{selectedPeer.name}</h2>
                    <p className="text-xs text-day-text/50 dark:text-night-text/50">
                      {isDoctorRole ? `Patient Details • Age: ${selectedPeer.age || 'N/A'} • Gender: ${selectedPeer.gender || 'N/A'}` : 'Practitioner Consultation Profile'}
                    </p>
                  </div>

                  {/* Tabs */}
                  <div className="flex p-1 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 self-start sm:self-auto text-[10px] font-bold">
                    <button
                      onClick={() => setActiveTab('chat')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'chat' ? 'bg-white dark:bg-night-card shadow-sm text-day-primary dark:text-night-primary' : 'text-day-text/50 dark:text-night-text/50'
                      }`}
                    >
                      Chat Room
                    </button>
                    {!isDoctorRole && (
                      <button
                        onClick={() => setActiveTab('book')}
                        className={`px-3 py-1.5 rounded-lg transition-all ${
                          activeTab === 'book' ? 'bg-white dark:bg-night-card shadow-sm text-day-primary dark:text-night-primary' : 'text-day-text/50 dark:text-night-text/50'
                        }`}
                      >
                        Book Slot
                      </button>
                    )}
                    <button
                      onClick={() => setActiveTab('appointments')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'appointments' ? 'bg-white dark:bg-night-card shadow-sm text-day-primary dark:text-night-primary' : 'text-day-text/50 dark:text-night-text/50'
                      }`}
                    >
                      Appointments ({appointments.filter(a => isDoctorRole ? a.patientId?._id === selectedPeer._id : a.doctorId?._id === selectedPeer._id).length})
                    </button>
                    <button
                      onClick={() => setActiveTab('prescriptions')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        activeTab === 'prescriptions' ? 'bg-white dark:bg-night-card shadow-sm text-day-primary dark:text-night-primary' : 'text-day-text/50 dark:text-night-text/50'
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
                                  className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-xs font-medium leading-relaxed ${
                                    isOwn
                                      ? 'bg-day-primary text-white rounded-tr-none shadow-sm'
                                      : 'bg-day-bg dark:bg-night-bg/60 text-day-text dark:text-night-text rounded-tl-none border border-black/5'
                                  }`}
                                >
                                  {isImage ? (
                                    <div className="space-y-1">
                                      <span className="text-[10px] opacity-60 block">Skin Photograph Uploaded:</span>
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
                          <div className="text-center py-20 text-xs text-day-text/40">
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
                              className="p-3.5 rounded-2xl border border-black/10 hover:bg-black/5 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              {attachingImage ? <Loader2 className="w-4 h-4 animate-spin text-day-primary" /> : <Upload className="w-4 h-4 text-day-primary" />}
                            </label>
                          </div>
                        )}

                        <input
                          type="text"
                          value={inputText}
                          onChange={(e) => setInputText(e.target.value)}
                          placeholder={isDoctorRole ? "Explain treatment steps..." : "Ask your doctor about routine products..."}
                          className="flex-1 px-4 py-3.5 rounded-2xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg || !inputText.trim()}
                          className="p-3.5 rounded-2xl bg-day-primary hover:bg-day-hover dark:bg-night-primary text-white shadow hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                        {isDoctorRole && (
                          <button
                            type="button"
                            onClick={() => setShowPrescModal(true)}
                            className="px-4 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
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
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-bold">
                          Appointment requested successfully! Redirecting...
                        </div>
                      )}
                      {bookingStatus === 'error' && (
                        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold">
                          Error scheduling slot. Please try another slot.
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Select Date */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Choose Date</label>
                          <input
                            type="date"
                            required
                            min={new Date().toISOString().split('T')[0]}
                            value={bookDate}
                            onChange={(e) => setBookDate(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-medium"
                          />
                        </div>

                        {/* Select Time slot */}
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Select Slot</label>
                          <select
                            value={bookTime}
                            onChange={(e) => setBookTime(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-medium"
                          >
                            {timeSlots.map(slot => (
                              <option key={slot} value={slot}>{slot}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Reason Notes */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/60">Reason / Notes</label>
                        <textarea
                          value={bookNotes}
                          onChange={(e) => setBookNotes(e.target.value)}
                          placeholder="Discuss breakouts, ingredient reactions..."
                          rows={4}
                          className="w-full px-3 py-2.5 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-medium"
                        />
                      </div>

                      {/* Submit */}
                      <button
                        type="submit"
                        disabled={bookingStatus === 'submitting'}
                        className="w-full py-3.5 rounded-xl bg-day-primary hover:bg-day-hover dark:bg-night-primary text-white text-xs font-bold shadow flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {bookingStatus === 'submitting' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                        Confirm Appointment Request
                      </button>
                    </form>
                  )}

                  {/* Tab 3: Appointments List (FR-4, FR-5, FR-6, FR-7) */}
                  {activeTab === 'appointments' && (
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                      {/* Reschedule Drawer Panel Overlay */}
                      {reschedulingApptId && (
                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-amber-800 dark:text-amber-300">Reschedule Consultation Schedule</span>
                            <button onClick={() => setReschedulingApptId(null)} className="text-amber-800"><X className="w-4 h-4" /></button>
                          </div>
                          <form onSubmit={handleRescheduleAppointment} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="date"
                              required
                              value={rescheduleDate}
                              min={new Date().toISOString().split('T')[0]}
                              onChange={(e) => setRescheduleDate(e.target.value)}
                              className="px-3 py-2 bg-white dark:bg-night-card border rounded-xl text-xs"
                            />
                            <select
                              value={rescheduleTime}
                              onChange={(e) => setRescheduleTime(e.target.value)}
                              className="px-3 py-2 bg-white dark:bg-night-card border rounded-xl text-xs"
                            >
                              {timeSlots.map(slot => <option key={slot} value={slot}>{slot}</option>)}
                            </select>
                            <button type="submit" className="px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold shadow-sm">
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
                              className="p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs"
                            >
                              <div>
                                <div className="font-bold flex items-center gap-2">
                                  <span>Slot: {new Date(appt.date).toLocaleDateString()} at {appt.time}</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[9px] uppercase font-bold ${
                                    appt.status === 'completed' ? 'bg-emerald-500/10 text-emerald-600' :
                                    appt.status === 'accepted' ? 'bg-indigo-500/10 text-indigo-600' :
                                    appt.status === 'cancelled' ? 'bg-rose-500/10 text-rose-600' : 'bg-amber-500/10 text-amber-600'
                                  }`}>
                                    {appt.status}
                                  </span>
                                </div>
                                <p className="text-day-text/50 dark:text-night-text/50 mt-1">Reason: "{appt.notes || 'None'}"</p>
                                <p className="text-[10px] font-semibold text-day-text/40 mt-0.5">Mode: Secure Digital Video Consultation</p>
                              </div>

                              <div className="flex gap-2">
                                {/* Doctor Approval Actions */}
                                {isDoctorRole && appt.status === 'pending' && (
                                  <button
                                    onClick={() => handleAcceptAppointment(appt._id)}
                                    className="px-3 py-1.5 bg-indigo-500 text-white rounded-lg text-[10px] font-bold shadow"
                                  >
                                    Accept Booking
                                  </button>
                                )}
                                {isDoctorRole && appt.status === 'accepted' && (
                                  <button
                                    onClick={() => handleCompleteAppointment(appt._id)}
                                    className="px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-[10px] font-bold shadow"
                                  >
                                    Mark Completed
                                  </button>
                                )}

                                {/* Reschedule Slots */}
                                {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                                  <button
                                    onClick={() => { setReschedulingApptId(appt._id); setRescheduleDate(appt.date.split('T')[0]); }}
                                    className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-600 rounded-lg text-[10px] font-bold"
                                  >
                                    Reschedule
                                  </button>
                                )}

                                {/* Cancellation */}
                                {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                                  <button
                                    onClick={() => handleCancelAppointment(appt._id)}
                                    className="px-3 py-1.5 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg text-[10px] font-bold"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className="text-center py-20 text-xs text-day-text/40">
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
                              className="p-4 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 space-y-3"
                            >
                              <div className="flex justify-between items-center pb-2 border-b border-black/5">
                                <div className="flex items-center gap-2">
                                  <FileText className="w-4 h-4 text-day-primary" />
                                  <span className="text-xs font-bold">
                                    Prescription - {new Date(presc.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handlePrintPrescription(presc)}
                                  className="flex items-center gap-1 text-[10px] font-bold text-day-primary dark:text-night-primary hover:underline border border-day-primary/20 px-2 py-1 rounded bg-white dark:bg-night-card shadow-sm"
                                >
                                  <Printer className="w-3 h-3" />
                                  Print / Save PDF
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div>
                                  <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">Diagnosis</strong>
                                  <p className="text-day-text/80 font-medium">{presc.diagnosis}</p>
                                </div>
                                <div>
                                  <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">Treatment Plan</strong>
                                  <p className="text-day-text/80 font-medium">{presc.treatment || 'No clinical products recommended.'}</p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                                <div>
                                  <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">Prescribed Medicines</strong>
                                  <p className="text-day-text/80 font-medium">{presc.medicines || 'None'}</p>
                                </div>
                                <div>
                                  <strong className="block text-[10px] uppercase font-bold text-day-text/50 mb-0.5">General Advice</strong>
                                  <p className="text-day-text/80 font-medium">{presc.generalAdvice || 'Follow routine consistently.'}</p>
                                </div>
                              </div>

                              {/* Routine details */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                                <div className="p-2.5 rounded-xl bg-white dark:bg-night-card border border-black/5">
                                  <h5 className="font-bold text-[10px] uppercase text-amber-500 flex items-center gap-1">
                                    <Sun className="w-3 h-3 animate-spin-slow" /> Morning Recommendations
                                  </h5>
                                  <ul className="mt-1 space-y-1 list-disc list-inside text-[11px] font-medium text-day-text/75">
                                    {presc.morningRoutine.map((item, idx) => <li key={idx}>{item}</li>)}
                                    {presc.morningRoutine.length === 0 && <li className="list-none text-day-text/40">No changes.</li>}
                                  </ul>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-night-card border border-black/5">
                                  <h5 className="font-bold text-[10px] uppercase text-indigo-500 flex items-center gap-1">
                                    <Moon className="w-3 h-3" /> Evening Recommendations
                                  </h5>
                                  <ul className="mt-1 space-y-1 list-disc list-inside text-[11px] font-medium text-day-text/75">
                                    {presc.eveningRoutine.map((item, idx) => <li key={idx}>{item}</li>)}
                                    {presc.eveningRoutine.length === 0 && <li className="list-none text-day-text/40">No changes.</li>}
                                  </ul>
                                </div>
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className="text-center py-20 text-xs text-day-text/40">
                          No prescriptions issued for this patient record yet.
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <MessageSquare className="w-12 h-12 text-day-primary/40 animate-pulse" />
                <h3 className="text-lg font-bold text-day-text dark:text-night-text">Clinic Chat Room</h3>
                <p className="text-sm text-day-text/50 max-w-sm">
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
          <h3 className="font-bold text-sm uppercase tracking-wider text-day-text/60 dark:text-night-text/60 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-day-primary" /> Active Clinic Notifications & Reminders
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {notifications.map(note => (
              <div key={note._id} className="p-3.5 rounded-2xl bg-day-bg/40 dark:bg-night-bg/30 border border-black/5 flex items-start gap-2.5 text-[11px] font-medium">
                <AlertCircle className="w-4 h-4 text-day-primary shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-day-text">{note.title}</div>
                  <p className="text-day-text/60 mt-0.5 leading-relaxed">{note.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Write Prescription Modal (Doctor only) */}
      {showPrescModal && selectedPeer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-night-card shadow-2xl p-6 sm:p-8 border border-black/5 space-y-5 animate-fade-in-up">
            <h3 className="font-bold text-lg font-poppins text-day-text dark:text-night-text pb-2 border-b border-black/5">
              Issue Medical Prescription to {selectedPeer.name}
            </h3>

            <form onSubmit={handleCreatePrescription} className="space-y-4">
              {/* Diagnosis */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/75">Clinical Diagnosis *</label>
                <input
                  type="text"
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Mild Acne Vulgaris, localized redness..."
                  className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                />
              </div>

              {/* Treatment */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/75">Treatment Protocol</label>
                <input
                  type="text"
                  value={treatment}
                  onChange={(e) => setTreatment(e.target.value)}
                  placeholder="Apply Clindamycin gel, Hydrating toner..."
                  className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                />
              </div>

              {/* Routine additions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-amber-500">Morning Routine (add items, comma separated)</label>
                  <input
                    type="text"
                    value={morningRecs}
                    onChange={(e) => setMorningRecs(e.target.value)}
                    placeholder="SPF 50 Sunscreen, Vitamin C Serum"
                    className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                  />
                  {catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setMorningRecs(prev => prev ? `${prev}, ${val}` : val);
                        e.target.value = '';
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-day-bg text-[10px] font-bold border border-black/5 focus:outline-none cursor-pointer"
                    >
                      <option value="">+ Add from Catalog</option>
                      {catalog.map(item => (
                        <option key={item._id} value={item.name}>{item.name} ({item.brand})</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Evening Routine (add items, comma separated)</label>
                  <input
                    type="text"
                    value={eveningRecs}
                    onChange={(e) => setEveningRecs(e.target.value)}
                    placeholder="Salicylic Acid Wash, Niacinamide"
                    className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                  />
                  {catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setEveningRecs(prev => prev ? `${prev}, ${val}` : val);
                        e.target.value = '';
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-day-bg text-[10px] font-bold border border-black/5 focus:outline-none cursor-pointer"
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
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/75">Prescribed Medicines</label>
                  <input
                    type="text"
                    value={medicines}
                    onChange={(e) => setMedicines(e.target.value)}
                    placeholder="E.g. Cetirizine 10mg once daily..."
                    className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/75">General Advice</label>
                  <input
                    type="text"
                    value={generalAdvice}
                    onChange={(e) => setGeneralAdvice(e.target.value)}
                    placeholder="E.g. Drink 3L water, avoid sun exposure..."
                    className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Doctor Notes */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-day-text/75">Doctor Notes & Directions</label>
                <textarea
                  value={prescNotes}
                  onChange={(e) => setPrescNotes(e.target.value)}
                  placeholder="Avoid physical scrubs. Limit dairy intake for 2 weeks."
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl bg-day-bg dark:bg-night-bg/60 border border-black/5 focus:outline-none text-xs font-medium"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowPrescModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-black/5 text-xs font-bold hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPresc}
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 text-white text-xs font-bold shadow-sm"
                >
                  {savingPresc ? 'Issuing...' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
