"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { api, type User, setAuthToken, getAuthToken } from "../lib/api";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithGoogle: (idToken: string) => Promise<void>;
  demoLogin: (email?: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check current session on mount
  useEffect(() => {
    async function loadUser() {
      try {
        const token = getAuthToken();
        if (token) {
          const res = await api.getMe();
          if (res.success && res.user) {
            setUser(res.user);
          }
        }
      } catch {
        setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, []);

  const loginWithGoogle = async (idToken: string) => {
    setLoading(true);
    try {
      const res = await api.loginWithGoogle(idToken);
      if (res.success && res.user) {
        setUser(res.user);
      }
    } finally {
      setLoading(false);
    }
  };

  /**
   * Quick 1-click test/demo login utilizing the mock ID token supported by the API
   */
  const demoLogin = async (
    email = "oliver.brown@domain.io",
    name = "Oliver Brown"
  ) => {
    setLoading(true);
    try {
      // Create a mock base64 token compatible with backend mock token handler
      const payload = {
        sub: `mock-${email.replace(/[^a-zA-Z0-9]/g, "-")}`,
        email,
        name,
        picture: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80",
      };

      const mockIdToken = `${btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${btoa(
        JSON.stringify(payload)
      )}.mockSignature`;

      const res = await api.loginWithGoogle(mockIdToken);
      if (res.success && res.user) {
        setUser(res.user);
      }
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await api.logout();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const googleClientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    "882784364757-0nka36k6451cblecv4ao5dmhfjqqhtcq.apps.googleusercontent.com";

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthContext.Provider
        value={{
          user,
          loading,
          loginWithGoogle,
          demoLogin,
          logout,
        }}
      >
        {children}
      </AuthContext.Provider>
    </GoogleOAuthProvider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
