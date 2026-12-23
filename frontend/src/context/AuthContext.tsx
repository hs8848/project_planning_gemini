import React, { createContext, useContext, useState } from 'react';
import { apiClient } from '../api/client';

interface AuthContextValue {
  token: string | null;
  userId: string | null;
  isAuthenticated: boolean;
  login: (userId: string, password: string) => Promise<void>;
  logout: (beforeLogout?: () => Promise<void>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const login = async (id: string, password: string) => {
    const res = await apiClient.login(id, password);
    setToken(res.token);
    setUserId(res.userId);
  };

  const logout = async (beforeLogout?: () => Promise<void>) => {
    if (beforeLogout) {
      await beforeLogout();
    }
    try {
      await apiClient.logout(token);
    } finally {
      setToken(null);
      setUserId(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        userId,
        isAuthenticated: Boolean(token),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
