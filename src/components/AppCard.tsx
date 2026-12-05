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
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-[#0D131F]/90 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[#111929] hover:shadow-2xl hover:shadow-black/40">
      <div>
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/apps/${app.slug}`}
            className="flex min-w-0 items-center gap-3.5"
          >
            {resolvedIconSrc ? (
              <ShimmerImage
                src={resolvedIconSrc}
                alt={app.name}
                wrapperClassName="h-14 w-14 shrink-0 rounded-2xl shadow-lg ring-1 ring-white/10"
                className="h-14 w-14 object-cover"
                fallback={
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-lg font-extrabold tracking-tight text-white shadow-lg`}
                  >
                    {app.iconText}
                  </div>
                }
              />
            ) : (
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-lg font-extrabold tracking-tight text-white shadow-lg`}
              >
                {app.iconText}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-base font-bold text-white transition group-hover:text-emerald-300">
                  {app.name}
                </h3>
                <VerificationBadge
                  tier={app.publisherTier}
                  publisherName={app.publisherName}
                />
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-400">
                {app.publisherName} • {app.category}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => void toggleSave(app.id)}
            className={`shrink-0 rounded-xl p-2 transition ${
              isSaved
                ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30"
                : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
            }`}
            aria-label={isSaved ? "Remove from library" : "Save to library"}
            title={isSaved ? "Saved in Library" : "Save to Library"}
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? "fill-emerald-400" : ""}`}
            />
          </button>
        </div>

        <Link href={`/apps/${app.slug}`} className="mt-3.5 block">
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-300">
            {app.tagline}
          </p>
        </Link>

        <div className="mt-4">
          <PlatformPills platforms={app.platforms} compact />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
            {app.reviewCount > 0
              ? `${app.rating.toFixed(1)} (${app.reviewCount})`
              : "New"}
          </span>
          <span>{formatCompactCount(app.downloadCount)} downloads</span>
          {primaryArtifact ? (
            <span className="hidden rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 sm:inline">
              v{primaryArtifact.version}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/apps/${app.slug}`}
            className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={() => onQuickDownload(app)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
              isSoftmax
                ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                : "bg-sky-500 text-slate-950 hover:bg-sky-400"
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
