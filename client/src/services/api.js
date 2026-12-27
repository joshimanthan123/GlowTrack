// GlowTrack API Services Client
// Interfaces endpoints via local Vite dev proxy setup

const getAuthHeaders = () => {
  const token = localStorage.getItem('glowtrack_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

const handleResponse = async (response) => {
  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      errorMessage = errData.message || errorMessage;
    } catch (e) {
      // response might not be JSON
    }
    if (response.status === 401 && localStorage.getItem('glowtrack_token')) {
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
    const res = await fetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    const data = await handleResponse(res);
    // Don't auto-login if account is pending (like Doctors)
    if (data.token && data.status !== 'pending') {
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  login: async (credentials) => {
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  googleAuth: async (googleData) => {
    const res = await fetch('/google-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(googleData)
    });
    const data = await handleResponse(res);
    if (data.token && data.status !== 'pending') {
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  googleLogin: async (idToken, role) => {
    const res = await fetch('/google-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, role })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('glowtrack_token', data.token);
      localStorage.setItem('glowtrack_user', JSON.stringify(data));
    }
    return data;
  },

  forgotPassword: async (email) => {
    const res = await fetch('/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return handleResponse(res);
  },

  logout: async () => {
    const token = localStorage.getItem('glowtrack_token');
    // Clear client storage first so any concurrent tabs/effects see logged-out state immediately
    localStorage.removeItem('glowtrack_token');
    localStorage.removeItem('glowtrack_user');
    sessionStorage.removeItem('glowtrack_splash_viewed');
    if (token) {
      try {
        await fetch('/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  },

  getProfile: async () => {
    const res = await fetch('/profile', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateProfile: async (profileData) => {
    const res = await fetch('/profile', {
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
    const res = await fetch('/profile/photo', {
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

  rechargeWallet: async (amount) => {
    const res = await fetch('/profile/wallet/recharge', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ amount })
    });
    const data = await handleResponse(res);
    // Update local storage representation
    const localUser = JSON.parse(localStorage.getItem('glowtrack_user') || '{}');
    const updatedUser = { ...localUser, walletBalance: data.walletBalance };
    localStorage.setItem('glowtrack_user', JSON.stringify(updatedUser));
    return data;
  },

  getActiveDoctors: async () => {
    const res = await fetch('/profile/doctors', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getActivePatients: async () => {
    const res = await fetch('/profile/patients', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  registerWalkInPatient: async (patientData) => {
    const res = await fetch('/profile/patients/register', {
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
    const res = await fetch('/product', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getCatalog: async () => {
    const res = await fetch('/product/catalog', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getCatalogProduct: async (id) => {
    const res = await fetch(`/product/catalog/${id}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getWishlist: async () => {
    const res = await fetch('/product/wishlist', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  toggleWishlist: async (id) => {
    const res = await fetch(`/product/wishlist/${id}`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addProduct: async (productData) => {
    const isMultipart = productData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? productData : JSON.stringify(productData);

    const res = await fetch('/product', {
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

    const res = await fetch(`/product/${id}`, {
      method: 'PUT',
      headers,
      body
    });
    return handleResponse(res);
  },

  deleteProduct: async (id) => {
    const res = await fetch(`/product/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  buyProduct: async (productId) => {
    const res = await fetch('/product/buy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ productId })
    });
    return handleResponse(res);
  },

  updateStock: async (id, stockData) => {
    const res = await fetch(`/api/products/${id}/stock`, {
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
    const res = await fetch(`/api/admin/inventory${qs ? `?${qs}` : ''}`, {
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
    const res = await fetch(`/api/admin/inventory/history${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const routineService = {
  getLogs: async () => {
    const res = await fetch('/routine', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  logRoutine: async (logData) => {
    const res = await fetch('/routine', {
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
    const res = await fetch(`/skinlog${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getLogById: async (id) => {
    const res = await fetch(`/skinlog/${id}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  logSkin: async (formData) => {
    const isMultipart = formData instanceof FormData;
    const headers = isMultipart ? getAuthHeaders() : { 'Content-Type': 'application/json', ...getAuthHeaders() };
    const body = isMultipart ? formData : JSON.stringify(formData);

    const res = await fetch('/skinlog', {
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

    const res = await fetch(`/skinlog/${id}`, {
      method: 'PUT',
      headers,
      body
    });
    return handleResponse(res);
  },

  uploadPhoto: async (formData) => {
    const res = await fetch('/photo', {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: formData
    });
    return handleResponse(res);
  },

  deletePhoto: async (logId, photoId) => {
    const res = await fetch(`/skinlog/${logId}/photos/${photoId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  deleteLog: async (id) => {
    const res = await fetch(`/skinlog/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getPatientLogs: async (patientId) => {
    const res = await fetch(`/skinlog/patient/${patientId}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addDoctorObservation: async (logId, note) => {
    const res = await fetch(`/skinlog/${logId}/observation`, {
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
    const res = await fetch('/analytics', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const appointmentService = {
  getAvailability: async (doctorId = '') => {
    const q = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : '';
    const res = await fetch(`/appointment/availability${q}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateAvailability: async (payload) => {
    const res = await fetch('/appointment/availability', {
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
    const res = await fetch(`/appointment/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  bookAppointment: async (appointmentData) => {
    const res = await fetch('/appointment', {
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
    const res = await fetch('/appointment', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  reviewAppointment: async (id, action, rejectionReason = '') => {
    const res = await fetch(`/appointment/${id}/review`, {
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
    const res = await fetch(`/appointment/${id}`, {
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
    const res = await fetch(`/appointment/${id}/cancel`, {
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
    const res = await fetch(`/appointment/${id}/payment/create-order`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  authorizeSandboxPayment: async (id, gatewayOrderId) => {
    const res = await fetch(`/appointment/${id}/payment/authorize-sandbox`, {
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
    const res = await fetch(`/appointment/${id}/payment/verify`, {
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
    const res = await fetch(`/appointment/${id}/payment/fail`, {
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
    const res = await fetch(`/appointment/${id}/receipt`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  selectPayAtClinic: async (id) => {
    const res = await fetch(`/appointment/${id}/payment/pay-at-clinic`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  collectClinicPayment: async (id, payload) => {
    const res = await fetch(`/appointment/${id}/payment/collect-clinic`, {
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
    const res = await fetch(`/appointment/admin/overview?${params.toString()}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  processRefund: async (id, payload) => {
    const res = await fetch(`/appointment/${id}/payment/refund`, {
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
    const res = await fetch('/prescription', {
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
    const res = await fetch('/prescription', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePrescription: async (id, data) => {
    const res = await fetch(`/prescription/${id}`, {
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
    const res = await fetch(`/prescription/${id}/cancel`, {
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
    const res = await fetch(`/prescription/${id}/substitution-review`, {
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
    const res = await fetch('/message', {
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
    const res = await fetch(`/message/${peerId}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const adminService = {
  getDoctors: async (status = '') => {
    const url = status ? `/admin/doctors?status=${status}` : '/admin/doctors';
    const res = await fetch(url, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateDoctorStatus: async (id, status) => {
    const res = await fetch(`/admin/doctors/${id}/status`, {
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
    const res = await fetch('/admin/users', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePatientStatus: async (id, status) => {
    const res = await fetch(`/admin/users/${id}`, {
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
    const res = await fetch('/admin/broadcast', {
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
    const res = await fetch('/admin/stats', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  deleteUser: async (id) => {
    const res = await fetch(`/admin/users/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  editUser: async (id, userData) => {
    const res = await fetch(`/admin/users/${id}/edit`, {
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
    const res = await fetch('/admin/appointments', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getClinicSettings: async () => {
    const res = await fetch('/clinic-settings', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateClinicSettings: async (settingsData) => {
    const res = await fetch('/admin/clinic-settings', {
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
    const res = await fetch('/admin/email/status', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getEmailLogs: async (status = 'all', limit = 30) => {
    const res = await fetch(`/admin/email/logs?status=${encodeURIComponent(status)}&limit=${limit}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  sendTestEmail: async (to) => {
    const res = await fetch('/admin/email/test', {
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
    const res = await fetch(`/admin/email/retry/${logId}`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getReceptionists: async () => {
    const res = await fetch('/admin/receptionists', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  createReceptionist: async (data) => {
    const res = await fetch('/admin/receptionists', {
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
    const res = await fetch(`/admin/receptionists/${id}`, {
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
    const res = await fetch(`/admin/receptionists/${id}/status`, {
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
    const res = await fetch(`/admin/receptionists/${id}/reset-password`, {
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
    const res = await fetch('/admin/pharmacists', { method: 'GET', headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  createPharmacist: async (data) => {
    const res = await fetch('/admin/pharmacists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updatePharmacist: async (id, data) => {
    const res = await fetch(`/admin/pharmacists/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updatePharmacistStatus: async (id, status) => {
    const res = await fetch(`/admin/pharmacists/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ status })
    });
    return handleResponse(res);
  },
  resetPharmacistPassword: async (id, newPassword) => {
    const res = await fetch(`/admin/pharmacists/${id}/reset-password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ newPassword })
    });
    return handleResponse(res);
  }
};

export const pharmacyService = {
  getMedicines: async (includeArchived = false) => {
    const res = await fetch(`/pharmacy/medicines?includeArchived=${includeArchived}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  createMedicine: async (data) => {
    const res = await fetch('/pharmacy/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  updateMedicine: async (id, data) => {
    const res = await fetch(`/pharmacy/medicines/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  archiveMedicine: async (id, isArchived) => {
    const res = await fetch(`/pharmacy/medicines/${id}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ isArchived })
    });
    return handleResponse(res);
  },
  getBatches: async () => {
    const res = await fetch('/pharmacy/batches', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  addBatch: async (data) => {
    const res = await fetch('/pharmacy/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data)
    });
    return handleResponse(res);
  },
  adjustBatchStock: async (id, payload) => {
    const res = await fetch(`/pharmacy/batches/${id}/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  getStockMovements: async () => {
    const res = await fetch('/pharmacy/stock-movements', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  getIncomingPrescriptions: async () => {
    const res = await fetch('/pharmacy/prescriptions', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  getPrescriptionDetails: async (id) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  dispensePrescription: async (id, payload) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}/dispense`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  markUnavailable: async (id, payload) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}/unavailable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  requestSubstitution: async (id, payload) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}/request-substitution`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  markCollected: async (id) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}/mark-collected`, {
      method: 'PATCH',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },
  updatePrescriptionStatus: async (id, pharmacyStatus) => {
    const res = await fetch(`/pharmacy/prescriptions/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ pharmacyStatus })
    });
    return handleResponse(res);
  },
  getBills: async () => {
    const res = await fetch('/pharmacy/bills', { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  },
  payBill: async (id, payload) => {
    const res = await fetch(`/pharmacy/bills/${id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },
  refundBill: async (id, reason = '') => {
    const res = await fetch(`/pharmacy/bills/${id}/refund`, {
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
    const res = await fetch(`/pharmacy/reports${qs}`, { headers: { ...getAuthHeaders() } });
    return handleResponse(res);
  }
};

export const notificationService = {
  getNotifications: async () => {
    const res = await fetch('/notifications', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  markAsRead: async (id) => {
    const res = await fetch(`/notifications/${id}/read`, {
      method: 'PUT',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  markAllAsRead: async () => {
    const res = await fetch('/notifications/read-all', {
      method: 'PUT',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const cartService = {
  getCart: async () => {
    const res = await fetch('/cart', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addToCart: async (productId, quantity = 1) => {
    const res = await fetch('/cart/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ productId, quantity })
    });
    return handleResponse(res);
  },

  updateCartItem: async (productId, quantity) => {
    const res = await fetch('/cart/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ productId, quantity })
    });
    return handleResponse(res);
  },

  removeCartItem: async (productId) => {
    const res = await fetch(`/cart/remove/${productId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  clearCart: async () => {
    const res = await fetch('/cart/clear', {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const addressService = {
  getAddresses: async () => {
    const res = await fetch('/addresses', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  addAddress: async (addressData) => {
    const res = await fetch('/addresses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(addressData)
    });
    return handleResponse(res);
  },

  updateAddress: async (id, addressData) => {
    const res = await fetch(`/addresses/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(addressData)
    });
    return handleResponse(res);
  },

  deleteAddress: async (id) => {
    const res = await fetch(`/addresses/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  setDefaultAddress: async (id) => {
    const res = await fetch(`/addresses/${id}/default`, {
      method: 'PUT',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};

export const orderService = {
  createPaymentOrder: async (items = null) => {
    const res = await fetch('/orders/payment/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(items ? { items } : {})
    });
    return handleResponse(res);
  },

  authorizeSandboxPayment: async (gatewayOrderId) => {
    const res = await fetch('/orders/payment/authorize-sandbox', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ gatewayOrderId })
    });
    return handleResponse(res);
  },

  placeOrder: async (payload) => {
    const res = await fetch('/orders/place', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getMyOrders: async ({ tab = 'all', status = 'All', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (tab) params.append('tab', tab);
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    const res = await fetch(`/orders/my?${params.toString()}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getOrderDetails: async (id) => {
    const res = await fetch(`/orders/${id}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  trackOrder: async (id) => {
    const res = await fetch(`/orders/${id}/track`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  cancelOrder: async (id, reason) => {
    const res = await fetch(`/orders/${id}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ reason })
    });
    return handleResponse(res);
  },

  requestReturn: async (id, payload) => {
    const res = await fetch(`/orders/${id}/return`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  reorder: async (id) => {
    const res = await fetch(`/orders/${id}/reorder`, {
      method: 'POST',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getInvoice: async (id) => {
    const res = await fetch(`/orders/${id}/invoice`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getAllOrders: async ({ status = 'All', search = '' } = {}) => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    const res = await fetch(`/orders/admin/all?${params.toString()}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateOrderStatus: async (id, payload) => {
    const res = await fetch(`/orders/admin/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  assignDeliveryPartner: async (id, deliveryPartnerId, location = '') => {
    const res = await fetch(`/orders/admin/${id}/assign-partner`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ deliveryPartnerId, location })
    });
    return handleResponse(res);
  },

  getReturnRequests: async () => {
    const res = await fetch('/orders/admin/returns', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  processReturnRequest: async (returnId, payload) => {
    const res = await fetch(`/orders/admin/returns/${returnId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getRefunds: async () => {
    const res = await fetch('/orders/admin/refunds', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updateRefundStatus: async (refundId, payload) => {
    const res = await fetch(`/orders/admin/refunds/${refundId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  }
};

export const deliveryPartnerService = {
  getPartners: async () => {
    const res = await fetch('/delivery-partners', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  createPartner: async (payload) => {
    const res = await fetch('/delivery-partners', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  updatePartner: async (id, payload) => {
    const res = await fetch(`/delivery-partners/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  deletePartner: async (id) => {
    const res = await fetch(`/delivery-partners/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  getPartnerDeliveries: async (id) => {
    const res = await fetch(`/delivery-partners/${id}/orders`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  confirmDelivery: async (orderId, payload) => {
    const res = await fetch(`/delivery-partners/orders/${orderId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  }
};

export const medicineReminderService = {
  getPreferences: async () => {
    const res = await fetch('/medicine-reminders/preferences', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  updatePreferences: async (prefs) => {
    const res = await fetch('/medicine-reminders/preferences', {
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
    const res = await fetch(`/medicine-reminders/schedules${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  requestTiming: async (prescriptionId) => {
    const res = await fetch(`/medicine-reminders/prescriptions/${prescriptionId}/request-timing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  submitPatientTimings: async (prescriptionId, payload) => {
    const res = await fetch(`/medicine-reminders/prescriptions/${prescriptionId}/submit-timings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  reviewSchedule: async (scheduleId, payload) => {
    const res = await fetch(`/medicine-reminders/schedules/${scheduleId}/review`, {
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
    const res = await fetch(`/medicine-reminders/my${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  },

  recordAction: async (reminderId, payload) => {
    const res = await fetch(`/medicine-reminders/${reminderId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload)
    });
    return handleResponse(res);
  },

  getDoctorMonitoring: async () => {
    const res = await fetch('/medicine-reminders/doctor/monitoring', {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(res);
  }
};
