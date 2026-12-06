"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  Download,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { ShimmerBox, ShimmerImage } from "@/components/ShimmerSkeletons";
import { useStoreTheme, type ThemeMode } from "@/components/ThemeProvider";

interface NavbarProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  showSavedOnly?: boolean;
  onToggleSavedOnly?: () => void;
}

const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "auto", label: "Auto", icon: Monitor },
];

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
  const { mode, setMode } = useStoreTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#0B0F17]/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-3.5 py-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 md:hidden dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10"
            aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>

          <Link href="/" className="group flex min-w-0 items-center gap-2.5">
            <div className="transition group-hover:scale-[1.03]">
              <BrandLogo sizeClass="h-9 w-9 sm:h-10 sm:w-10" roundedClass="rounded-xl sm:rounded-2xl" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
                Softmax Apps
              </span>
              <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
                Official &amp; Verified Store
              </p>
            </div>
          </Link>
        </div>

        {typeof onSearchChange === "function" ? (
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search apps, tools, categories..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-400/60 dark:focus:bg-white/[0.07]"
            />
          </div>
        ) : (
          <nav
            aria-label="Store categories"
            className="hidden items-center gap-1 text-xs md:flex"
          >
            {[
              { href: "/", label: "All Apps" },
              { href: "/mobile", label: "Mobile" },
              { href: "/android", label: "Android" },
              { href: "/desktop", label: "Desktop" },
              { href: "/ios", label: "iPhone & iPad" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Desktop Light / Dark / Auto Toggle */}
          <div
            role="group"
            aria-label="Color theme"
            className="hidden items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 sm:inline-flex dark:border-white/10 dark:bg-white/[0.04]"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  title={`${opt.label} theme`}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {user && profile?.role === "admin" ? (
            <Link
              href="/admin"
              className="hidden items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 sm:inline-flex dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Admin</span>
            </Link>
          ) : null}

          {typeof onToggleSavedOnly === "function" ? (
            <button
              type="button"
              onClick={onToggleSavedOnly}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
                showSavedOnly
                  ? "bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-slate-950"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
              }`}
              title="View saved apps"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Saved</span>
              {savedAppIds.length > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    showSavedOnly
                      ? "bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950"
                      : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                  }`}
                >
                  {savedAppIds.length}
                </span>
              ) : null}
            </button>
          ) : null}

          {loading ? (
            <ShimmerBox className="h-9 w-20 rounded-xl sm:w-28" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 text-xs font-medium text-slate-800 transition hover:bg-slate-50 sm:pr-3 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:hover:bg-white/10"
              >
                {user.photoURL ? (
                  <ShimmerImage
                    src={user.photoURL}
                    alt={user.displayName || "User avatar"}
                    wrapperClassName="h-6 w-6 shrink-0 rounded-lg sm:h-7 sm:w-7"
                    className="h-full w-full object-cover"
                    fallback={
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-[11px] font-bold text-emerald-700 sm:h-7 sm:w-7 dark:bg-emerald-500/20 dark:text-emerald-300">
                        {initials}
                      </span>
                    }
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-[11px] font-bold text-emerald-700 sm:h-7 sm:w-7 dark:bg-emerald-500/20 dark:text-emerald-300">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.displayName || user.email || "Account"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen ? (
                <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#111827] dark:shadow-black/60">
                  <div className="border-b border-slate-100 px-3 py-2.5 dark:border-white/10">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {user.displayName || "Softmax Member"}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {user.email}
                    </p>
                  </div>

                  <div className="py-2">
                    <div className="flex items-center justify-between px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-2">
                        <Bookmark className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Saved Apps
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {savedAppIds.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-2">
                        <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        Recent Downloads
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {profile?.recentDownloads.length ?? 0}
                      </span>
                    </div>
                  </div>

                  {profile && profile.recentDownloads.length > 0 ? (
                    <div className="border-t border-slate-100 px-3 py-2 dark:border-white/10">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Latest Downloads
                      </p>
                      <div className="max-h-28 space-y-1.5 overflow-y-auto">
                        {profile.recentDownloads.slice(0, 3).map((dl, idx) => (
                          <div
                            key={`${dl.appId}-${idx}`}
                            className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300"
                          >
                            <span className="truncate">{dl.appName}</span>
                            <span className="shrink-0 text-slate-400 dark:text-slate-500">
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
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Open Admin Dashboard</span>
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOut();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98] sm:px-3.5 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation & Theme Drawer */}
      {mobileNavOpen ? (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-white/10 dark:bg-[#0E1420]">
          <nav className="grid grid-cols-2 gap-2 text-xs">
            {[
              { href: "/", label: "All Apps" },
              { href: "/mobile", label: "Mobile Apps" },
              { href: "/android", label: "Android" },
              { href: "/desktop", label: "Desktop" },
              { href: "/ios", label: "iPhone & iPad" },
              ...(user && profile?.role === "admin"
                ? [{ href: "/admin", label: "Admin Dashboard" }]
                : []),
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-white/10">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Appearance
            </span>
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
