import api from './axiosInstance';

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login:    (data) => api.post('/auth/login', data),
  logout:         () => api.post('/auth/logout'),
  refresh:  (token) => api.post('/auth/refresh', {}, { headers: { Authorization: `Bearer ${token}` } }),
  getMe:          () => api.get('/auth/me'),
  updateMe: (data) => api.put('/auth/me', data),
  verifyEmail:  (token) => api.get(`/auth/verify-email/${token}`),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword:  (token, password) => api.post(`/auth/reset-password/${token}`, { password }),
  changePassword: (data) => api.post('/auth/change-password', data),
  getLoginActivity: () => api.get('/auth/login-activity'),
  googleOAuth: () => api.get('/auth/google'),
};
