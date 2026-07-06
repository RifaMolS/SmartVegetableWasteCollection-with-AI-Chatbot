import axios from 'axios';

export const API_BASE_URL =
  process.env.REACT_APP_API_BASE_URL || 'http://localhost:8000/api/accounts';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
  const token = session?.token || session?.access;
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    if (error.response?.status === 401 && !config.skipAuth && !config._retry) {
      const session = JSON.parse(localStorage.getItem('veggieloop_session') || 'null');
      if (session?.refresh) {
        config._retry = true;
        try {
          const response = await api.post('/token/refresh/', { refresh: session.refresh }, { skipAuth: true });
          const updatedSession = { ...session, access: response.data.access };
          localStorage.setItem('veggieloop_session', JSON.stringify(updatedSession));
          config.headers.Authorization = `Bearer ${response.data.access}`;
          return api(config);
        } catch {
          // Fall through to the normal expired-session handling.
        }
      }
      localStorage.removeItem('veggieloop_session');
      window.dispatchEvent(new Event('veggieloop-session-expired'));
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (payload) => api.post('/login/', payload),
  register: (payload) => api.post('/register/', payload),
  refresh: (refresh) => api.post('/token/refresh/', { refresh }, { skipAuth: true }),
};

export const chatbotApi = {
  send: (message, history = []) => api.post('/chatbot/', { message, history }, { skipAuth: true }),
};

export const profileApi = {
  get: () => api.get('/profile/'),
  update: (payload) => api.patch('/profile/', payload),
  availability: (isAvailable) => api.patch('/profile/availability/', { is_available: isAvailable }),
};

export const usersApi = {
  list: () => api.get('/users/'),
  create: (payload) => api.post('/users/', payload),
  update: (id, payload) => api.patch(`/users/${id}/`, payload),
  delete: (id) => api.delete(`/users/${id}/`),
};

export const fertilizerManagersApi = {
  create: (payload) => api.post('/fertilizer-managers/', payload),
};

export const vegetablesApi = {
  list: () => api.get('/vegetables/'),
  create: (payload) => api.post('/vegetables/', payload),
  update: (id, payload) => api.patch(`/vegetables/${id}/`, payload),
  delete: (id) => api.delete(`/vegetables/${id}/`),
};

export const pickupTasksApi = {
  list: () => api.get('/pickup-tasks/'),
  create: (payload) => api.post('/pickup-tasks/', payload),
  update: (id, payload) => api.patch(`/pickup-tasks/${id}/`, payload),
  delete: (id) => api.delete(`/pickup-tasks/${id}/`),
  confirm: (id) => api.post(`/pickup-tasks/${id}/confirm/`, {}),
  convert: (id, payload) => api.post(`/pickup-tasks/${id}/convert/`, payload),
};

export const leavesApi = {
  list: () => api.get('/leaves/'),
  create: (payload) => api.post('/leaves/', payload),
  update: (id, payload) => api.patch(`/leaves/${id}/`, payload),
  delete: (id) => api.delete(`/leaves/${id}/`),
  approve: (id) => api.patch(`/leaves/${id}/approve/`, {}),
  reject: (id) => api.patch(`/leaves/${id}/reject/`, {}),
};

export const fertilizerStockApi = {
  list: () => api.get('/fertilizer-stock/'),
  create: (payload) => api.post('/fertilizer-stock/', payload),
  update: (id, payload) => api.patch(`/fertilizer-stock/${id}/`, payload),
  delete: (id) => api.delete(`/fertilizer-stock/${id}/`),
};

export const fertilizerReviewsApi = {
  list: (fertilizerId) => api.get(`/fertilizer-stock/${fertilizerId}/reviews/`),
  create: (fertilizerId, payload) => api.post(`/fertilizer-stock/${fertilizerId}/reviews/`, payload),
};

export const fertilizerBatchesApi = {
  list: () => api.get('/fertilizer-batches/'),
  create: (payload) => api.post('/fertilizer-batches/', payload),
  update: (id, payload) => api.patch(`/fertilizer-batches/${id}/`, payload),
  delete: (id) => api.delete(`/fertilizer-batches/${id}/`),
  complete: (id, payload) => api.post(`/fertilizer-batches/${id}/complete/`, payload),
  contributions: (id) => api.get(`/fertilizer-batches/${id}/contributions/`),
};

export const ordersApi = {
  list: () => api.get('/orders/'),
  create: (payload) => api.post('/orders/', payload),
  update: (id, payload) => api.patch(`/orders/${id}/`, payload),
  delete: (id) => api.delete(`/orders/${id}/`),
  cancel: (id, payload = {}) => api.patch(`/orders/${id}/cancel/`, payload),
  assignDriver: (id, payload) => api.patch(`/orders/${id}/assign-driver/`, payload),
  deliveryStatus: (id, payload) => api.patch(`/orders/${id}/delivery-status/`, payload),
  confirmDelivery: (id, payload = {}) => api.patch(`/orders/${id}/confirm-delivery/`, payload),
  deliveryEvents: (id) => api.get(`/orders/${id}/delivery-events/`),
  distributeWages: (id, payload) => api.post(`/orders/${id}/distribute-provider-wages/`, payload),
};

export const notificationsApi = {
  list: () => api.get('/notifications/'),
  markRead: (id) => api.patch(`/notifications/${id}/`, { is_read: true }),
};

export const providerPaymentsApi = {
  list: () => api.get('/provider-payments/'),
  create: (payload) => api.post('/provider-payments/', payload),
  update: (id, payload) => api.patch(`/provider-payments/${id}/`, payload),
  delete: (id) => api.delete(`/provider-payments/${id}/`),
  markPaid: (id, payload = {}) => api.patch(`/provider-payments/${id}/mark-paid/`, payload),
};

export const wasteVerificationsApi = {
  list: () => api.get('/waste-verifications/'),
  create: (payload) => api.post('/waste-verifications/', payload),
};

export const wasteDisputesApi = {
  list: () => api.get('/waste-disputes/'),
  providerResponse: (id, payload) => api.patch(`/waste-disputes/${id}/provider_response/`, payload),
  resolve: (id, payload) => api.patch(`/waste-disputes/${id}/resolve/`, payload),
};

export const recommendationsApi = {
  list: () => api.get('/recommendations/'),
  create: (payload) => api.post('/recommendations/', payload),
  requestStock: (id) => api.post(`/recommendations/${id}/request-stock/`, {}),
};

export const reportsApi = {
  admin: (dateFrom, dateTo) => {
    const params = {};
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    return api.get('/admin/reports/', { params });
  },
};

export const supportTicketsApi = {
  list: () => api.get('/support-tickets/'),
  create: (payload) => api.post('/support-tickets/', payload),
  update: (id, payload) => api.patch(`/support-tickets/${id}/`, payload),
  delete: (id) => api.delete(`/support-tickets/${id}/`),
};

export default api;
