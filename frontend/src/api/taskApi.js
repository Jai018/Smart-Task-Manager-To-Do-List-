import api from './axiosInstance';

export const taskApi = {
  getTasks:    (params) => api.get('/tasks', { params }),
  searchTasks: (q)      => api.get('/tasks/search', { params: { q } }),
  getTodayTasks:  ()    => api.get('/tasks/today'),
  getOverdueTasks: ()   => api.get('/tasks/overdue'),
  getTask:     (id)     => api.get(`/tasks/${id}`),
  createTask:  (data)   => api.post('/tasks', data),
  updateTask:  (id, data) => api.put(`/tasks/${id}`, data),
  deleteTask:  (id)     => api.delete(`/tasks/${id}`),
  updateStatus: (id, status) => api.patch(`/tasks/${id}/status`, { status }),

  // Comments
  getComments:   (taskId)          => api.get(`/tasks/${taskId}/comments`),
  addComment:    (taskId, content) => api.post(`/tasks/${taskId}/comments`, { content }),
  deleteComment: (taskId, cId)     => api.delete(`/tasks/${taskId}/comments/${cId}`),

  // Attachments
  uploadAttachment: (taskId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post(`/tasks/${taskId}/attachments`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  deleteAttachment: (taskId, fileId) => api.delete(`/tasks/${taskId}/attachments/${fileId}`),
};
