"use client";

import React, { useState } from "react";
import { Download, Lock, ShieldCheck, X } from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import {
  friendlyDeviceProfile,
  PlatformIcon,
  PLATFORM_META,
} from "@/components/PlatformPills";
import { ShimmerImage } from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { triggerDirectDownload } from "@/lib/download-client";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type { AppArtifact, AppListing } from "@/types/store";

interface QuickDownloadModalProps {
  app: AppListing | null;
  onClose: () => void;
}

export function QuickDownloadModal({ app, onClose }: QuickDownloadModalProps) {
  const { user, loading, setAuthModalOpen, trackDownload } = useStoreAuth();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (!app) return null;

  const visibleArtifacts = app.artifacts.filter(
    (a) => a.platform !== "web" && a.fileType !== "web"
  );

  const requiresAuth = true;

  const handleDownload = async (artifact: AppArtifact) => {
    if (loading) return;
    if (requiresAuth && !user) {
      onClose();
      setAuthModalOpen(true);
      return;
    }
    setDownloadingId(artifact.id);
    try {
      let tokenParam = "";
      if (user) {
        const idToken = await user.getIdToken();
        await trackDownload(app, artifact.platform, artifact.version);
        tokenParam = `&token=${encodeURIComponent(idToken)}`;
      }
      const href = `/api/download/${encodeURIComponent(
        app.id
      )}?artifactId=${encodeURIComponent(artifact.id)}${tokenParam}`;
      triggerDirectDownload(href);
    } finally {
      window.setTimeout(() => setDownloadingId(null), 900);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-t-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:rounded-3xl sm:p-6 dark:border-white/10 dark:bg-[#111827] dark:text-slate-100">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label="Close download modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3.5 pr-8">
          {resolveDriveImageSrc(app.iconUrl, app.iconDriveFileId, "w400") ? (
            <ShimmerImage
              src={resolveDriveImageSrc(
                app.iconUrl,
                app.iconDriveFileId,
                "w400"
              )}
              alt={app.name}
              wrapperClassName="h-12 w-12 shrink-0 rounded-2xl ring-1 ring-slate-200 dark:ring-white/15"
              className="h-12 w-12 object-cover"
              fallback={
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-base font-bold text-white`}
                >
                  {app.iconText}
                </div>
              }
            />
          ) : (
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-base font-bold text-white`}
            >
              {app.iconText}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3
                id="download-modal-title"
                className="truncate text-lg font-bold text-slate-900 dark:text-white"
              >
                {app.name}
              </h3>
              <VerificationBadge
                tier={app.publisherTier}
                publisherName={app.publisherName}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select your device to start downloading
            </p>
          </div>
        </div>

        {requiresAuth && !user ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>Please sign in once to download this app.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                setAuthModalOpen(true);
              }}
              className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
            >
              Sign in
            </button>
          </div>
        ) : null}

        <div className="mt-5 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
          {visibleArtifacts.map((artifact) => {
            const meta =
              PLATFORM_META[artifact.platform] || PLATFORM_META.other;
            const device = friendlyDeviceProfile(artifact);
            return (
              <div
                key={artifact.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${meta.badgeClass}`}
                      >
                        <PlatformIcon
                          platform={artifact.platform}
                          className="h-3 w-3"
                        />
                        <span>{meta.shortLabel}</span>
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {device.title}
                      </span>
                      {device.badge ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                          {device.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Version {artifact.version} • {artifact.sizeLabel} •{" "}
                      {artifact.minRequirements}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDownload(artifact)}
                    disabled={downloadingId === artifact.id}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition active:scale-[0.98] sm:w-auto ${
                      app.publisherTier === "softmax"
                        ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                        : "bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                    }`}
                  >
                    {!requiresAuth || user ? (
                      <Download className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {requiresAuth && !user
                        ? "Sign in to Download"
                        : downloadingId === artifact.id
                        ? "Downloading..."
                        : "Download"}
                    </span>
                  </button>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-500 ring-1 ring-slate-200/70 dark:bg-black/25 dark:text-slate-400 dark:ring-0">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Verified safe &amp; official download by Softmax</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
