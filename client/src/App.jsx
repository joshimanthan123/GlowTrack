import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './components/ThemeProvider';
import { SplashScreen } from './components/SplashScreen';
import { Navbar } from './components/Navbar';
import { PatientLayout } from './components/PatientLayout';
import { DoctorLayout } from './components/DoctorLayout';
import { ReceptionistLayout } from './components/ReceptionistLayout';
import { DeveloperLayout } from './components/DeveloperLayout';
import { PharmacistLayout } from './components/PharmacistLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { authService } from './services/api';

// Portal Pages
import PatientLogin from './pages/PatientLogin';
import DoctorLogin from './pages/DoctorLogin';
import ReceptionistLogin from './pages/ReceptionistLogin';
import DeveloperLogin from './pages/DeveloperLogin';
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
import DoctorMedicineReminders from './pages/DoctorMedicineReminders';
import PatientMedicineReminders from './pages/PatientMedicineReminders';
const DoctorRecords = lazy(() => import('./pages/DoctorRecords'));
const DoctorPrescriptions = lazy(() => import('./pages/DoctorPrescriptions'));
const DoctorTreatments = lazy(() => import('./pages/DoctorTreatments'));
const DoctorNotifications = lazy(() => import('./pages/DoctorNotifications'));
const DoctorProfile = lazy(() => import('./pages/DoctorProfile'));

// Receptionist & Developer Pages
import ReceptionistDashboard from './pages/ReceptionistDashboard';
import AdminAppointments from './pages/AdminAppointments';
const AdminPharmacyOverview = lazy(() => import('./pages/AdminPharmacyOverview'));
const ReceptionistProfile = lazy(() => import('./pages/ReceptionistProfile'));
const DeveloperDashboard = lazy(() => import('./pages/DeveloperDashboard'));
const DeveloperUsers = lazy(() => import('./pages/DeveloperUsers'));
const DeveloperSystem = lazy(() => import('./pages/DeveloperSystem'));
const DeveloperClinic = lazy(() => import('./pages/DeveloperClinic'));
const PharmacistLogin = lazy(() => import('./pages/PharmacistLogin'));
const PharmacyPortal = lazy(() => import('./pages/PharmacyPortal'));
import LandingPage from './pages/LandingPage';

const getLoginPathForRoute = (pathname, allowedRoles) => {
  if (allowedRoles?.includes('developer') || pathname.startsWith('/developer')) return '/developer-access';
  if (allowedRoles?.includes('doctor') || pathname.startsWith('/doctor')) return '/doctor/login';
  if (allowedRoles?.includes('receptionist') || pathname.startsWith('/receptionist')) return '/receptionist/login';
  if (allowedRoles?.includes('pharmacist') || pathname.startsWith('/pharmacy')) return '/pharmacy/login';
  return '/login';
};

const getHomePathForRole = (role) => {
  if (role === 'developer') return '/developer';
  if (role === 'receptionist') return '/receptionist';
  if (role === 'doctor') return '/doctor';
  if (role === 'pharmacist') return '/pharmacy/dashboard';
  return '/';
};

