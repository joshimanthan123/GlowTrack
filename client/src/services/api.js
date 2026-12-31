import { googleLogout } from '@react-oauth/google';

// GlowTrack API Services Client
// Uses VITE_API_URL in split-origin deployments; falls back to same-origin / Vite dev proxy when unset.
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const apiUrl = (path) => {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

const apiFetch = (path, options) => fetch(apiUrl(path), options);

const getAuthHeaders = () => {
  const token = localStorage.getItem('glowtrack_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

const handleResponse = async (response, { invalidateSession = true } = {}) => {
  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      errorMessage = errData.message || errorMessage;
    } catch (e) {
      // response might not be JSON
    }
    if (invalidateSession && response.status === 401 && localStorage.getItem('glowtrack_token')) {
      localStorage.removeItem('glowtrack_token');
      localStorage.removeItem('glowtrack_user');
      window.dispatchEvent(new Event('glowtrack_session_invalidated'));
    }
    throw new Error(errorMessage);
  }
  return response.json();
};

export const authService = {
  register: async (userData) => {
    const res = await apiFetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    const data = await handleResponse(res);
    // Don't auto-login if account is pending (like Doctors)
    if (data.token && data.status !== 'pending') {
      sessionStorage.removeItem('gt_google_signed_out');
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  login: async (credentials) => {
    const res = await apiFetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    const data = await handleResponse(res, { invalidateSession: false });
    if (data.token) {
      sessionStorage.removeItem('gt_google_signed_out');
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  googleConfig: async (signal) => {
    const res = await apiFetch('/api/auth/google-config', { signal });
    return handleResponse(res, { invalidateSession: false });
  },

  googleLogin: async (idToken, role) => {
    const res = await apiFetch('/google-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, role })
    });
    const data = await handleResponse(res, { invalidateSession: false });
    if (data.token) {
      sessionStorage.removeItem('gt_google_signed_out');
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  forgotPassword: async (email) => {
    const res = await apiFetch('/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return handleResponse(res);
  },

  resetPassword: async (email, code, password) => {
    const res = await apiFetch('/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, password })
    });
    return handleResponse(res, { invalidateSession: false });
  },

  logout: async () => {
    // Prevent One Tap from immediately undoing an explicit sign-out.
    sessionStorage.setItem('gt_google_signed_out', '1');
    googleLogout();
    const token = localStorage.getItem('glowtrack_token');
    // Clear client storage first so any concurrent tabs/effects see logged-out state immediately
    localStorage.removeItem('glowtrack_token');
    localStorage.removeItem('glowtrack_user');
    sessionStorage.removeItem('glowtrack_splash_viewed');
    if (token) {
      try {
        await apiFetch('/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  },

  getProfile: async () => {
    const res = await apiFetch('/profile', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateProfile: async (profileData) => {
    const res = await apiFetch('/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(profileData)
    });
    const data = await handleResponse(res);
    // Update local storage representation
    const localUser = JSON.parse(localStorage.getItem('glowtrack_user') || '{}');
    const updatedUser = { ...localUser, ...data };
    localStorage.setItem('glowtrack_user', JSON.stringify(updatedUser));
    return data;
  },

  uploadProfilePhoto: (formData, onProgress) => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/profile/photo');
      const token = localStorage.getItem('glowtrack_token');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };

      xhr.onload = () => {
        let data = {};
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          data = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          const localUser = JSON.parse(localStorage.getItem('glowtrack_user') || '{}');
          const updatedUser = { ...localUser, profileImage: data.profileImage || '' };
          localStorage.setItem('glowtrack_user', JSON.stringify(updatedUser));
          resolve(data);
        } else {
          reject(new Error(data.message || `Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error uploading profile photo'));
      xhr.send(formData);
    });
  },

  deleteProfilePhoto: async () => {
    const res = await apiFetch('/profile/photo', {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    const data = await handleResponse(res);
    const localUser = JSON.parse(localStorage.getItem('glowtrack_user') || '{}');
    const updatedUser = { ...localUser, profileImage: '' };
    localStorage.setItem('glowtrack_user', JSON.stringify(updatedUser));
    return data;
  },

  getCurrentUser: () => {
    try {
      const user = localStorage.getItem('glowtrack_user');
      return user ? JSON.parse(user) : null;
    } catch (error) {
      return null;
    }
  },

  getActiveDoctors: async () => {
    const res = await apiFetch('/profile/doctors', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getActivePatients: async () => {
    const res = await apiFetch('/profile/patients', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  registerWalkInPatient: async (patientData) => {
    const res = await apiFetch('/profile/patients/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(patientData)
    });
    return handleResponse(res);
  }
};

export const productService = {
  getProducts: async () => {
    const res = await apiFetch('/product', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getCatalog: async () => {
    const res = await apiFetch('/product/catalog', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getCatalogProduct: async (id) => {
    const res = await apiFetch(`/product/catalog/${id}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addProduct: async (productData) => {
    const isMultipart = productData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? productData : JSON.stringify(productData);

    const res = await apiFetch('/product', {
      method: 'POST',
      headers,
      body
    });
    return handleResponse(res);
  },

  updateProduct: async (id, productData) => {
    const isMultipart = productData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? productData : JSON.stringify({ ...productData, id });

    const res = await apiFetch(`/product/${id}`, {
      method: 'PUT',
      headers,
      body
    });
    return handleResponse(res);
  },

  deleteProduct: async (id) => {
    const res = await apiFetch(`/product/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateStock: async (id, stockData) => {
    const res = await apiFetch(`/api/products/${id}/stock`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(stockData)
    });
    return handleResponse(res);
  },

  getAdminInventory: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.filter && params.filter !== 'all') query.set('filter', params.filter);
    if (params.search) query.set('search', params.search);
    const qs = query.toString();
    const res = await apiFetch(`/api/admin/inventory${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getInventoryHistory: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.productId) query.set('productId', params.productId);
    if (params.actionType && params.actionType !== 'ALL') query.set('actionType', params.actionType);
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await apiFetch(`/api/admin/inventory/history${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const routineService = {
  getLogs: async () => {
    const res = await apiFetch('/routine', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  logRoutine: async (logData) => {
    const res = await apiFetch('/routine', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(logData)
    });
    return handleResponse(res);
  }
};

export const skinService = {
  getLogs: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.severity && params.severity !== 'ALL') query.set('severity', params.severity);
    if (params.condition && params.condition !== 'ALL') query.set('condition', params.condition);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    const qs = query.toString();
    const res = await apiFetch(`/skinlog${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getLogById: async (id) => {
    const res = await apiFetch(`/skinlog/${id}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  logSkin: async (formData) => {
    const isMultipart = formData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? formData : JSON.stringify(formData);

    const res = await apiFetch('/skinlog', {
      method: 'POST',
      headers,
      body
    });
    return handleResponse(res);
  },

  updateLog: async (id, formData) => {
    const isMultipart = formData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? formData : JSON.stringify(formData);

    const res = await apiFetch(`/skinlog/${id}`, {
      method: 'PUT',
      headers,
      body
    });
    return handleResponse(res);
  },

  uploadPhoto: async (formData) => {
    const res = await apiFetch('/photo', {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: formData
    });
    return handleResponse(res);
  },

  deletePhoto: async (logId, photoId) => {
    const res = await apiFetch(`/skinlog/${logId}/photos/${photoId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  deleteLog: async (id) => {
    const res = await apiFetch(`/skinlog/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getPatientLogs: async (patientId) => {
    const res = await apiFetch(`/skinlog/patient/${patientId}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addDoctorObservation: async (logId, note) => {
    const res = await apiFetch(`/skinlog/${logId}/observation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ note })
    });
    return handleResponse(res);
  }
};

export const analyticsService = {
  getAnalytics: async () => {
    const res = await apiFetch('/analytics', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const appointmentService = {
  getAvailability: async (doctorId = '') => {
    const q = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : '';
    const res = await apiFetch(`/appointment/availability${q}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateAvailability: async (payload) => {
    const res = await apiFetch('/appointment/availability', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getBookedSlots: async (doctorId, date) => {
    const res = await apiFetch(`/appointment/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  bookAppointment: async (appointmentData) => {
    const res = await apiFetch('/appointment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(appointmentData)
    });
    return handleResponse(res);
  },

  getAppointments: async () => {
    const res = await apiFetch('/appointment', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  reviewAppointment: async (id, action, rejectionReason = '') => {
    const res = await apiFetch(`/appointment/${id}/review`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ action, rejectionReason })
    });
    return handleResponse(res);
  },

  updateAppointment: async (id, data) => {
    const res = await apiFetch(`/appointment/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  cancelAppointment: async (id, reason = '') => {
    const res = await apiFetch(`/appointment/${id}/cancel`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ reason })
    });
    return handleResponse(res);
  },

  createPaymentOrder: async (id) => {
    const res = await apiFetch(`/appointment/${id}/payment/create-order`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  authorizeSandboxPayment: async (id, gatewayOrderId) => {
    const res = await apiFetch(`/appointment/${id}/payment/authorize-sandbox`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ gatewayOrderId })
    });
    return handleResponse(res);
  },

  verifyPayment: async (id, payload) => {
    const res = await apiFetch(`/appointment/${id}/payment/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  recordPaymentFailure: async (id, gatewayOrderId, reason) => {
    const res = await apiFetch(`/appointment/${id}/payment/fail`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ gatewayOrderId, reason })
    });
    return handleResponse(res);
  },

  getReceipt: async (id) => {
    const res = await apiFetch(`/appointment/${id}/receipt`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  selectPayAtClinic: async (id) => {
    const res = await apiFetch(`/appointment/${id}/payment/pay-at-clinic`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  collectClinicPayment: async (id, payload) => {
    const res = await apiFetch(`/appointment/${id}/payment/collect-clinic`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getAdminOverview: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v);
    });
    const res = await apiFetch(`/appointment/admin/overview?${params.toString()}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  processRefund: async (id, payload) => {
    const res = await apiFetch(`/appointment/${id}/payment/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  }
};

export const prescriptionService = {
  createPrescription: async (prescriptionData) => {
    const res = await apiFetch('/prescription', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(prescriptionData)
    });
    return handleResponse(res);
  },

  getPrescriptions: async () => {
    const res = await apiFetch('/prescription', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePrescription: async (id, data) => {
    const res = await apiFetch(`/prescription/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  cancelPrescription: async (id, reason) => {
    const res = await apiFetch(`/prescription/${id}/cancel`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ reason })
    });
    return handleResponse(res);
  },

  reviewSubstitution: async (id, decision) => {
    const res = await apiFetch(`/prescription/${id}/substitution-review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ decision })
    });
    return handleResponse(res);
  }
};

export const messageService = {
  sendMessage: async (messageData) => {
    const res = await apiFetch('/message', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(messageData)
    });
    return handleResponse(res);
  },

  getChatHistory: async (peerId) => {
    const res = await apiFetch(`/message/${peerId}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const adminService = {
  getDoctors: async (status = '') => {
    const url = status ? `/admin/doctors?status=${status}` : '/admin/doctors';
    const res = await apiFetch(url, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateDoctorStatus: async (id, status) => {
    const res = await apiFetch(`/admin/doctors/${id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  getPatients: async () => {
    const res = await apiFetch('/admin/users', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePatientStatus: async (id, status) => {
    const res = await apiFetch(`/admin/users/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  broadcastNotice: async (noticeData) => {
    const res = await apiFetch('/admin/broadcast', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(noticeData)
    });
    return handleResponse(res);
  },

  getAdminStats: async () => {
    const res = await apiFetch('/admin/stats', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  deleteUser: async (id) => {
    const res = await apiFetch(`/admin/users/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  editUser: async (id, userData) => {
    const res = await apiFetch(`/admin/users/${id}/edit`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(userData)
    });
    return handleResponse(res);
  },

  getAllAppointments: async () => {
    const res = await apiFetch('/admin/appointments', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getClinicSettings: async () => {
    const res = await apiFetch('/clinic-settings', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateClinicSettings: async (settingsData) => {
    const res = await apiFetch('/admin/clinic-settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(settingsData)
    });
    return handleResponse(res);
  },

  getEmailStatus: async () => {
    const res = await apiFetch('/admin/email/status', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getEmailLogs: async (status = 'all', limit = 30) => {
    const res = await apiFetch(`/admin/email/logs?status=${encodeURIComponent(status)}&limit=${limit}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  sendTestEmail: async (to) => {
    const res = await apiFetch('/admin/email/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ to })
    });
    return handleResponse(res);
  },

  retryEmailLog: async (logId) => {
    const res = await apiFetch(`/admin/email/retry/${logId}`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getReceptionists: async () => {
    const res = await apiFetch('/admin/receptionists', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  createReceptionist: async (data) => {
    const res = await apiFetch('/admin/receptionists', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  updateReceptionist: async (id, data) => {
    const res = await apiFetch(`/admin/receptionists/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },

  updateReceptionistStatus: async (id, status) => {
    const res = await apiFetch(`/admin/receptionists/${id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },

  resetReceptionistPassword: async (id, newPassword) => {
    const res = await apiFetch(`/admin/receptionists/${id}/reset-password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ newPassword })
    });
    return handleResponse(res);
  },

  getPharmacists: async () => {
    const res = await apiFetch('/admin/pharmacists', { method: 'GET', headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  createPharmacist: async (data) => {
    const res = await apiFetch('/admin/pharmacists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updatePharmacist: async (id, data) => {
    const res = await apiFetch(`/admin/pharmacists/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updatePharmacistStatus: async (id, status) => {
    const res = await apiFetch(`/admin/pharmacists/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },
  resetPharmacistPassword: async (id, newPassword) => {
    const res = await apiFetch(`/admin/pharmacists/${id}/reset-password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ newPassword })
    });
    return handleResponse(res);
  }
};

export const pharmacyService = {
  getMedicines: async (includeArchived = false) => {
    const res = await apiFetch(`/pharmacy/medicines?includeArchived=${includeArchived}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  createMedicine: async (data) => {
    const res = await apiFetch('/pharmacy/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updateMedicine: async (id, data) => {
    const res = await apiFetch(`/pharmacy/medicines/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  archiveMedicine: async (id, isArchived) => {
    const res = await apiFetch(`/pharmacy/medicines/${id}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ isArchived })
    });
    return handleResponse(res);
  },
  getBatches: async () => {
    const res = await apiFetch('/pharmacy/batches', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  addBatch: async (data) => {
    const res = await apiFetch('/pharmacy/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  adjustBatchStock: async (id, payload) => {
    const res = await apiFetch(`/pharmacy/batches/${id}/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  getStockMovements: async () => {
    const res = await apiFetch('/pharmacy/stock-movements', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  getIncomingPrescriptions: async () => {
    const res = await apiFetch('/pharmacy/prescriptions', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  getPrescriptionDetails: async (id) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  dispensePrescription: async (id, payload) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}/dispense`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  markUnavailable: async (id, payload) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}/unavailable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  requestSubstitution: async (id, payload) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}/request-substitution`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  markCollected: async (id) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}/mark-collected`, {
      method: 'PATCH',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },
  updatePrescriptionStatus: async (id, pharmacyStatus) => {
    const res = await apiFetch(`/pharmacy/prescriptions/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ pharmacyStatus })
    });
    return handleResponse(res);
  },
  getBills: async () => {
    const res = await apiFetch('/pharmacy/bills', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  payBill: async (id, payload) => {
    const res = await apiFetch(`/pharmacy/bills/${id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  refundBill: async (id, reason = '') => {
    const res = await apiFetch(`/pharmacy/bills/${id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ reason })
    });
    return handleResponse(res);
  },
  getReports: async ({ from = '', to = '' } = {}) => {
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`/pharmacy/reports${qs}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  }
};

export const notificationService = {
  getNotifications: async () => {
    const res = await apiFetch('/notifications', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  markAsRead: async (id) => {
    const res = await apiFetch(`/notifications/${id}/read`, {
      method: 'PUT',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  markAllAsRead: async () => {
    const res = await apiFetch('/notifications/read-all', {
      method: 'PUT',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const medicineReminderService = {
  getPreferences: async () => {
    const res = await apiFetch('/medicine-reminders/preferences', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePreferences: async (prefs) => {
    const res = await apiFetch('/medicine-reminders/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(prefs)
    });
    return handleResponse(res);
  },

  getSchedules: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.prescriptionId) query.set('prescriptionId', params.prescriptionId);
    if (params.status) query.set('status', params.status);
    const qs = query.toString();
    const res = await apiFetch(`/medicine-reminders/schedules${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  requestTiming: async (prescriptionId) => {
    const res = await apiFetch(`/medicine-reminders/prescriptions/${prescriptionId}/request-timing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  submitPatientTimings: async (prescriptionId, payload) => {
    const res = await apiFetch(`/medicine-reminders/prescriptions/${prescriptionId}/submit-timings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  reviewSchedule: async (scheduleId, payload) => {
    const res = await apiFetch(`/medicine-reminders/schedules/${scheduleId}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getMyReminders: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.prescriptionId) query.set('prescriptionId', params.prescriptionId);
    if (params.dueOnly) query.set('dueOnly', 'true');
    const qs = query.toString();
    const res = await apiFetch(`/medicine-reminders/my${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  recordAction: async (reminderId, payload) => {
    const res = await apiFetch(`/medicine-reminders/${reminderId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getDoctorMonitoring: async () => {
    const res = await apiFetch('/medicine-reminders/doctor/monitoring', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};
