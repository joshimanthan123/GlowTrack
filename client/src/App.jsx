import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ThemeProvider } from './components/ThemeProvider';
import { SplashScreen } from './components/SplashScreen';
import { Navbar } from './components/Navbar';
import { PatientLayout } from './components/PatientLayout';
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
import Analytics from './pages/Analytics';
import ProfileSettings from './pages/ProfileSettings';
import PatientConsultation from './pages/PatientConsultation';

// Doctor Pages
import DoctorDashboard from './pages/DoctorDashboard';
import PatientProgress from './pages/PatientProgress';
import DoctorAppointments from './pages/DoctorAppointments';

// Admin Pages
import AdminDashboard from './pages/AdminDashboard';
import AdminOrders from './pages/AdminOrders';
import AdminAppointments from './pages/AdminAppointments';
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
    const redirectPath = isDoctorRoute ? '/doctor/login' : isAdminRoute ? '/admin/login' : '/login';
    return <Navigate to={redirectPath} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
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
  const isAuthPage = ['/login', '/doctor/login', '/admin/login', '/register'].includes(location.pathname);

  if (user?.role === 'patient' && !isAuthPage) {
    return <PatientLayout>{children}</PatientLayout>;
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
        <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<PatientLogin />} />
            <Route path="/doctor/login" element={<DoctorLogin />} />
            <Route path="/admin/login" element={<AdminLogin />} />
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
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <Analytics />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/consultation" 
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <PatientConsultation />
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
