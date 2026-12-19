import React, { createContext, useCallback, useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { registerAuthHandlers } from '../api/axios';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suspendedNotice, setSuspendedNotice] = useState('');

  const hydrate = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      setSuspendedNotice('');
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403 || !status) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    registerAuthHandlers({
      onSessionExpired: () => {
        setUser(null);
        const current = window.location.pathname + window.location.search;
        const isPublicAuth =
          current.startsWith('/login') ||
          current.startsWith('/register') ||
          current.startsWith('/session-expired');
        if (!isPublicAuth) {
          window.location.assign(`/session-expired?next=${encodeURIComponent(current)}`);
        }
      },
      onAccountSuspended: (msg) => {
        setUser(null);
        setSuspendedNotice(msg || 'Your account has been suspended.');
      },
    });
  }, []);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data);
    setSuspendedNotice('');
    return data;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setUser(data);
    setSuspendedNotice('');
    return data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  };

  const refreshUser = async () => {
    const me = await authApi.me();
    setUser(me);
    return me;
  };

  const isStaff = user?.role === 'moderator' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isStaff,
        isAdmin,
        suspendedNotice,
        clearSuspendedNotice: () => setSuspendedNotice(''),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
