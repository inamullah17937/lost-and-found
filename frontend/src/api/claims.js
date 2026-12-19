import api from './axios';

export const claimsApi = {
  create: (listingId, dataObj, files = []) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(dataObj));
    files.forEach((f) => fd.append('evidencePhotos', f));
    return api
      .post(`/listings/${listingId}/claims`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
  list: (params) => api.get('/claims', { params }).then((r) => r.data),
  getById: (id) => api.get(`/claims/${id}`).then((r) => r.data.data),
  requestInfo: (id, message) => api.post(`/claims/${id}/request-info`, { message }).then((r) => r.data.data),
  respondInfo: (id, answer) => api.post(`/claims/${id}/respond-info`, { answer }).then((r) => r.data.data),
  accept: (id, note = '') => api.post(`/claims/${id}/accept`, { note }).then((r) => r.data.data),
  reject: (id, payload) => api.post(`/claims/${id}/reject`, payload).then((r) => r.data.data),
  dispute: (id, reason) => api.post(`/claims/${id}/dispute`, { reason }).then((r) => r.data.data),
  escalate: (id, reason) => api.post(`/claims/${id}/escalate`, { reason }).then((r) => r.data.data),
  withdraw: (id) => api.post(`/claims/${id}/withdraw`).then((r) => r.data.data),
  confirmHandover: (id) => api.post(`/claims/${id}/confirm-handover`).then((r) => r.data.data),
};
