import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import CancelAppointmentModal from '../components/CancelAppointmentModal';
import { 
  appointmentService, 
  messageService, 
  prescriptionService, 
  authService,
  productService,
  notificationService,
  pharmacyService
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
const CLINIC_TIMEZONE = 'Asia/Kolkata';

const getClinicNow = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date());
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    minutesSinceMidnight: hour * 60 + minute
  };
};

const getClinicTodayDateStr = () => getClinicNow().dateStr;

const parseSlotMinutes = (slot) => {
  const m = String(slot || '').trim().toUpperCase().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3] === 'AM' && h === 12) h = 0;
  if (m[3] === 'PM' && h !== 12) h += 12;
  return h * 60 + min;
};

const isSlotPastInClinicTz = (dateStr, slot) => {
  if (!dateStr || !slot) return false;
  const now = getClinicNow();
  if (dateStr < now.dateStr) return true;
  if (dateStr > now.dateStr) return false;
  const slotMins = parseSlotMinutes(slot);
  return slotMins !== null ? slotMins <= now.minutesSinceMidnight : false;
};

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
  const [pharmacyBills, setPharmacyBills] = useState([]);
  
  // Selection & Tabs
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    return ['chat', 'book', 'appointments', 'prescriptions'].includes(t) ? t : 'chat';
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    if (['chat', 'book', 'appointments', 'prescriptions'].includes(t)) {
      setActiveTab(t);
    }
  }, [location.search]);

  // Filter & Search State (FR-2)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSpecialization, setFilterSpecialization] = useState('All');
  const [sortBy, setSortBy] = useState('rating'); // rating, fee

  // Booking Form State
  const [bookDate, setBookDate] = useState(() => getClinicTodayDateStr());
  const [bookTime, setBookTime] = useState(timeSlots[0]);
  const [consultationType, setConsultationType] = useState('Video Consultation');
  const [bookNotes, setBookNotes] = useState('');
  const [bookingStatus, setBookingStatus] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookedSlots, setBookedSlots] = useState([]);
  const [pastSlots, setPastSlots] = useState([]);
  const [lastBookedAppt, setLastBookedAppt] = useState(null);
  const [doctorSlots, setDoctorSlots] = useState(timeSlots);
  const [isDoctorAvailableOnDate, setIsDoctorAvailableOnDate] = useState(true);
  const [unavailableReason, setUnavailableReason] = useState('');
  const [serverFee, setServerFee] = useState(null);

  // Payment & Receipt State
  const [payingApptId, setPayingApptId] = useState('');
  const [paymentModal, setPaymentModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);
  const [pharmacyReceiptModal, setPharmacyReceiptModal] = useState(null);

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
    const fee = 40 + (nameCode % 5) * 10; // ₹40 to ₹80
    const rating = (4.5 + (nameCode % 5) * 0.1).toFixed(1); // 4.5 to 4.9 stars
    
    return {
      specialization: spec,
      license: lic,
      experience: `${exp} Years`,
      consultationFee: `₹${fee}`,
      consultationFeeVal: fee,
      rating,
      slots: timeSlots
    };
  };

  const loadInitialData = async () => {
    try {
      setLoading(true);
      if (!isDoctorRole) {
        pharmacyService.getBills().then((b) => setPharmacyBills(Array.isArray(b) ? b : [])).catch(() => {});
      }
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

  const refreshDoctorSlots = async (doctorId, dateStr, doctorName) => {
    if (!doctorId || !dateStr) return;
    try {
      const res = await appointmentService.getBookedSlots(doctorId, dateStr);
      const booked = res.bookedSlots || [];
      const slots = res.availableSlots?.length ? res.availableSlots : timeSlots;
      const serverPast = Array.isArray(res.pastSlots) ? res.pastSlots : [];
      const combinedPast = slots.filter((s) => serverPast.includes(s) || isSlotPastInClinicTz(dateStr, s));
      const openFuture = slots.filter((s) => !booked.includes(s) && !combinedPast.includes(s));

      setBookedSlots(booked);
      setPastSlots(combinedPast);
      setDoctorSlots(slots);
      setIsDoctorAvailableOnDate(res.isAvailableOnDate !== false && openFuture.length > 0);

      if (res.isPastDate) {
        setUnavailableReason('Cannot book an appointment in the past. Please choose today or a future date.');
        setBookTime('');
      } else if (res.isAvailableOnDate === false) {
        setUnavailableReason(`Dr. ${doctorName} is not available on ${res.weekday || 'this day'}.`);
        setBookTime('');
      } else if (openFuture.length === 0) {
        setUnavailableReason('All slots for this date have passed or are already booked. Please select another date.');
        setBookTime('');
      } else {
        setUnavailableReason('');
        if (!openFuture.includes(bookTime)) {
          setBookTime(openFuture[0]);
        }
      }
      if (res.consultationFee !== undefined) setServerFee(res.consultationFee);
    } catch {
      const fallbackPast = timeSlots.filter((s) => isSlotPastInClinicTz(dateStr, s));
      const openFallback = timeSlots.filter((s) => !fallbackPast.includes(s));
      setBookedSlots([]);
      setPastSlots(fallbackPast);
      setDoctorSlots(timeSlots);
      setIsDoctorAvailableOnDate(openFallback.length > 0);
      setUnavailableReason(openFallback.length === 0 ? 'All slots for today have passed. Please select a future date.' : '');
      if (openFallback.length > 0 && !openFallback.includes(bookTime)) {
        setBookTime(openFallback[0]);
      } else if (openFallback.length === 0) {
        setBookTime('');
      }
    }
  };

  useEffect(() => {
    if (!isDoctorRole && selectedPeer?._id && bookDate) {
      refreshDoctorSlots(selectedPeer._id, bookDate, selectedPeer.name);
    } else {
      setBookedSlots([]);
      setPastSlots([]);
      setDoctorSlots(timeSlots);
      setIsDoctorAvailableOnDate(true);
      setUnavailableReason('');
    }
  }, [selectedPeer?._id, bookDate, isDoctorRole]);

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (bookingStatus === 'submitting') return;

    const clinicToday = getClinicTodayDateStr();
    if (!selectedPeer || !bookDate || !bookTime || !bookNotes.trim()) {
      setBookingError('Please select a date, an available future time slot, and enter your consultation reason.');
      return setBookingStatus('error');
    }
    if (bookDate < clinicToday || isSlotPastInClinicTz(bookDate, bookTime)) {
      setBookingError('Cannot book an appointment for a past date or time slot. Please choose a future slot.');
      refreshDoctorSlots(selectedPeer._id, bookDate, selectedPeer.name);
      return setBookingStatus('error');
    }

    setBookingStatus('submitting');
    setBookingError('');
    setLastBookedAppt(null);
    try {
      const created = await appointmentService.bookAppointment({
        doctorId: selectedPeer._id,
        date: bookDate,
        time: bookTime,
        consultationType,
        reason: bookNotes.trim(),
        notes: bookNotes.trim()
      });
      setBookingStatus('success');
      setLastBookedAppt(created);
      setBookNotes('');
      setAppointments((prev) => [created, ...prev]);
      setBookedSlots((prev) => (prev.includes(bookTime) ? prev : [...prev, bookTime]));
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));

      // Sync appointments & open slots in the background without delaying confirmation UI
      Promise.all([
        appointmentService.getAppointments().then((apptList) => setAppointments(apptList)),
        refreshDoctorSlots(selectedPeer._id, bookDate, selectedPeer.name)
      ]).catch(() => {});
    } catch (error) {
      console.error('Booking error:', error);
      setBookingError(error.message || 'Error scheduling slot. Please try another slot.');
      setBookingStatus('error');
      await refreshDoctorSlots(selectedPeer._id, bookDate, selectedPeer.name);
    }
  };

  const handlePayNow = async (appt) => {
    setPayingApptId(appt._id);
    setApptNotification(null);
    try {
      const gatewayOrder = await appointmentService.createPaymentOrder(appt._id);
      if (gatewayOrder.gateway === 'razorpay' && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: gatewayOrder.keyId,
          amount: Math.round(gatewayOrder.amount * 100),
          currency: gatewayOrder.currency || 'INR',
          name: 'GlowTrack Dermatology',
          description: `Consultation with Dr. ${gatewayOrder.doctorName}`,
          order_id: gatewayOrder.gatewayOrderId,
          handler: async (response) => {
            await appointmentService.verifyPayment(appt._id, {
              gatewayOrderId: response.razorpay_order_id,
              gatewayPaymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature
            });
            const apptList = await appointmentService.getAppointments();
            setAppointments(apptList);
            window.dispatchEvent(new Event('glowtrack_notifications_updated'));
            setApptNotification({ type: 'success', message: 'Payment verified! Appointment is now CONFIRMED.' });
          },
          theme: { color: '#2563EB' }
        });
        rzp.on('payment.failed', async (resp) => {
          await appointmentService.recordPaymentFailure(appt._id, gatewayOrder.gatewayOrderId, resp.error?.description || 'Payment failed');
          const apptList = await appointmentService.getAppointments();
          setAppointments(apptList);
          setApptNotification({ type: 'error', message: 'Payment failed. You can retry payment anytime.' });
        });
        rzp.open();
      } else {
        setPaymentModal({ appointment: appt, gatewayOrder });
      }
    } catch (err) {
      setApptNotification({ type: 'error', message: err.message || 'Unable to initiate payment' });
    } finally {
      setPayingApptId('');
    }
  };

  const handleAuthorizeSandboxPayment = async () => {
    if (!paymentModal) return;
    const { appointment, gatewayOrder } = paymentModal;
    setPayingApptId(appointment._id);
    try {
      const signed = await appointmentService.authorizeSandboxPayment(appointment._id, gatewayOrder.gatewayOrderId);
      await appointmentService.verifyPayment(appointment._id, signed);
      setPaymentModal(null);
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
      setApptNotification({ type: 'success', message: 'Payment verified! Appointment is now CONFIRMED.' });
    } catch (err) {
      setApptNotification({ type: 'error', message: err.message || 'Payment verification failed' });
    } finally {
      setPayingApptId('');
    }
  };

  const handleSimulatePaymentFailure = async () => {
    if (!paymentModal) return;
    const { appointment, gatewayOrder } = paymentModal;
    setPayingApptId(appointment._id);
    try {
      await appointmentService.recordPaymentFailure(appointment._id, gatewayOrder.gatewayOrderId, 'Payment declined in sandbox');
      setPaymentModal(null);
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
      setApptNotification({ type: 'error', message: 'Payment failed. Your slot remains APPROVED — click Retry Payment to try again.' });
    } catch (err) {
      setApptNotification({ type: 'error', message: err.message || 'Failed to record payment failure' });
    } finally {
      setPayingApptId('');
    }
  };

  const handleViewReceipt = async (apptId) => {
    try {
      const receipt = await appointmentService.getReceipt(apptId);
      setReceiptModal(receipt);
    } catch (err) {
      setApptNotification({ type: 'error', message: err.message || 'Receipt unavailable' });
    }
  };

  const handlePayAtClinic = async (appt) => {
    setPayingApptId(appt._id);
    setApptNotification(null);
    try {
      await appointmentService.selectPayAtClinic(appt._id);
      const apptList = await appointmentService.getAppointments();
      setAppointments(apptList);
      window.dispatchEvent(new Event('glowtrack_notifications_updated'));
      setApptNotification({
        type: 'success',
        message: `Appointment CONFIRMED with Pay at Clinic! Please pay ₹${(appt.consultationFee ?? 50).toFixed(2)} at the reception desk during your visit.`
      });
    } catch (err) {
      setApptNotification({ type: 'error', message: err.message || 'Unable to select Pay at Clinic' });
    } finally {
      setPayingApptId('');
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
          <div className="lg:col-span-1 p-4 sm:p-5 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col h-auto lg:min-h-[650px] space-y-4">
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
            <div className="flex-1 space-y-3 pr-1">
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
                          <span className="flex items-center gap-0.5 font-semibold text-day-text dark:text-night-text">{details.consultationFee}</span>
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
          <div className="lg:col-span-3 p-4 sm:p-6 lg:p-8 rounded-3xl bg-white dark:bg-night-card shadow-soft border border-black/5 dark:border-white/5 flex flex-col min-h-[420px] lg:min-h-[650px]">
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
                <div className={`flex-1 py-4 flex flex-col ${activeTab === 'chat' ? 'overflow-hidden' : 'overflow-visible'}`}>
                  
                  {/* Tab 1: Chat Room */}
                  {activeTab === 'chat' && (
                    <div className="flex-1 flex flex-col h-[380px] sm:h-[460px] lg:h-[500px] overflow-hidden">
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
                    <form onSubmit={handleBookAppointment} className="space-y-4 max-w-xl mx-auto w-full pt-2 pb-4">
                      {bookingStatus === 'success' && (
                        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm space-y-2">
                          <div className="font-bold flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            Appointment request submitted (PENDING doctor approval).
                          </div>
                          {lastBookedAppt && (
                            <div className="text-xs space-y-0.5 text-emerald-900 dark:text-emerald-200">
                              <p><strong>Doctor:</strong> Dr. {selectedPeer.name}</p>
                              <p><strong>Date &amp; Time:</strong> {lastBookedAppt.date} at {lastBookedAppt.time} ({lastBookedAppt.consultationType})</p>
                              <p><strong>Fee:</strong> ₹{Number(lastBookedAppt.consultationFee ?? serverFee ?? 50).toFixed(2)} (Payable after approval)</p>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveTab('appointments')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                          >
                            View My Appointments
                          </button>
                        </div>
                      )}
                      {bookingStatus === 'error' && (
                        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-bold">
                          {bookingError || 'Error scheduling slot. Please try another slot.'}
                        </div>
                      )}

                      <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-xs font-semibold text-blue-800 dark:text-blue-200">
                        Consultation Fee: <strong>₹{Number(serverFee ?? getDoctorDetails(selectedPeer).consultationFeeVal).toFixed(2)}</strong> — Payable only after Dr. {selectedPeer.name} approves your request.
                      </div>

                      {unavailableReason && (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-xs font-bold text-amber-800 dark:text-amber-300">
                          {unavailableReason}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="gt-label">1. Consultation Type</label>
                        <select
                          value={consultationType}
                          onChange={(e) => setConsultationType(e.target.value)}
                          className="gt-input py-2.5 text-[15px]"
                        >
                          <option value="Video Consultation">Video Consultation</option>
                          <option value="In-Clinic Visit">In-Clinic Visit</option>
                          <option value="Audio / Chat Consultation">Audio / Chat Consultation</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Select Date */}
                        <div className="space-y-1.5">
                          <label className="gt-label">2. Choose Date</label>
                          <input
                            type="date"
                            required
                            min={getClinicTodayDateStr()}
                            value={bookDate}
                            onChange={(e) => setBookDate(e.target.value)}
                            className="gt-input py-2.5 text-[15px]"
                          />
                        </div>

                        {/* Select Time slot */}
                        <div className="space-y-1.5">
                          <label className="gt-label">3. Select Available Slot (IST)</label>
                          <select
                            value={bookTime}
                            required
                            disabled={!isDoctorAvailableOnDate}
                            onChange={(e) => setBookTime(e.target.value)}
                            className="gt-input py-2.5 text-[15px]"
                          >
                            {!isDoctorAvailableOnDate && <option value="">No available future slots</option>}
                            {doctorSlots.map(slot => {
                              const isTaken = bookedSlots.includes(slot);
                              const isPast = pastSlots.includes(slot) || isSlotPastInClinicTz(bookDate, slot);
                              const isDisabled = isTaken || isPast;
                              return (
                                <option key={slot} value={slot} disabled={isDisabled}>
                                  {slot}{isTaken ? ' (Booked)' : isPast ? ' (Passed)' : ''}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>

                      {/* Reason Notes */}
                      <div className="space-y-1.5">
                        <label className="gt-label">4. Reason for Consultation *</label>
                        <textarea
                          required
                          value={bookNotes}
                          onChange={(e) => setBookNotes(e.target.value)}
                          placeholder="Discuss breakouts, ingredient reactions..."
                          rows={3}
                          className="gt-input text-[15px]"
                        />
                      </div>

                      {/* Review Summary */}
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-night-bg/60 border border-black/10 dark:border-white/10 text-xs text-gray-700 dark:text-slate-300 space-y-1">
                        <div className="font-bold text-day-text dark:text-night-text">Booking Summary</div>
                        <div>Doctor: <strong>Dr. {selectedPeer.name}</strong> &bull; {consultationType}</div>
                        <div>Schedule: <strong>{bookDate || '—'}</strong> at <strong>{bookTime || 'No slot selected'}</strong></div>
                      </div>

                      {/* Submit */}
                      <button
                        type="submit"
                        disabled={
                          bookingStatus === 'submitting' ||
                          !isDoctorAvailableOnDate ||
                          !bookTime ||
                          bookedSlots.includes(bookTime) ||
                          pastSlots.includes(bookTime) ||
                          isSlotPastInClinicTz(bookDate, bookTime)
                        }
                        className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-base font-bold shadow flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {bookingStatus === 'submitting' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                        {bookingStatus === 'submitting' ? 'Submitting Request...' : 'Submit Appointment'}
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
                              min={getClinicTodayDateStr()}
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
                          .map(appt => {
                            const statusUpper = (appt.status || 'PENDING').toUpperCase();
                            const payUpper = (appt.paymentStatus || 'NOT_INITIATED').toUpperCase();
                            const payMethod = (appt.paymentMethod || 'NONE').toUpperCase();
                            const canSelectPayment = !isDoctorRole && statusUpper === 'APPROVED' && !['PAID', 'PAID_AT_CLINIC'].includes(payUpper);
                            const isClinicDue = statusUpper === 'CONFIRMED' && payMethod === 'PAY_AT_CLINIC' && payUpper === 'PENDING';

                            return (
                            <div
                              key={appt._id}
                              className="p-4 rounded-2xl bg-day-bg/60 dark:bg-night-bg/30 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-sm"
                            >
                              <div className="space-y-1">
                                <div className="font-bold text-base text-day-text dark:text-night-text flex flex-wrap items-center gap-2">
                                  <span>{new Date(appt.date).toLocaleDateString()} at {appt.time}</span>
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs uppercase font-bold ${
                                    statusUpper === 'CONFIRMED' || statusUpper === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' :
                                    statusUpper === 'APPROVED' ? 'bg-blue-500/15 text-blue-800 dark:text-blue-300' :
                                    statusUpper === 'CANCELLED' || statusUpper === 'REJECTED' ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300' :
                                    'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  }`}>
                                    {statusUpper}
                                  </span>
                                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] uppercase font-bold ${
                                    payUpper === 'PAID' || payUpper === 'PAID_AT_CLINIC' ? 'bg-emerald-600 text-white' :
                                    payUpper === 'FAILED' ? 'bg-rose-600 text-white' :
                                    payUpper === 'REFUND_PENDING' || payUpper === 'REFUNDED' ? 'bg-amber-600 text-white' :
                                    'bg-slate-200 dark:bg-white/10 text-gray-700 dark:text-slate-300'
                                  }`}>
                                    Payment: {payUpper.replace(/_/g, ' ')}
                                  </span>
                                </div>
                                <p className="text-day-text dark:text-night-text">Reason: "{appt.reason || appt.notes || 'None'}"</p>
                                <p className="text-xs font-semibold text-gray-600 dark:text-slate-300">
                                  {appt.consultationType || 'Video Consultation'} · Fee: ₹{(appt.consultationFee ?? 50).toFixed(2)}
                                  {payMethod !== 'NONE' ? ` · Method: ${payMethod.replace(/_/g, ' ')}` : ''}
                                </p>
                                {isClinicDue && (
                                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-500/20 mt-1">
                                    Payment Pending at Clinic: Please pay ₹{(appt.consultationFee ?? 50).toFixed(2)} (Cash, UPI, or Card) at reception 15 mins before your visit.
                                  </p>
                                )}
                                {statusUpper === 'REJECTED' && appt.rejectionReason && (
                                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                    Rejection Reason: {appt.rejectionReason}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {canSelectPayment && (
                                  <>
                                    <button
                                      onClick={() => handlePayNow(appt)}
                                      disabled={payingApptId === appt._id}
                                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow flex items-center gap-1.5"
                                    >
                                      {payingApptId === appt._id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DollarSign className="w-3.5 h-3.5" />}
                                      {payUpper === 'FAILED' ? 'Retry Pay Online' : `Pay Online (₹${(appt.consultationFee ?? 50).toFixed(2)})`}
                                    </button>
                                    <button
                                      onClick={() => handlePayAtClinic(appt)}
                                      disabled={payingApptId === appt._id}
                                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow"
                                    >
                                      Pay at Clinic
                                    </button>
                                  </>
                                )}

                                {(payUpper === 'PAID' || payUpper === 'PAID_AT_CLINIC') && (
                                  <button
                                    onClick={() => handleViewReceipt(appt._id)}
                                    className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold"
                                  >
                                    View Receipt
                                  </button>
                                )}

                                {/* Doctor Approval Actions */}
                                {isDoctorRole && statusUpper === 'PENDING' && (
                                  <button
                                    onClick={() => handleAcceptAppointment(appt._id)}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow"
                                  >
                                    Approve
                                  </button>
                                )}
                                {isDoctorRole && statusUpper === 'CONFIRMED' && (
                                  <button
                                    onClick={() => handleCompleteAppointment(appt._id)}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow"
                                  >
                                    Mark Completed
                                  </button>
                                )}

                                {/* Reschedule Slots */}
                                {statusUpper !== 'CANCELLED' && statusUpper !== 'COMPLETED' && statusUpper !== 'REJECTED' && (
                                  <button
                                    onClick={() => { setReschedulingApptId(appt._id); setRescheduleDate(appt.date.split('T')[0]); }}
                                    className="px-3.5 py-2 bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-lg text-xs font-bold"
                                  >
                                    Reschedule
                                  </button>
                                )}

                                {/* Cancellation */}
                                {statusUpper !== 'CANCELLED' && statusUpper !== 'COMPLETED' && statusUpper !== 'REJECTED' && (
                                  <button
                                    onClick={() => handleCancelAppointment(appt)}
                                    disabled={cancellingAppt}
                                    className="px-3.5 py-2 bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-lg text-xs font-bold hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </div>
                            );
                          })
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
                                <div className="flex flex-wrap items-center gap-2">
                                  <FileText className="w-4 h-4 text-violet-700 dark:text-night-primary" />
                                  <span className="text-sm font-bold text-day-text dark:text-night-text">
                                    {presc.prescriptionCode ? `${presc.prescriptionCode} • ` : ''}Prescription - {new Date(presc.createdAt).toLocaleDateString()}
                                  </span>
                                  {presc.pharmacyStatus && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                                      Pharmacy: {presc.pharmacyStatus.replace(/_/g, ' ')}
                                    </span>
                                  )}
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

                      {!isDoctorRole && pharmacyBills.length > 0 && (
                        <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-3">
                          <h4 className="font-bold text-sm uppercase tracking-wider text-day-text dark:text-night-text">
                            Clinic Pharmacy Bills &amp; Collection History
                          </h4>
                          {pharmacyBills.map((bill) => (
                            <div key={bill._id} className="p-4 rounded-2xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div>
                                <div className="font-bold text-sm">
                                  {bill.billNumber} &bull; ₹{Number(bill.totalAmount || 0).toFixed(2)}
                                </div>
                                <div className="text-gray-600 dark:text-slate-300">
                                  Rx: {bill.prescriptionId?.prescriptionCode || '—'} &bull; Payment: {bill.paymentStatus} ({bill.paymentMethod})
                                  {bill.collectedAt ? ` • Collected: ${new Date(bill.collectedAt).toLocaleDateString()}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-1 rounded-full font-bold uppercase w-fit ${bill.paymentStatus === 'PAID' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-amber-500/15 text-amber-700'}`}>
                                  {bill.dispenseStatus} &bull; {bill.paymentStatus}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setPharmacyReceiptModal(bill)}
                                  className="px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/10 font-bold text-xs flex items-center gap-1 hover:bg-black/5"
                                >
                                  <Printer className="w-3.5 h-3.5" /> Receipt
                                </button>
                              </div>
                            </div>
                          ))}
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

      {/* Appointment Payment Gateway Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-blue-600">Consultation Payment</p>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                  Dr. {paymentModal.gatewayOrder.doctorName}
                </h3>
              </div>
              <span className="text-xl font-black text-emerald-600">
                ₹{Number(paymentModal.gatewayOrder.amount).toFixed(2)}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-night-bg text-xs text-gray-700 dark:text-slate-300 space-y-1">
              <p><strong>Order ID:</strong> {paymentModal.gatewayOrder.gatewayOrderId}</p>
              <p><strong>Slot:</strong> {paymentModal.appointment.date} at {paymentModal.appointment.time}</p>
              <p><strong>Verification:</strong> HMAC-SHA256 Server Signature Verification</p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={payingApptId === paymentModal.appointment._id}
                onClick={handleAuthorizeSandboxPayment}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
              >
                Authorize & Pay ₹{Number(paymentModal.gatewayOrder.amount).toFixed(2)}
              </button>
              <button
                type="button"
                disabled={payingApptId === paymentModal.appointment._id}
                onClick={handleSimulatePaymentFailure}
                className="w-full py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold text-xs"
              >
                Simulate Payment Failure (Test Retry)
              </button>
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="w-full py-2 rounded-xl text-gray-500 font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pharmacy Bill Receipt Modal */}
      {pharmacyReceiptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-lg w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-emerald-600">Clinic Pharmacy Receipt</p>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{pharmacyReceiptModal.billNumber}</h3>
              </div>
              <button onClick={() => setPharmacyReceiptModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 text-xs text-gray-700 dark:text-slate-300">
              <p><strong>Prescription:</strong> {pharmacyReceiptModal.prescriptionId?.prescriptionCode || '—'}</p>
              <p><strong>Payment Status:</strong> {pharmacyReceiptModal.paymentStatus} ({pharmacyReceiptModal.paymentMethod})</p>
              <p><strong>Date:</strong> {new Date(pharmacyReceiptModal.createdAt).toLocaleString()}</p>
            </div>
            <div className="divide-y text-xs">
              {(pharmacyReceiptModal.items || []).map((item, idx) => (
                <div key={idx} className="py-2 flex justify-between">
                  <span>{item.medicineName} &times; {item.dispensedQty}</span>
                  <span className="font-bold">₹{Number(item.lineTotal || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t pt-2 space-y-1 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(pharmacyReceiptModal.subtotal || 0).toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>₹{Number(pharmacyReceiptModal.taxAmount || 0).toFixed(2)}</span></div>
              {Number(pharmacyReceiptModal.discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-₹{Number(pharmacyReceiptModal.discount).toFixed(2)}</span></div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1">
                <span>Total</span>
                <span>₹{Number(pharmacyReceiptModal.totalAmount || 0).toFixed(2)}</span>
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print / Download Receipt
            </button>
          </div>
        </div>
      )}

      {/* Payment Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-night-card rounded-3xl max-w-md w-full p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase text-emerald-600">Verified Payment Receipt</p>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{receiptModal.receiptNumber}</h3>
              </div>
              <button onClick={() => setReceiptModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-gray-700 dark:text-slate-300">
              <p><strong>Patient:</strong> {receiptModal.patient?.name}</p>
              <p><strong>Doctor:</strong> Dr. {receiptModal.doctor?.name}</p>
              <p><strong>Slot:</strong> {receiptModal.date} at {receiptModal.time} ({receiptModal.consultationType})</p>
              <p><strong>Amount Paid:</strong> ₹{Number(receiptModal.amount).toFixed(2)} ({receiptModal.paymentStatus})</p>
              <p><strong>Payment ID:</strong> {receiptModal.gatewayPaymentId}</p>
              <p><strong>Paid At:</strong> {receiptModal.paidAt ? new Date(receiptModal.paidAt).toLocaleString() : 'N/A'}</p>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
