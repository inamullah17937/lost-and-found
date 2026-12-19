import api from './axios';

export const reportsApi = {
  create: (payload) => api.post('/reports', payload).then((r) => r.data.data),
};
