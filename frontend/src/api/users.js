import api from './axios';

export const usersApi = {
  getMe: () => api.get('/users/me').then((r) => r.data.data),
  updateMe: (payload) => api.patch('/users/me', payload).then((r) => r.data.data),
  uploadAvatar: (file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return api
      .post('/users/me/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data);
  },
  getSummary: () => api.get('/users/me/summary').then((r) => r.data.data),
  getMyListings: (params) => api.get('/users/me/listings', { params }).then((r) => r.data),
  exportData: () => api.get('/users/me/export').then((r) => r.data.data),
  getPublicProfile: (id) => api.get(`/users/${id}/public`).then((r) => r.data.data),
};
