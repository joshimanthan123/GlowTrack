import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('glowtrack_token');
    return token ? authService.getCurrentUser() : null;
  });
  const [loading, setLoading] = useState(true);

  const syncAuthFromStorage = useCallback(() => {
    const token = localStorage.getItem('glowtrack_token');
    const storedUser = authService.getCurrentUser();
    if (!token || !storedUser) {
      setUser(null);
      return false;
    }
    setUser(storedUser);
    return true;
  }, []);

  // Load & verify user session on initialization (authoritative check against backend)
  useEffect(() => {
    const token = localStorage.getItem('glowtrack_token');
    const storedUser = authService.getCurrentUser();

    if (!token || !storedUser) {
      localStorage.removeItem('glowtrack_token');
      localStorage.removeItem('glowtrack_user');
      setUser(null);
      setLoading(false);
      return;
    }

    let active = true;
    authService
      .getProfile()
      .then((fresh) => {
        if (!active) return;
        if (fresh && fresh._id) {
          const merged = { ...storedUser, ...fresh };
          localStorage.setItem('glowtrack_user', JSON.stringify(merged));
          setUser(merged);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (!active) return;
        if (!localStorage.getItem('glowtrack_token')) {
          setUser(null);
        } else {
          setUser(storedUser);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Multi-tab logout, bfcache (Back/Forward), and 401 session invalidation listeners
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'glowtrack_token' && !e.newValue) {
        setUser(null);
      }
    };

    const handleSessionInvalidated = () => {
      setUser(null);
    };

    const handlePageShow = (e) => {
      if (e.persisted) {
        const hasAuth = syncAuthFromStorage();
        const publicPaths = ['/', '/login', '/doctor/login', '/receptionist/login', '/pharmacy/login', '/developer-access', '/register'];
        if (!hasAuth && !publicPaths.includes(window.location.pathname)) {
          window.location.replace('/login');
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('glowtrack_session_invalidated', handleSessionInvalidated);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('glowtrack_session_invalidated', handleSessionInvalidated);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [syncAuthFromStorage]);

  const login = async (credentials) => {
    setLoading(true);
    try {
      const data = await authService.login(credentials);
      setUser(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    setLoading(true);
    try {
      const data = await authService.register(userData);
      if (data.token && data.status !== 'pending') {
        setUser(data);
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = async (idToken, role) => {
    setLoading(true);
    try {
      const data = await authService.googleLogin(idToken, role);
      setUser(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const logout = (redirectTo) => {
    const role = user?.role;
    authService.logout();
    setUser(null);
    sessionStorage.setItem('gt_logout_msg', 'You have been logged out successfully.');
    const target =
      redirectTo ||
      (role === 'developer'
        ? '/developer-access'
        : role === 'doctor'
          ? '/doctor/login'
          : role === 'receptionist'
            ? '/receptionist/login'
            : role === 'pharmacist'
              ? '/pharmacy/login'
              : '/login');
    window.location.replace(target);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, googleLogin, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
