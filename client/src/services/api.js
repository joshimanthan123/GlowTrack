// GlowTrack API Services Client
// Interfaces endpoints via local Vite dev proxy setup

const getAuthHeaders = () => {
  const token = localStorage.getItem('glowtrack_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

const handleResponse = async (response) => {
  if (!response.ok) {
    let errorMessage = 'An error occurred';
    try {
      const errData = await response.json();
      errorMessage = errData.message || errorMessage;
    } catch (e) {
      // response might not be JSON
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

  logout: () => {
    localStorage.removeItem('glowtrack_token');
    localStorage.removeItem('glowtrack_user');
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
  getLogs: async () => {
    const res = await fetch('/skinlog', {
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

  uploadPhoto: async (formData) => {
    const res = await fetch('/photo', {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: formData
    });
    return handleResponse(res);
  },

  deleteLog: async (id) => {
    const res = await fetch(`/skinlog/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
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

  cancelAppointment: async (id) => {
    const res = await fetch(`/appointment/${id}/cancel`, {
      method: 'PATCH',
      headers: { ...getAuthHeaders() }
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
  }
};
