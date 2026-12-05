"use client";

import React from "react";
import { BookmarkCheck, ShieldCheck, X, Zap } from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    triggerOneTap,
    authError,
    clearAuthError,
  } = useStoreAuth();

  if (!authModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="softmax-auth-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#0D131F] p-6 text-slate-100 shadow-2xl shadow-black/60">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" />

        <button
          type="button"
          onClick={() => {
            clearAuthError();
            setAuthModalOpen(false);
          }}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close sign in dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative">
          <div className="mb-4 flex items-center gap-2.5">
            <BrandLogo
              sizeClass="h-9 w-9"
              roundedClass="rounded-xl"
              iconSizeClass="h-4 w-4"
            />
            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              Softmax Account
            </span>
          </div>

          <h2
            id="softmax-auth-title"
            className="text-2xl font-bold tracking-tight text-white"
          >
            Sign in to Softmax Apps
          </h2>
          <p className="mt-1.5 text-sm text-slate-400">
            Save your favorite apps, write reviews, and keep track of your
            downloads across Android, iPhone, and Desktop.
          </p>

          {authError ? (
            <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {authError}
            </div>
          ) : null}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100 active:scale-[0.99]"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={triggerOneTap}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              <span>Quick Google Sign-in</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <BookmarkCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Saved apps synced</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-sky-400" />
              <span>Verified downloads</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
