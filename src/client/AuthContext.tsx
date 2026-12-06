import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { PublicUser } from '../shared/types';
import { apiRequest, setMemoryToken } from './api';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  relatedEntityId: string | null;
  isRead: boolean;
  createdAt: string;
}

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  devVerificationCode: string | null;
  notifications: NotificationItem[];
  unreadCount: number;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ user: PublicUser; verificationRequired: boolean }>;
  register: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    passwordConfirm: string;
    major: string;
    classStanding: string;
    username?: string;
  }) => Promise<{ user: PublicUser; devCode?: string }>;
  verifyEmail: (code: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [devVerificationCode, setDevVerificationCode] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/api/notifications',
      );
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: PublicUser | null; token?: string; devCode?: string }>(
        '/api/auth/me',
      );
      if (!data.user) {
        setUser(null);
        setMemoryToken(null);
        return;
      }
      if (data.token) setMemoryToken(data.token);
      setUser(data.user);
      if (data.devCode) setDevVerificationCode(data.devCode);
      if (data.user.emailVerifiedAt) {
        await refreshNotifications();
      }
    } catch {
      setUser(null);
      setMemoryToken(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{
      user: PublicUser;
      token: string;
      verificationRequired: boolean;
      devCode?: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setMemoryToken(data.token);
    setUser(data.user);
    if (data.devCode) setDevVerificationCode(data.devCode);
    if (data.user.emailVerifiedAt) {
      await refreshNotifications();
    }
    return { user: data.user, verificationRequired: data.verificationRequired };
  };

  const register = async (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    passwordConfirm: string;
    major: string;
    classStanding: string;
    username?: string;
  }) => {
    const data = await apiRequest<{
      user: PublicUser;
      token: string;
      verification: { devCode?: string };
    }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    setMemoryToken(data.token);
    setUser(data.user);
    if (data.verification?.devCode) {
      setDevVerificationCode(data.verification.devCode);
    }
    return { user: data.user, devCode: data.verification?.devCode };
  };

  const verifyEmail = async (code: string) => {
    const data = await apiRequest<{ user: PublicUser }>('/api/auth/verify-email', {
      method: 'POST',
      body: { code },
    });
    setUser(data.user);
    setDevVerificationCode(null);
    await refreshNotifications();
    return data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setMemoryToken(null);
      setUser(null);
      setNotifications([]);
      setUnreadCount(0);
    }
  };

  const markNotificationRead = async (id: string) => {
    await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        devVerificationCode,
        notifications,
        unreadCount,
        refreshUser,
        refreshNotifications,
        login,
        register,
        verifyEmail,
        logout,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