// Redirect already-authenticated users away from public auth pages to their dashboard
const PublicAuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const token = localStorage.getItem('glowtrack_token');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-day-bg dark:bg-night-bg">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary" />
      </div>
    );
  }

  if (token && user?.role) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
};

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
    const loginPath = getLoginPathForRoute(location.pathname, allowedRoles);
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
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

  if (user.role === 'developer') {
    return <Navigate to="/developer" replace />;
  }
  if (user.role === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }
  if (user.role === 'receptionist') {
    return <Navigate to="/receptionist" replace />;
  }
  if (user.role === 'pharmacist') {
    return <Navigate to="/pharmacy/dashboard" replace />;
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
  const isAuthPage = [
    '/login',
    '/doctor/login',
    '/receptionist/login',
    '/pharmacy/login',
    '/developer-access',
    '/register'
  ].includes(location.pathname);

  if (user?.role === 'patient' && !isAuthPage) {
    return <PatientLayout>{children}</PatientLayout>;
  }

  if (user?.role === 'doctor' && !isAuthPage) {
    return <DoctorLayout>{children}</DoctorLayout>;
  }

  if (user?.role === 'receptionist' && !isAuthPage) {
    return <ReceptionistLayout>{children}</ReceptionistLayout>;
  }

  if (user?.role === 'developer' && !isAuthPage) {
    return <DeveloperLayout>{children}</DeveloperLayout>;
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

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-night-card border border-black/10 dark:border-white/10 shadow-soft text-center space-y-4">
            <h2 className="text-xl font-extrabold text-day-text dark:text-night-text">Something went wrong</h2>
            <p className="text-sm text-gray-600 dark:text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-day-hover text-white text-sm font-bold"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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
        <RouteErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-day-primary dark:border-night-primary" />
            </div>
          }
        >
        <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<PublicAuthRoute><PatientLogin /></PublicAuthRoute>} />
            <Route path="/doctor/login" element={<PublicAuthRoute><DoctorLogin /></PublicAuthRoute>} />
            <Route path="/receptionist/login" element={<PublicAuthRoute><ReceptionistLogin /></PublicAuthRoute>} />
            <Route path="/pharmacy/login" element={<PublicAuthRoute><PharmacistLogin /></PublicAuthRoute>} />
            <Route path="/register" element={<PublicAuthRoute><Register /></PublicAuthRoute>} />

            {/* Private Developer / Admin Auth Route */}
            <Route path="/developer-access" element={<PublicAuthRoute><DeveloperLogin /></PublicAuthRoute>} />
            <Route path="/admin/login" element={<Navigate to="/developer-access" replace />} />
            <Route path="/admin" element={<Navigate to="/developer" replace />} />

            {/* Dashboard or Landing Page Selector */}
            <Route path="/" element={<RootRouter />} />

            {/* Patient Protected Routes (/patient/* + legacy aliases) */}
            <Route path="/patient" element={<ProtectedRoute allowedRoles={['patient']}><Dashboard /></ProtectedRoute>} />
            <Route path="/patient/routine" element={<ProtectedRoute allowedRoles={['patient']}><RoutineTracker /></ProtectedRoute>} />
            <Route path="/patient/journal" element={<ProtectedRoute allowedRoles={['patient']}><SkinJournal /></ProtectedRoute>} />
            <Route path="/patient/products" element={<ProtectedRoute allowedRoles={['patient']}><ProductShelf /></ProtectedRoute>} />
            <Route path="/patient/photos" element={<ProtectedRoute allowedRoles={['patient']}><ProgressPhotos /></ProtectedRoute>} />
            <Route path="/patient/consultation" element={<ProtectedRoute allowedRoles={['patient']}><PatientConsultation /></ProtectedRoute>} />
            <Route path="/patient/medicine-reminders" element={<ProtectedRoute allowedRoles={['patient']}><PatientMedicineReminders /></ProtectedRoute>} />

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

            {/* Doctor Index */}
            <Route
              path="/doctor"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DoctorDashboard />
                </ProtectedRoute>
              }
            />

            {/* Receptionist Protected Routes */}
            <Route
              path="/receptionist"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <ReceptionistDashboard activeTab="stats" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receptionist/doctors"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <ReceptionistDashboard activeTab="doctors" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receptionist/users"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <ReceptionistDashboard activeTab="users" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receptionist/appointments"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <AdminAppointments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receptionist/pharmacy"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <AdminPharmacyOverview />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receptionist/profile"
              element={
                <ProtectedRoute allowedRoles={['receptionist']}>
                  <ReceptionistProfile />
                </ProtectedRoute>
              }
            />

            {/* Developer Protected Routes */}
            <Route
              path="/developer"
              element={
                <ProtectedRoute allowedRoles={['developer']}>
                  <DeveloperDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/developer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['developer']}>
                  <DeveloperDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/developer/users"
              element={
                <ProtectedRoute allowedRoles={['developer']}>
                  <DeveloperUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/developer/system"
              element={
                <ProtectedRoute allowedRoles={['developer']}>
                  <DeveloperSystem />
                </ProtectedRoute>
              }
            />
            <Route
              path="/developer/clinic"
              element={
                <ProtectedRoute allowedRoles={['developer']}>
                  <DeveloperClinic />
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
        </RouteErrorBoundary>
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
