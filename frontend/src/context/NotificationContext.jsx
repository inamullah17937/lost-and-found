import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { notificationsApi } from '../api/notifications';
import { conversationsApi } from '../api/conversations';
import { useAuth } from '../hooks/useAuth';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);

  const refreshCounts = useCallback(async () => {
    if (!user) {
      setUnreadNotifications(0);
      setUnreadMessages(0);
      setRecentNotifications([]);
      return;
    }
    try {
      const [notifCountRes, msgCountRes, listRes] = await Promise.all([
        notificationsApi.getUnreadCount(),
        conversationsApi.getUnreadCount(),
        notificationsApi.list({ limit: 8 }),
      ]);
      setUnreadNotifications(notifCountRes?.unreadCount ?? 0);
      setUnreadMessages(msgCountRes?.unreadCount ?? 0);
      setRecentNotifications(listRes?.data || []);
    } catch {
      // Ignore transient polling failures
    }
  }, [user]);

  useEffect(() => {
    refreshCounts();
    if (!user) return undefined;
    // FR-NOT-02 & FR-MSG-05: Poll unread counts every 60 seconds
    const id = setInterval(refreshCounts, 60000);
    return () => clearInterval(id);
  }, [user, refreshCounts]);

  const markOneRead = async (id) => {
    await notificationsApi.markRead(id);
    await refreshCounts();
  };

  const markAllRead = async () => {
    await notificationsApi.markAllRead();
    await refreshCounts();
  };

  return (
    <NotificationContext.Provider
      value={{
        unreadNotifications,
        unreadMessages,
        recentNotifications,
        refreshCounts,
        markOneRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
