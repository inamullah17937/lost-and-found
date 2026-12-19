import api from './axios';

export const utilityApi = {
  getCategories: () => api.get('/categories').then((r) => r.data.data),
  submitContact: (payload) => api.post('/contact', payload).then((r) => r.data.data),
  getHealth: () => api.get('/health').then((r) => r.data),
};
