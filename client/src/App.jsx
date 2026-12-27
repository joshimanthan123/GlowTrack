import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './components/ThemeProvider';
import { SplashScreen } from './components/SplashScreen';
import { Navbar } from './components/Navbar';
import { PatientLayout } from './components/PatientLayout';
import { DoctorLayout } from './components/DoctorLayout';
import { AdminLayout } from './components/AdminLayout';
import { PharmacistLayout } from './components/PharmacistLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { authService } from './services/api';

// Portal Pages
import PatientLogin from './pages/PatientLogin';
import DoctorLogin from './pages/DoctorLogin';
import AdminLogin from './pages/AdminLogin';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import RoutineTracker from './pages/RoutineTracker';
import SkinJournal from './pages/SkinJournal';
import ProductShelf from './pages/ProductShelf';
import ProgressPhotos from './pages/ProgressPhotos';
import ProfileSettings from './pages/ProfileSettings';
import PatientConsultation from './pages/PatientConsultation';

// Doctor Pages
import DoctorDashboard from './pages/DoctorDashboard';
import PatientProgress from './pages/PatientProgress';
import DoctorAppointments from './pages/DoctorAppointments';
const DoctorRecords = lazy(() => import('./pages/DoctorRecords'));
const DoctorPrescriptions = lazy(() => import('./pages/DoctorPrescriptions'));
const DoctorTreatments = lazy(() => import('./pages/DoctorTreatments'));
const DoctorRecommendations = lazy(() => import('./pages/DoctorRecommendations'));
const DoctorNotifications = lazy(() => import('./pages/DoctorNotifications'));
const DoctorProfile = lazy(() => import('./pages/DoctorProfile'));
const DoctorMedicineReminders = lazy(() => import('./pages/DoctorMedicineReminders'));
const PatientMedicineReminders = lazy(() => import('./pages/PatientMedicineReminders'));

// Admin Pages
import AdminDashboard from './pages/AdminDashboard';
import AdminOrders from './pages/AdminOrders';
import AdminAppointments from './pages/AdminAppointments';
const AdminReceptionists = lazy(() => import('./pages/AdminReceptionists'));
const AdminPharmacists = lazy(() => import('./pages/AdminPharmacists'));
const AdminPharmacyOverview = lazy(() => import('./pages/AdminPharmacyOverview'));
const ReceptionistDesk = lazy(() => import('./pages/ReceptionistDesk'));
const PharmacistLogin = lazy(() => import('./pages/PharmacistLogin'));
const PharmacyPortal = lazy(() => import('./pages/PharmacyPortal'));
import ProductDatabase from './pages/ProductDatabase';
import ProductShop from './pages/ProductShop';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import MyOrders from './pages/MyOrders';
import TrackOrder from './pages/TrackOrder';
import InvoicePage from './pages/InvoicePage';
import LandingPage from './pages/LandingPage';

// Protected Route wrapper component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const token = localStorage.getItem('glowtrack_token');
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-day-bg dark:bg-night-bg">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary"></div>
      </div>
    );
  }

  if (!token || !user) {
    const isDoctorRoute = location.pathname.startsWith('/doctor');
    const isAdminRoute = location.pathname.startsWith('/admin');
    const isPharmacyRoute = location.pathname.startsWith('/pharmacy');
    const redirectPath = isDoctorRoute
      ? '/doctor/login'
      : isAdminRoute
      ? '/admin/login'
      : isPharmacyRoute
      ? '/pharmacy/login'
      : '/login';
    return <Navigate to={redirectPath} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-night-card border border-rose-500/20 shadow-soft text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center font-black text-xl">
            403
          </div>
          <h2 className="text-xl font-extrabold text-day-text dark:text-night-text">Access Denied</h2>
          <p className="text-sm text-gray-600 dark:text-slate-300">
            Your account role (<strong>{user.role}</strong>) does not have permission to access this page.
          </p>
          <a
            href="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold"
          >
            Return to My Dashboard
          </a>
        </div>
      </div>
    );
  }

  return children;
};

// Route Dashboard to respective portal index
const DashboardRouter = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-day-bg dark:bg-night-bg">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary"></div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  
  if (user.role === 'doctor') {
    return <DoctorDashboard />;
  }
  if (user.role === 'admin') {
    return <AdminDashboard />;
  }
  if (user.role === 'receptionist') {
    return <ReceptionistDesk />;
  }
  if (user.role === 'pharmacist') {
    return <PharmacyPortal view="overview" />;
  }
  return <Dashboard />; // Patient
};

// Dynamic root route evaluator
const RootRouter = () => {
  const { user, loading } = useAuth();
  const token = localStorage.getItem('glowtrack_token');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-day-bg dark:bg-night-bg">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary"></div>
      </div>
    );
  }

  if (token && user) {
    return (
      <ProtectedRoute>
        <DashboardRouter />
      </ProtectedRoute>
    );
  }
  return <LandingPage />;
};

