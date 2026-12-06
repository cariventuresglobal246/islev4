// src/AuthContext.jsx
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabaseClient';
import { isEntityAccount } from './authAccountType';

export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const lastAppliedRef = useRef({ userId: null, token: null });

  useEffect(() => {
    const applySession = (session) => {
      if (session?.user && isEntityAccount(session.user)) {
        supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setUser(null);
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        lastAppliedRef.current = { userId: null, token: null };
        return;
      }

      const nextUserId = session?.user?.id ?? null;
      const nextToken = session?.access_token ?? null;
      const prev = lastAppliedRef.current;
      if (prev.userId === nextUserId && prev.token === nextToken) return;

      lastAppliedRef.current = { userId: nextUserId, token: nextToken };
      if (session?.user) {
        setUser(session.user);
        localStorage.setItem('access_token', session.access_token);
      } else {
        setUser(null);
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
      }
    };

    // 1. Check active session on initial load
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        applySession(session);
      } catch (error) {
        console.error("Session check error:", error);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // 2. Listen for changes (SignIn, SignOut, TokenRefresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (import.meta.env.DEV && event !== "TOKEN_REFRESHED") {
        console.log("Auth Event:", event);
      }
      applySession(session);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    // Rely on Login.jsx to call supabase.auth.signInWithPassword.
    // The listener above will detect the change automatically.
    return true; 
  };

  const logout = async () => {
    await supabase.auth.signOut();
    // The listener above will handle state cleanup
    navigate('/login', { replace: true });
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
