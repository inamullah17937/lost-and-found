import api from './axios';

export const conversationsApi = {
  startInquiry: (listingId, payload) =>
    api.post(`/listings/${listingId}/inquiries`, payload).then((r) => r.data.data),
  list: () => api.get('/conversations').then((r) => r.data.data),
  getMessages: (id, params) => api.get(`/conversations/${id}/messages`, { params }).then((r) => r.data.data),
  sendMessage: (id, payload) => api.post(`/conversations/${id}/messages`, payload).then((r) => r.data.data),
  markRead: (id) => api.post(`/conversations/${id}/read`).then((r) => r.data.data),
  toggleBlock: (id) => api.post(`/conversations/${id}/block`).then((r) => r.data.data),
  getUnreadCount: () => api.get('/conversations/unread-count').then((r) => r.data.data),
};
