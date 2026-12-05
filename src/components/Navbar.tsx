"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  Download,
  LogOut,
  Search,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { ShimmerBox, ShimmerImage } from "@/components/ShimmerSkeletons";

interface NavbarProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  showSavedOnly?: boolean;
  onToggleSavedOnly?: () => void;
}

export function Navbar({
  searchQuery,
  onSearchChange,
  showSavedOnly = false,
  onToggleSavedOnly,
}: NavbarProps) {
  const {
    user,
    profile,
    loading,
    setAuthModalOpen,
    signOut,
    savedAppIds,
  } = useStoreAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const initials =
    user?.displayName
      ?.split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "SX";

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070B12]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3 group">
          <div className="transition group-hover:scale-105">
            <BrandLogo sizeClass="h-10 w-10" roundedClass="rounded-2xl" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-white">
                Softmax Apps
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Official &amp; Verified Apps
            </p>
          </div>
        </Link>

        {typeof onSearchChange === "function" ? (
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search mobile apps, desktop apps, tools..."
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] py-2 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none transition focus:border-emerald-400/50 focus:bg-white/[0.07]"
            />
          </div>
        ) : (
          <nav
            aria-label="Store categories"
            className="hidden md:flex items-center gap-1.5 text-xs"
          >
            <Link
              href="/"
              className="rounded-xl px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              All Apps
            </Link>
            <Link
              href="/mobile"
              className="rounded-xl px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              Mobile
            </Link>
            <Link
              href="/android"
              className="rounded-xl px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              Android
            </Link>
            <Link
              href="/desktop"
              className="rounded-xl px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              Desktop
            </Link>
            <Link
              href="/ios"
              className="rounded-xl px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              iPhone &amp; iPad
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-2.5">
          {user && profile?.role === "admin" ? (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Admin Console</span>
            </Link>
          ) : null}

          {typeof onToggleSavedOnly === "function" ? (
            <button
              type="button"
              onClick={onToggleSavedOnly}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                showSavedOnly
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "border border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]"
              }`}
              title="View saved apps"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Library</span>
              {savedAppIds.length > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    showSavedOnly
                      ? "bg-slate-950/20 text-slate-950"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  {savedAppIds.length}
                </span>
              ) : null}
            </button>
          ) : null}

          {loading ? (
            <ShimmerBox className="h-9 w-28 rounded-xl" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] py-1.5 pl-1.5 pr-3 text-xs font-medium text-white transition hover:bg-white/10"
              >
                {user.photoURL ? (
                  <ShimmerImage
                    src={user.photoURL}
                    alt={user.displayName || "User avatar"}
                    wrapperClassName="h-7 w-7 shrink-0 rounded-xl"
                    className="h-7 w-7 object-cover"
                    fallback={
                      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                        {initials}
                      </span>
                    }
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {user.displayName || user.email || "Account"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen ? (
                <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-white/10 bg-[#0D131F] p-2 shadow-2xl shadow-black/60">
                  <div className="border-b border-white/10 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-white">
                      {user.displayName || "Softmax Member"}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {user.email}
                    </p>
                  </div>

                  <div className="py-2">
                    <div className="flex items-center justify-between px-3 py-1.5 text-xs text-slate-300">
                      <span className="flex items-center gap-2">
                        <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
                        Saved Apps
                      </span>
                      <span className="font-semibold text-white">
                        {savedAppIds.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-1.5 text-xs text-slate-300">
                      <span className="flex items-center gap-2">
                        <Download className="h-3.5 w-3.5 text-sky-400" />
                        Recent Downloads
                      </span>
                      <span className="font-semibold text-white">
                        {profile?.recentDownloads.length ?? 0}
                      </span>
                    </div>
                  </div>

                  {profile && profile.recentDownloads.length > 0 ? (
                    <div className="border-t border-white/10 px-3 py-2">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Latest Activity
                      </p>
                      <div className="space-y-1.5 max-h-28 overflow-y-auto">
                        {profile.recentDownloads.slice(0, 3).map((dl, idx) => (
                          <div
                            key={`${dl.appId}-${idx}`}
                            className="flex items-center justify-between text-[11px] text-slate-300"
                          >
                            <span className="truncate">{dl.appName}</span>
                            <span className="shrink-0 text-slate-500">
                              v{dl.version}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {user && profile?.role === "admin" ? (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/10"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Open Admin Console</span>
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOut();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-md transition hover:bg-slate-100 active:scale-[0.98]"
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
