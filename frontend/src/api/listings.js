import api from './axios';

export const listingsApi = {
  search: (params, signal) => api.get('/listings', { params, signal }).then((r) => r.data),
  getRecent: () => api.get('/listings/recent').then((r) => r.data.data),
  getBySlug: (slug) => api.get(`/listings/${encodeURIComponent(slug)}`).then((r) => r.data.data),
  getPrivate: (id) => api.get(`/listings/${id}/private`).then((r) => r.data.data),
  getMatches: (id) => api.get(`/listings/${id}/matches`).then((r) => r.data.data),
  create: (dataObj, files = [], onUploadProgress) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(dataObj));
    files.forEach((f) => fd.append('photos', f));
    return api
      .post('/listings', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      .then((r) => r.data.data);
  },
  update: (id, dataObj, files = [], onUploadProgress) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(dataObj));
    files.forEach((f) => fd.append('photos', f));
    return api
      .patch(`/listings/${id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      .then((r) => r.data.data);
  },
  close: (id, reason) => api.post(`/listings/${id}/close`, { reason }).then((r) => r.data.data),
  renew: (id) => api.post(`/listings/${id}/renew`).then((r) => r.data.data),
  archive: (id) => api.post(`/listings/${id}/archive`).then((r) => r.data.data),
  unarchive: (id) => api.post(`/listings/${id}/unarchive`).then((r) => r.data.data),
  remove: (id) => api.delete(`/listings/${id}`).then((r) => r.data.data),
  dismissMatch: (matchId) => api.post(`/matches/${matchId}/dismiss`).then((r) => r.data.data),
  inviteToClaim: (matchId) => api.post(`/matches/${matchId}/invite`).then((r) => r.data.data),
};
