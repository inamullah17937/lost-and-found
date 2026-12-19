import api from './axios';

export const adminApi = {
  getStats: () => api.get('/admin/stats').then((r) => r.data.data),
  getTrends: (days = 30) => api.get('/admin/stats/trends', { params: { days } }).then((r) => r.data.data),

  listListings: (params) => api.get('/admin/listings', { params }).then((r) => r.data),
  hideListing: (id, reason) => api.post(`/admin/listings/${id}/hide`, { reason }).then((r) => r.data.data),
  unhideListing: (id, reason = '') => api.post(`/admin/listings/${id}/unhide`, { reason }).then((r) => r.data.data),
  restoreListing: (id, reason = '') => api.post(`/admin/listings/${id}/restore`, { reason }).then((r) => r.data.data),
  approveListing: (id) => api.post(`/admin/listings/${id}/approve`).then((r) => r.data.data),
  editListing: (id, payload) => api.patch(`/admin/listings/${id}`, payload).then((r) => r.data.data),

  listDisputedClaims: (params) => api.get('/admin/claims', { params }).then((r) => r.data),
  resolveClaim: (id, payload) => api.post(`/admin/claims/${id}/resolve`, payload).then((r) => r.data.data),

  listReports: (params) => api.get('/admin/reports', { params }).then((r) => r.data),
  getReport: (id) => api.get(`/admin/reports/${id}`).then((r) => r.data.data),
  updateReport: (id, payload) => api.patch(`/admin/reports/${id}`, payload).then((r) => r.data.data),
  actOnReport: (id, payload) => api.post(`/admin/reports/${id}/action`, payload).then((r) => r.data.data),

  listUsers: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  getUser: (id) => api.get(`/admin/users/${id}`).then((r) => r.data.data),
  suspendUser: (id, payload) => api.post(`/admin/users/${id}/suspend`, payload).then((r) => r.data.data),
  reactivateUser: (id) => api.post(`/admin/users/${id}/reactivate`).then((r) => r.data.data),
  forceLogout: (id) => api.post(`/admin/users/${id}/force-logout`).then((r) => r.data.data),
  changeRole: (id, role) => api.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data.data),

  listCategories: () => api.get('/admin/categories').then((r) => r.data.data),
  createCategory: (payload) => api.post('/admin/categories', payload).then((r) => r.data.data),
  updateCategory: (id, payload) => api.patch(`/admin/categories/${id}`, payload).then((r) => r.data.data),

  getSettings: () => api.get('/admin/settings').then((r) => r.data.data),
  updateSettings: (payload) => api.patch('/admin/settings', payload).then((r) => r.data.data),

  listAuditLogs: (params) => api.get('/admin/audit-logs', { params }).then((r) => r.data),
  listContactMessages: (params) => api.get('/admin/contact-messages', { params }).then((r) => r.data),
  markContactHandled: (id, handled = true) =>
    api.patch(`/admin/contact-messages/${id}`, { handled }).then((r) => r.data.data),
};
