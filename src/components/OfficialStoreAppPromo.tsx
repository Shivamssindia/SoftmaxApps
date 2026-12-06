"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Download, X } from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { ShimmerBox, ShimmerImage } from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { triggerDirectDownload } from "@/lib/download-client";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type { AppArtifact, AppListing } from "@/types/store";

const BAR_DISMISS_KEY = "softmax_apps_bottom_bar_dismissed_v2";

const noopSubscribe = () => () => {};

function getIsAndroidSnapshot(): boolean {
  return /Android/i.test(navigator.userAgent || "");
}

function getBarDismissedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(BAR_DISMISS_KEY) === "1";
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
        wrapperClassName={`${sizeClass} shrink-0 ${roundedClass} shadow-xs ring-1 ring-slate-200 dark:ring-white/15`}
        className="h-full w-full object-cover"
        fallback={
          <div
            className={`flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} bg-gradient-to-br ${app.iconGradient} text-sm font-extrabold text-white shadow-xs`}
          >
            {app.iconText}
          </div>
        }
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center ${roundedClass} bg-gradient-to-br ${app.iconGradient} text-sm font-extrabold text-white shadow-xs`}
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
  const { user, loading: authLoading, setAuthModalOpen, trackDownload } =
    useStoreAuth();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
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
    () => true
  );
  const [barDismissedState, setBarDismissedState] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const barDismissed = initialBarDismissed || barDismissedState;

  const officialApp = useMemo(() => resolveOfficialStoreApp(apps), [apps]);
  const androidArtifact = useMemo(
    () => pickPreferredAndroidArtifact(officialApp),
    [officialApp]
  );

  const dismissBar = () => {
    setBarDismissedState(true);
    try {
      window.localStorage.setItem(BAR_DISMISS_KEY, "1");
    } catch {
      // Ignore
    }
  };

  const handleDownloadOfficialApp = async () => {
    if (!officialApp || !androidArtifact || authLoading) return;

    if (!user) {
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
      triggerDirectDownload(href);
    } finally {
      window.setTimeout(() => setDownloading(false), 900);
    }
  };

  // Only show a gentle, non-intrusive bottom bar on Android mobile devices if not dismissed
  if (!mounted || !isAndroidDevice || barDismissed) return null;

  const appName = officialApp?.name || "Softmax Apps";

  return (
    <aside
      aria-label="Get Softmax Apps for Android"
      className="fixed bottom-3 inset-x-3 z-40 sm:left-auto sm:right-5 sm:w-[380px]"
    >
      {loading && !officialApp ? (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-[#111827]/95">
          <ShimmerBox className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <ShimmerBox className="h-3.5 w-32 rounded-md" />
            <ShimmerBox className="h-3 w-44 rounded-md" />
          </div>
          <ShimmerBox className="h-8 w-20 shrink-0 rounded-xl" />
        </div>
      ) : (
        <div className="relative flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 pr-9 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-[#111827]/95 dark:shadow-black/70">
          <button
            type="button"
            onClick={dismissBar}
            className="absolute right-2 top-2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Dismiss Android app bar"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <Link
            href={officialApp ? `/apps/${officialApp.slug}` : "/android"}
            className="shrink-0"
          >
            <OfficialAppIcon
              app={officialApp}
              sizeClass="h-10 w-10"
              roundedClass="rounded-xl"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {appName}
              </span>
              <VerificationBadge
                tier={officialApp?.publisherTier ?? "softmax"}
                publisherName={officialApp?.publisherName ?? "Softmax"}
              />
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {androidArtifact
                ? `Android App • v${androidArtifact.version} • ${androidArtifact.sizeLabel}`
                : "Get our Android mobile app"}
            </p>
          </div>

          {officialApp && androidArtifact ? (
            <button
              type="button"
              onClick={() => void handleDownloadOfficialApp()}
              disabled={downloading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloading ? "Starting..." : "Get App"}</span>
            </button>
          ) : (
            <Link
              href="/android"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Get App</span>
            </Link>
          )}
        </div>
      )}
    </aside>
  );
}
