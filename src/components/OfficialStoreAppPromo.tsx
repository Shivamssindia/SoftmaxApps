"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { ShimmerBox, ShimmerImage } from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type { AppArtifact, AppListing } from "@/types/store";

const POPUP_DISMISS_KEY = "softmax_apps_mobile_popup_dismissed";
const BAR_DISMISS_KEY = "softmax_apps_bottom_bar_dismissed";

const noopSubscribe = () => () => {};

function subscribeWindowResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function getIsPhoneSnapshot(): boolean {
  const ua = navigator.userAgent || "";
  const mobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  return mobileUa || window.innerWidth < 768;
}

function getIsAndroidSnapshot(): boolean {
  return /Android/i.test(navigator.userAgent || "");
}

function getBarDismissedSnapshot(): boolean {
  try {
    return window.sessionStorage.getItem(BAR_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function resolveOfficialStoreApp(
  apps: AppListing[]
): AppListing | null {
  const explicit = apps.find(
    (a) => a.isOfficialStoreApp && a.status !== "archived"
  );
  if (explicit) return explicit;

  const bySlug = apps.find(
    (a) =>
      (a.slug === "softmax-apps" || a.slug === "softmax-android-store") &&
      a.status !== "archived"
  );
  return bySlug ?? null;
}

export function pickPreferredAndroidArtifact(
  app: AppListing | null
): AppArtifact | undefined {
  if (!app || app.artifacts.length === 0) return undefined;
  const androidBuilds = app.artifacts.filter((a) => a.platform === "android");
  if (androidBuilds.length === 0) return app.artifacts[0];
  return (
    androidBuilds.find(
      (a) => a.architecture === "arm64-v8a" || a.abiLabel === "64"
    ) ?? androidBuilds[0]
  );
}

export function OfficialAppIcon({
  app,
  sizeClass = "h-12 w-12",
  roundedClass = "rounded-2xl",
}: {
  app: AppListing | null;
  sizeClass?: string;
  roundedClass?: string;
}) {
  if (!app) {
    return <BrandLogo sizeClass={sizeClass} roundedClass={roundedClass} />;
  }

  const iconSrc = resolveDriveImageSrc(
    app.iconUrl,
    app.iconDriveFileId,
    "w400"
  );

  if (iconSrc) {
    return (
      <ShimmerImage
        src={iconSrc}
        alt={app.name}
        wrapperClassName={`${sizeClass} shrink-0 ${roundedClass} shadow-lg ring-1 ring-white/15`}
        className="h-full w-full object-cover"
        fallback={
          <div
            className={`flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} bg-gradient-to-br ${app.iconGradient} text-sm font-extrabold text-white shadow-lg`}
          >
            {app.iconText}
          </div>
        }
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} bg-gradient-to-br ${app.iconGradient} text-sm font-extrabold text-white shadow-lg`}
    >
      {app.iconText}
    </div>
  );
}

export function OfficialStoreAppPromo({
  apps,
  loading = false,
}: {
  apps: AppListing[];
  loading?: boolean;
}) {
  const { user, setAuthModalOpen, trackDownload } = useStoreAuth();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const isPhone = useSyncExternalStore(
    subscribeWindowResize,
    getIsPhoneSnapshot,
    () => false
  );
  const isAndroidDevice = useSyncExternalStore(
    noopSubscribe,
    getIsAndroidSnapshot,
    () => false
  );
  const initialBarDismissed = useSyncExternalStore(
    noopSubscribe,
    getBarDismissedSnapshot,
    () => false
  );
  const [popupOpen, setPopupOpen] = useState(false);
  const [barDismissedState, setBarDismissedState] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const barDismissed = initialBarDismissed || barDismissedState;

  const officialApp = useMemo(() => resolveOfficialStoreApp(apps), [apps]);
  const androidArtifact = useMemo(
    () => pickPreferredAndroidArtifact(officialApp),
    [officialApp]
  );

  useEffect(() => {
    if (!mounted || !isPhone || loading) return;
    try {
      if (window.sessionStorage.getItem(POPUP_DISMISS_KEY) === "1") {
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const timer = window.setTimeout(() => {
      setPopupOpen(true);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [mounted, isPhone, loading]);

  const dismissPopup = () => {
    setPopupOpen(false);
    try {
      window.sessionStorage.setItem(POPUP_DISMISS_KEY, "1");
    } catch {
      // Ignore
    }
  };

  const dismissBar = () => {
    setBarDismissedState(true);
    try {
      window.sessionStorage.setItem(BAR_DISMISS_KEY, "1");
    } catch {
      // Ignore
    }
  };

  const handleDownloadOfficialApp = async () => {
    if (!officialApp || !androidArtifact) return;

    if (!officialApp.isOfficialStoreApp && !user) {
      dismissPopup();
      setAuthModalOpen(true);
      return;
    }

    setDownloading(true);
    try {
      let tokenParam = "";
      if (user) {
        const idToken = await user.getIdToken();
        await trackDownload(
          officialApp,
          androidArtifact.platform,
          androidArtifact.version
        );
        tokenParam = `&token=${encodeURIComponent(idToken)}`;
      }
      const href = `/api/download/${encodeURIComponent(
        officialApp.id
      )}?artifactId=${encodeURIComponent(androidArtifact.id)}${tokenParam}`;
      window.open(href, "_blank", "noopener,noreferrer");
    } finally {
      window.setTimeout(() => setDownloading(false), 900);
    }
  };

  if (!mounted) return null;

  const appName = officialApp?.name || "Softmax Apps";
  const appTagline =
    officialApp?.tagline ||
    "Install the official Softmax Apps Android app for 1-tap APK installs & auto updates.";

  return (
    <>
      {/* 1. Mobile Phone Download Popup */}
      {popupOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-md sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="softmax-mobile-popup-title"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-emerald-500/30 bg-[#0D131F] p-6 text-slate-100 shadow-2xl shadow-black/80">
            <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-44 rounded-full bg-sky-500/15 blur-3xl" />

            <button
              type="button"
              onClick={dismissPopup}
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close Softmax Apps download popup"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  <span>Softmax Apps</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                  <Smartphone className="h-3 w-3 text-sky-400" />
                  <span>
                    {isAndroidDevice ? "Android Ready" : "Android APK"}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <OfficialAppIcon
                  app={officialApp}
                  sizeClass="h-16 w-16"
                  roundedClass="rounded-2xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2
                      id="softmax-mobile-popup-title"
                      className="truncate text-lg font-extrabold text-white"
                    >
                      {appName}
                    </h2>
                    <VerificationBadge
                      tier={officialApp?.publisherTier ?? "softmax"}
                      publisherName={officialApp?.publisherName ?? "Softmax"}
                    />
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                    {appTagline}
                  </p>
                  {androidArtifact ? (
                    <p className="mt-1 text-[11px] font-medium text-emerald-300">
                      v{androidArtifact.version} • {androidArtifact.sizeLabel} •
                      Official APK
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-300">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">Verified</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="truncate">Auto Update</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  <Download className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">Fast APK</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {officialApp && androidArtifact ? (
                  <button
                    type="button"
                    onClick={() => void handleDownloadOfficialApp()}
                    disabled={downloading}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {downloading
                        ? "Starting APK Download..."
                        : `Download ${appName} (${androidArtifact.sizeLabel})`}
                    </span>
                  </button>
                ) : (
                  <Link
                    href="/android"
                    onClick={dismissPopup}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
                  >
                    <Download className="h-4 w-4" />
                    <span>Browse Android Apps</span>
                  </Link>
                )}

                <div className="flex items-center gap-2">
                  {officialApp ? (
                    <Link
                      href={`/apps/${officialApp.slug}`}
                      onClick={dismissPopup}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                    >
                      <span>App Details</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={dismissPopup}
                    className="flex-1 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-xs font-medium text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
                  >
                    Continue on Web
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. Sticky Bottom Download Bar (slides up from bottom for Android users) */}
      {!popupOpen && !barDismissed ? (
        <aside
          aria-label="Download Softmax Apps for Android"
          className="fixed bottom-3 inset-x-3 z-40 sm:left-auto sm:right-5 sm:w-[400px]"
        >
          {loading && !officialApp ? (
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0D131F]/95 p-3 shadow-2xl backdrop-blur-xl">
              <ShimmerBox className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <ShimmerBox className="h-3.5 w-32 rounded-md" />
                <ShimmerBox className="h-3 w-44 rounded-md" />
              </div>
              <ShimmerBox className="h-9 w-24 shrink-0 rounded-xl" />
            </div>
          ) : (
            <div className="relative flex items-center gap-3 rounded-2xl border border-emerald-500/35 bg-[#0D131F]/95 p-3 pr-9 shadow-2xl shadow-black/70 backdrop-blur-xl">
              <button
                type="button"
                onClick={dismissBar}
                className="absolute right-2 top-2 rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                aria-label="Dismiss Android app download bar"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <Link
                href={officialApp ? `/apps/${officialApp.slug}` : "/android"}
                className="shrink-0"
              >
                <OfficialAppIcon
                  app={officialApp}
                  sizeClass="h-11 w-11"
                  roundedClass="rounded-xl"
                />
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-white">
                    {appName}
                  </span>
                  <VerificationBadge
                    tier={officialApp?.publisherTier ?? "softmax"}
                    publisherName={officialApp?.publisherName ?? "Softmax"}
                  />
                </div>
                <p className="truncate text-[11px] text-slate-400">
                  {androidArtifact
                    ? `Android APK • v${androidArtifact.version} • ${androidArtifact.sizeLabel}`
                    : "Get Softmax Apps for Android"}
                </p>
              </div>

              {officialApp && androidArtifact ? (
                <button
                  type="button"
                  onClick={() => void handleDownloadOfficialApp()}
                  disabled={downloading}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{downloading ? "Starting..." : "Download"}</span>
                </button>
              ) : (
                <Link
                  href="/android"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Get App</span>
                </Link>
              )}
            </div>
          )}
        </aside>
      ) : null}
    </>
  );
}
