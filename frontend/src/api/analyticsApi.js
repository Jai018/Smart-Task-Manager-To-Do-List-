import api from './axiosInstance';

export const analyticsApi = {
  getOverview:     () => api.get('/analytics/overview'),
  getProductivity: () => api.get('/analytics/productivity'),
  getWeekly:       () => api.get('/analytics/weekly'),
  getMonthly:      () => api.get('/analytics/monthly'),
  getTeamAnalytics: (teamId) => api.get(`/analytics/team/${teamId}`),
};

export const aiApi = {
  breakdown:  (title, description) => api.post('/ai/breakdown', { title, description }),
  priority:   (title, description) => api.post('/ai/priority', { title, description }),
  chat:       (message)            => api.post('/ai/chat', { message }),
  insights:   ()                   => api.get('/ai/insights'),
};

export const teamApi = {
  getTeams:       ()       => api.get('/teams'),
  createTeam:     (data)   => api.post('/teams', data),
  getTeam:        (id)     => api.get(`/teams/${id}`),
  updateTeam:     (id, d)  => api.put(`/teams/${id}`, d),
  deleteTeam:     (id)     => api.delete(`/teams/${id}`),
  inviteMember:   (id, email) => api.post(`/teams/${id}/invite`, { email }),
  joinTeam:       (code)   => api.post(`/teams/join/${code}`),
  removeMember:   (id, uid) => api.delete(`/teams/${id}/members/${uid}`),
  getTeamTasks:   (id)     => api.get(`/teams/${id}/tasks`),
  getTeamActivity:(id)     => api.get(`/teams/${id}/activity`),
};

export const userApi = {
  searchUsers: (q)  => api.get('/users/search', { params: { q } }),
  getUser:     (id) => api.get(`/users/${id}`),
};

export const adminApi = {
  getUsers:      (params) => api.get('/admin/users', { params }),
  changeRole:    (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  lockUser:      (id, locked) => api.put(`/admin/users/${id}/lock`, { locked }),
  deleteUser:    (id)   => api.delete(`/admin/users/${id}`),
  getAnalytics:  ()     => api.get('/admin/analytics'),
};
