"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { api, type User, setAuthToken, getAuthToken } from "../lib/api";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithGoogle: (payload: string | { idToken?: string; accessToken?: string }) => Promise<void>;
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
        const cachedUserStr = typeof window !== "undefined" ? localStorage.getItem("user_profile") : null;
        if (cachedUserStr) {
          try {
            setUser(JSON.parse(cachedUserStr));
          } catch {}
        }

        if (token) {
          const res = await api.getMe();
          if (res.success && res.user) {
            setUser(res.user);
            if (typeof window !== "undefined") {
              localStorage.setItem("user_profile", JSON.stringify(res.user));
            }
          }
        }
      } catch (err: any) {
        // Only clear token if the server explicitly returned an auth error (401 / Invalid token).
        // If the server is offline or restarting (Failed to fetch), preserve the cached session.
        const errorMessage = String(err?.message || "");
        const isAuthError =
          errorMessage.includes("401") ||
          errorMessage.toLowerCase().includes("unauthorized") ||
          errorMessage.toLowerCase().includes("invalid");

        if (isAuthError) {
          setAuthToken(null);
          setUser(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("user_profile");
          }
        } else {
          console.warn("[Auth] Server temporarily unreachable, preserving session token and cached user.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, []);

  const loginWithGoogle = async (payload: string | { idToken?: string; accessToken?: string }) => {
    setLoading(true);
    try {
      const res = await api.loginWithGoogle(payload);
      if (res.success && res.user) {
        setUser(res.user);
        if (typeof window !== "undefined") {
          localStorage.setItem("user_profile", JSON.stringify(res.user));
        }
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
        picture: undefined,
      };

      const mockIdToken = `${btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${btoa(
        JSON.stringify(payload)
      )}.mockSignature`;

      const res = await api.loginWithGoogle(mockIdToken);
      if (res.success && res.user) {
        setUser(res.user);
        if (typeof window !== "undefined") {
          localStorage.setItem("user_profile", JSON.stringify(res.user));
        }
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
      if (typeof window !== "undefined") {
        localStorage.removeItem("user_profile");
      }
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
