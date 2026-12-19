import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let onSessionExpiredHandler = null;
let onAccountSuspendedHandler = null;

export const registerAuthHandlers = ({ onSessionExpired, onAccountSuspended }) => {
  onSessionExpiredHandler = onSessionExpired;
  onAccountSuspendedHandler = onAccountSuspended;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.error?.code;
    const url = error?.config?.url || '';

    // Never trigger session-expired redirect during initial /auth/me hydration or explicit login/logout
    const isAuthCheck = url.includes('/auth/me') || url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthCheck && onSessionExpiredHandler) {
      onSessionExpiredHandler();
    } else if (status === 403 && code === 'ACCOUNT_SUSPENDED' && onAccountSuspendedHandler) {
      onAccountSuspendedHandler(error?.response?.data?.error?.message);
    }

    return Promise.reject(error);
  }
);

export default api;