const AppShell = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const isAuthPage = ['/login', '/doctor/login', '/admin/login', '/pharmacy/login', '/register'].includes(location.pathname);

  if (user?.role === 'patient' && !isAuthPage) {
    return <PatientLayout>{children}</PatientLayout>;
  }

  if (user?.role === 'doctor' && !isAuthPage) {
    return <DoctorLayout>{children}</DoctorLayout>;
  }

  if (user?.role === 'admin' && !isAuthPage) {
    return <AdminLayout>{children}</AdminLayout>;
  }

  if (user?.role === 'pharmacist' && !isAuthPage) {
    return <PharmacistLayout>{children}</PharmacistLayout>;
  }

  return (
    <div className="min-h-screen pb-16 md:pb-0 bg-day-bg text-day-text dark:bg-night-bg dark:text-night-text theme-transition">
      <Navbar />
      <main className="transition-all duration-300">{children}</main>
    </div>
  );
};

function AppContent() {
  const [showSplash, setShowSplash] = React.useState(() => {
    return !sessionStorage.getItem('glowtrack_splash_viewed');
  });

  const handleSplashComplete = () => {
    sessionStorage.setItem('glowtrack_splash_viewed', 'true');
    setShowSplash(false);
  };

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  return (
    <Router>
      <AppShell>
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary" />
            </div>
          }
        >
        <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<PatientLogin />} />
            <Route path="/doctor/login" element={<DoctorLogin />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/pharmacy/login" element={<PharmacistLogin />} />
            <Route path="/register" element={<Register />} />

            {/* Dashboard or Landing Page Selector */}
            <Route path="/" element={<RootRouter />} />

            {/* Patient Protected Routes */}
            <Route 
              path="/routine" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <RoutineTracker />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/journal" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <SkinJournal />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/products" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <ProductShelf />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/shop" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <ProductShop />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/cart" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <CartPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checkout" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <CheckoutPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/orders" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <MyOrders />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/orders/:id/track" 
              element={
                <ProtectedRoute allowedRoles={['patient', 'admin']}>
                  <TrackOrder />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/orders/:id/invoice" 
              element={
                <ProtectedRoute allowedRoles={['patient', 'admin']}>
                  <InvoicePage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/photos" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <ProgressPhotos />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/analytics" 
              element={<Navigate to="/journal#progress" replace />} 
            />
            <Route 
              path="/consultation" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <PatientConsultation />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/medicine-reminders"
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <PatientMedicineReminders />
                </ProtectedRoute>
              }
            />

            {/* Doctor Protected Routes */}
            <Route 
              path="/doctor/patients" 
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <PatientProgress />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/doctor/appointments" 
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorAppointments />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/doctor/chat" 
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <PatientConsultation /> {/* Doctor reuses consultation chat layout */}
                </ProtectedRoute>
              } 
            />
            <Route
              path="/doctor/records"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorRecords />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/prescriptions"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorPrescriptions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/medicine-reminders"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorMedicineReminders />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/treatments"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorTreatments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/recommendations"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorRecommendations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/notifications"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorNotifications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/doctor/profile"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorProfile />
                </ProtectedRoute>
              }
            />

            {/* Admin Protected Routes */}
            <Route 
              path="/admin/doctors" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard activeTab="doctors" />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/receptionists" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminReceptionists />
                </ProtectedRoute>
              } 
            />
            <Route
              path="/admin/pharmacists"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminPharmacists />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/pharmacy"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminPharmacyOverview />
                </ProtectedRoute>
              }
            />

            {/* Pharmacist Protected Routes */}
            <Route path="/pharmacy/dashboard" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="overview" /></ProtectedRoute>} />
            <Route path="/pharmacy/prescriptions" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="prescriptions" /></ProtectedRoute>} />
            <Route path="/pharmacy/prescriptions/:id" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="prescription-detail" /></ProtectedRoute>} />
            <Route path="/pharmacy/inventory" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="inventory" /></ProtectedRoute>} />
            <Route path="/pharmacy/catalogue" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="catalogue" /></ProtectedRoute>} />
            <Route path="/pharmacy/batches" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="batches" /></ProtectedRoute>} />
            <Route path="/pharmacy/expiry" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="expiry" /></ProtectedRoute>} />
            <Route path="/pharmacy/dispensing" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="dispense" /></ProtectedRoute>} />
            <Route path="/pharmacy/dispense" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="dispense" /></ProtectedRoute>} />
            <Route path="/pharmacy/billing" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="billing" /></ProtectedRoute>} />
            <Route path="/pharmacy/sales" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="sales" /></ProtectedRoute>} />
            <Route path="/pharmacy/stock-movements" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="stock-movements" /></ProtectedRoute>} />
            <Route path="/pharmacy/reports" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="reports" /></ProtectedRoute>} />
            <Route path="/pharmacy/notifications" element={<ProtectedRoute allowedRoles={['pharmacist']}><DoctorNotifications /></ProtectedRoute>} />
            <Route path="/pharmacy/profile" element={<ProtectedRoute allowedRoles={['pharmacist']}><PharmacyPortal view="profile" /></ProtectedRoute>} />
            <Route 
              path="/admin/users" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard activeTab="users" />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/products" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'doctor']}>
                  <ProductDatabase />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/orders" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminOrders />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/appointments" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAppointments />
                </ProtectedRoute>
              } 
            />

            {/* Profile & Settings (Shared) */}
            <Route 
              path="/profile" 
              element={
                <ProtectedRoute>
                  <ProfileSettings />
                </ProtectedRoute>
              } 
            />

            {/* Catch-all Redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </Router>
  );
}

export default function App() {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || window.VITE_GOOGLE_CLIENT_ID || '';
  
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
