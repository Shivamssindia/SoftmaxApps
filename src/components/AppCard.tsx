"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, Download, Star } from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { PlatformPills } from "@/components/PlatformPills";
import { ShimmerImage } from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type { AppListing } from "@/types/store";

interface AppCardProps {
  app: AppListing;
  onQuickDownload: (app: AppListing) => void;
}

export function formatCompactCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return String(count);
}

export function AppCard({ app, onQuickDownload }: AppCardProps) {
  const { savedAppIds, toggleSave } = useStoreAuth();
  const isSaved = savedAppIds.includes(app.id);
  const primaryArtifact = app.artifacts[0];
  const isSoftmax = app.publisherTier === "softmax";
  const resolvedIconSrc = resolveDriveImageSrc(
    app.iconUrl,
    app.iconDriveFileId,
    "w400"
  );

  return (
    <article className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5 dark:border-white/[0.08] dark:bg-[#111827] dark:hover:border-white/20 dark:hover:bg-[#151E2E]">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2.5">
          <Link
            href={`/apps/${app.slug}`}
            className="flex min-w-0 flex-1 items-center gap-3.5"
          >
            {resolvedIconSrc ? (
              <ShimmerImage
                src={resolvedIconSrc}
                alt={app.name}
                wrapperClassName="h-14 w-14 shrink-0 rounded-2xl shadow-xs ring-1 ring-slate-200/80 dark:ring-white/10"
                className="h-14 w-14 object-cover"
                fallback={
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-lg font-extrabold tracking-tight text-white shadow-xs`}
                  >
                    {app.iconText}
                  </div>
                }
              />
            ) : (
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-lg font-extrabold tracking-tight text-white shadow-xs`}
              >
                {app.iconText}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-[15px] font-bold tracking-tight text-slate-900 transition group-hover:text-emerald-700 sm:text-base dark:text-white dark:group-hover:text-emerald-300">
                  {app.name}
                </h3>
                <VerificationBadge
                  tier={app.publisherTier}
                  publisherName={app.publisherName}
                />
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                {app.publisherName} • {app.category}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => void toggleSave(app.id)}
            className={`shrink-0 rounded-xl p-2 transition ${
              isSaved
                ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-white/5 dark:hover:text-slate-200"
            }`}
            aria-label={isSaved ? "Remove from saved" : "Save app"}
            title={isSaved ? "Saved" : "Save app"}
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? "fill-emerald-500 dark:fill-emerald-400" : ""}`}
            />
          </button>
        </div>

        <Link href={`/apps/${app.slug}`} className="mt-3.5 block">
          <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
            {app.tagline}
          </p>
        </Link>

        <div className="mt-3.5">
          <PlatformPills platforms={app.platforms} compact />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-white/[0.08]">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-600 dark:text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500 dark:fill-amber-300 dark:text-amber-300" />
            {app.reviewCount > 0
              ? `${app.rating.toFixed(1)} (${app.reviewCount})`
              : "New"}
          </span>
          <span className="truncate">
            {formatCompactCount(app.downloadCount)} DLs
          </span>
          {primaryArtifact ? (
            <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:inline dark:bg-white/5 dark:text-slate-300">
              v{primaryArtifact.version}
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={`/apps/${app.slug}`}
            className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={() => onQuickDownload(app)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-[0.98] ${
              isSoftmax
                ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                : "bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Get</span>
          </button>
        </div>
      </div>
    </article>
  );
}
