"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useGoogleLogin } from "@react-oauth/google";
import { useAuth } from "../../context/AuthContext";
import { AlertCircle, Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { user, loginWithGoogle, demoLogin, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // If already logged in, redirect to dashboard
  React.useEffect(() => {
    if (user) {
      router.push("/");
    }
  }, [user, router]);

  // Hook for Google OAuth popup
  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        setIsGoogleLoading(true);
        setError(null);
        await loginWithGoogle({ accessToken: tokenResponse.access_token });
        router.push("/");
      } catch (err: any) {
        setError(err.message || "Google authentication failed.");
      } finally {
        setIsGoogleLoading(false);
      }
    },
    onError: () => {
      setIsGoogleLoading(false);
      setError("Google sign-in was cancelled or failed.");
    },
  });

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email ID.");
      return;
    }

    try {
      setError(null);
      await demoLogin(email.trim(), email.split("@")[0]);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Failed to log in.");
    }
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      {/* Centered Login Card - Exact Match to Figma Login Screen Mockup */}
      <div className="w-full max-w-[390px] bg-white rounded-2xl border border-gray-100 shadow-[0_2px_16px_rgba(0,0,0,0.04)] p-8 sm:p-10 space-y-6">
        {/* Title */}
        <div className="text-center">
          <h1 className="text-2xl sm:text-[26px] font-bold text-gray-900 tracking-tight">
            Login
          </h1>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-xs text-rose-700 flex items-center space-x-2 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="truncate">{error}</span>
          </div>
        )}

        {/* Custom Mint Green "Login with Google" Button */}
        <button
          type="button"
          disabled={loading || isGoogleLoading}
          onClick={() => {
            setError(null);
            googleLogin();
          }}
          className="w-full py-2.5 px-4 rounded-lg bg-[#EAF5EC] hover:bg-[#DDF0E0] active:bg-[#D2EBD5] text-gray-700 text-xs sm:text-[13px] font-medium flex items-center justify-center space-x-2.5 transition cursor-pointer disabled:opacity-70 border border-emerald-100/40"
        >
          {isGoogleLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>Login with Google</span>
        </button>

        {/* Divider: "or sign up through email" */}
        <div className="relative flex items-center justify-center my-5">
          <div className="border-t border-gray-200/80 w-full" />
          <span className="bg-white px-3 text-[11px] text-gray-400 font-normal shrink-0">
            or sign up through email
          </span>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailLogin} className="space-y-3.5">
          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email ID"
              className="w-full px-4 py-3 rounded-lg bg-[#F4F5F5] border border-transparent focus:border-emerald-500 focus:bg-white text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none transition"
            />
          </div>

          <div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-4 py-3 rounded-lg bg-[#F4F5F5] border border-transparent focus:border-emerald-500 focus:bg-white text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none transition"
            />
          </div>

          {/* Solid Green Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#00a854] hover:bg-[#00944a] active:bg-[#007f3e] text-white text-xs sm:text-sm font-semibold transition cursor-pointer shadow-xs flex items-center justify-center disabled:opacity-70 mt-2"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <span>Login</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
