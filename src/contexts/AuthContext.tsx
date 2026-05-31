'use client';

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import type { OnboardingPayload } from '@/app/api/users/me/route';

export type AuthUser = { id: string; username: string; email?: string };

type AuthCtx = {
  user: AuthUser | null;
  loading: boolean;
  needsSurvey: boolean;
  login: (username: string, password: string) => Promise<{ error?: string; field?: string }>;
  register: (username: string, email: string, password: string) => Promise<{ error?: string; field?: string }>;
  logout: () => Promise<void>;
  completeProfile: (payload: OnboardingPayload) => Promise<{ error?: string }>;
};

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSurvey, setNeedsSurvey] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user ?? null);
        if (data.user) setNeedsSurvey(!data.profileComplete);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error, field: data.field };
    setUser(data.user);
    // After login, re-check profile completeness
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => { if (d.user) setNeedsSurvey(!d.profileComplete); })
      .catch(() => {});
    return {};
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error, field: data.field };
    setUser(data.user);
    setNeedsSurvey(true); // new users always need survey
    return {};
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setNeedsSurvey(false);
  }, []);

  const completeProfile = useCallback(async (payload: OnboardingPayload) => {
    const res = await fetch('/api/users/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error };
    setNeedsSurvey(false);
    return {};
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, needsSurvey, login, register, logout, completeProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
