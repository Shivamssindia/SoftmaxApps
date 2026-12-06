"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Lock,
  MessageSquarePlus,
  Pencil,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { formatCompactCount } from "@/components/AppCard";
import { AuthModal } from "@/components/AuthModal";
import { useStoreAuth } from "@/components/AuthProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { OfficialStoreAppPromo } from "@/components/OfficialStoreAppPromo";
import {
  friendlyDeviceProfile,
  PlatformIcon,
  PLATFORM_META,
} from "@/components/PlatformPills";
import {
  AppDetailSkeleton,
  ShimmerImage,
} from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { triggerDirectDownload } from "@/lib/download-client";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import {
  deleteAppReview,
  fetchAppBySlug,
  fetchAppReviews,
  fetchStoreApps,
  submitAppReview,
  updateAppReview,
} from "@/lib/store-service";
import type { AppArtifact, AppListing, AppReview } from "@/types/store";

function extractDriveId(urlOrId?: string): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

function formatReadableDate(raw?: string): string {
  if (!raw) return "Recently";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AppDetailClient({
  slug,
  initialApp,
  initialOfficialApp = null,
  initialReviews,
}: {
  slug: string;
  initialApp: AppListing | null;
  initialOfficialApp?: AppListing | null;
  initialReviews: AppReview[];
}) {
  const {
    user,
    loading: authLoading,
    savedAppIds,
    toggleSave,
    trackDownload,
    setAuthModalOpen,
  } = useStoreAuth();

  const [app, setApp] = useState<AppListing | null>(initialApp);
  const [officialApp, setOfficialApp] = useState<AppListing | null>(
    initialOfficialApp
  );
  const [loadingApp, setLoadingApp] = useState<boolean>(!initialApp);
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>(
    initialApp?.artifacts.find((a) => a.platform !== "web" && a.fileType !== "web")
      ?.id || ""
  );
  const [reviews, setReviews] = useState<AppReview[]>(initialReviews);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAppBySlug(slug)
      .then((live) => {
        if (!active) return;
        if (live) {
          setApp(live);
          setSelectedArtifactId((prev) => {
            if (prev && live.artifacts.some((a) => a.id === prev)) return prev;
            return (
              live.artifacts.find(
                (a) => a.platform !== "web" && a.fileType !== "web"
              )?.id || ""
            );
          });
          fetchAppReviews(live.id).then((liveReviews) => {
            if (active) {
              setReviews(liveReviews);
            }
          });
        }
        setLoadingApp(false);
      })
      .catch(() => {
        if (active) setLoadingApp(false);
      });
    fetchStoreApps()
      .then((all) => {
        if (!active) return;
        const found =
          all.find((a) => a.isOfficialStoreApp) ??
          all.find(
            (a) =>
              a.slug === "softmax-apps" || a.slug === "softmax-android-store"
          ) ??
          null;
        setOfficialApp(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);

  const visibleArtifacts = useMemo(
    () =>
      (app?.artifacts ?? []).filter(
        (a) => a.platform !== "web" && a.fileType !== "web"
      ),
    [app]
  );

  const activeArtifact: AppArtifact | undefined = useMemo(
    () =>
      visibleArtifacts.find((a) => a.id === selectedArtifactId) ??
      visibleArtifacts[0],
    [visibleArtifacts, selectedArtifactId]
  );

  const lightboxImages = useMemo(() => {
    if (!app) return [];
    return app.screenshots
      .map((shot, idx) => {
        const src = resolveDriveImageSrc(
          shot.imageUrl,
          shot.driveFileId,
          "w1200"
        );
        if (!src) return null;
        return {
          src,
          title: shot.title || `${app.name} Preview ${idx + 1}`,
          subtitle: shot.subtitle || "",
        };
      })
      .filter(
        (item): item is { src: string; title: string; subtitle: string } =>
          item !== null
      );
  }, [app]);

  const goPrevImage = useCallback(() => {
    if (lightboxImages.length <= 1) return;
    setLightboxIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + lightboxImages.length) % lightboxImages.length
    );
  }, [lightboxImages.length]);

  const goNextImage = useCallback(() => {
    if (lightboxImages.length <= 1) return;
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + 1) % lightboxImages.length
    );
  }, [lightboxImages.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft") goPrevImage();
      if (e.key === "ArrowRight") goNextImage();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, goPrevImage, goNextImage]);

  const myReview = useMemo(
    () =>
      user
        ? reviews.find((r) => r.userId === user.uid || r.id === user.uid) ?? null
        : null,
    [reviews, user]
  );

  const realReviewCount = reviews.length;
  const realRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const total = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    return Number((total / reviews.length).toFixed(1));
  }, [reviews]);

  const ratingBreakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
      counts[star] = (counts[star] ?? 0) + 1;
    }
    return counts;
  }, [reviews]);

  if (loadingApp) {
    return (
      <div className="min-h-screen w-full overflow-x-clip bg-[#F6F8FB] text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
        <Navbar />
        <AppDetailSkeleton embedded />
        <Footer />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen w-full overflow-x-clip bg-[#F6F8FB] text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
        <Navbar />
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            App not found
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            This app is not available in Softmax Apps right now.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white dark:bg-emerald-500 dark:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Store</span>
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const videoDriveId =
    app.videoDriveFileId || extractDriveId(app.videoUrl || "");

  const activeMeta = activeArtifact
    ? PLATFORM_META[activeArtifact.platform] || PLATFORM_META.other
    : PLATFORM_META.other;

  const isSaved = savedAppIds.includes(app.id);
  const isSoftmax = app.publisherTier === "softmax";
  const requiresAuth = true;

  const handleDownload = async () => {
    if (!activeArtifact || authLoading) return;
    if (requiresAuth && !user) {
      setAuthModalOpen(true);
      return;
    }
    setDownloading(true);
    try {
      let tokenParam = "";
      if (user) {
        const idToken = await user.getIdToken();
        await trackDownload(
          app,
          activeArtifact.platform,
          activeArtifact.version
        );
        tokenParam = `&token=${encodeURIComponent(idToken)}`;
      }
      const href = `/api/download/${encodeURIComponent(
        app.id
      )}?artifactId=${encodeURIComponent(activeArtifact.id)}${tokenParam}`;
      triggerDirectDownload(href);
    } finally {
      window.setTimeout(() => setDownloading(false), 900);
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: app.name,
          text: app.tagline,
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !app) {
      setAuthModalOpen(true);
      return;
    }
    const clean = comment.trim();
    if (!clean) return;

    setSubmittingReview(true);
    try {
      if (editingReviewId && myReview) {
        const updatedAt = await updateAppReview(app.id, myReview.id, {
          rating,
          comment: clean,
          userName: user.displayName || user.email || "Verified User",
          userPhoto: user.photoURL,
        });
        setReviews((prev) =>
          prev.map((r) =>
            r.id === myReview.id
              ? { ...r, rating, comment: clean, updatedAt }
              : r
          )
        );
        setEditingReviewId(null);
        setComment("");
        setRating(5);
        setReviewNotice("Your review has been updated.");
      } else {
        const created = await submitAppReview({
          appId: app.id,
          userId: user.uid,
          userName: user.displayName || user.email || "Verified User",
          userPhoto: user.photoURL,
          rating,
          comment: clean,
          platformUsed: activeArtifact?.platform ?? "android",
        });
        setReviews((prev) => [
          created,
          ...prev.filter((r) => r.userId !== user.uid && r.id !== user.uid),
        ]);
        setComment("");
        setRating(5);
        setReviewNotice("Thanks! Your review is live.");
      }
      setTimeout(() => setReviewNotice(null), 3000);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleEditReview = (rev: AppReview) => {
    setEditingReviewId(rev.id);
    setRating(rev.rating);
    setComment(rev.comment);
  };

  const handleDeleteReview = async (rev: AppReview) => {
    if (!user || !app) return;
    setSubmittingReview(true);
    try {
      await deleteAppReview(app.id, rev.id, user.uid);
      setReviews((prev) =>
        prev.filter((r) => r.id !== rev.id && r.userId !== user.uid)
      );
      if (editingReviewId === rev.id) {
        setEditingReviewId(null);
        setComment("");
        setRating(5);
      }
      setReviewNotice("Your review was deleted.");
      setTimeout(() => setReviewNotice(null), 3000);
    } finally {
      setSubmittingReview(false);
    }
  };

  const DownloadCard = (
    <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">
        Choose Your Device
      </h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Select your device below and tap download.
      </p>

      <div className="mt-4 space-y-2">
        {visibleArtifacts.map((artifact) => {
          const selected = artifact.id === activeArtifact?.id;
          const meta =
            PLATFORM_META[artifact.platform] || PLATFORM_META.other;
          const device = friendlyDeviceProfile(artifact);
          return (
            <button
              key={artifact.id}
              type="button"
              onClick={() => setSelectedArtifactId(artifact.id)}
              className={`flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-2xl border p-3.5 text-left transition ${
                selected
                  ? isSoftmax
                    ? "border-emerald-500 bg-emerald-50/70 dark:border-emerald-400/60 dark:bg-emerald-500/10"
                    : "border-sky-500 bg-sky-50/70 dark:border-sky-400/60 dark:bg-sky-500/10"
                  : "border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${meta.badgeClass}`}
                  >
                    <PlatformIcon
                      platform={artifact.platform}
                      className="h-3 w-3"
                    />
                    <span>{meta.shortLabel}</span>
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {device.title}
                  </span>
                  {device.badge ? (
                    <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                      {device.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">
                  Version {artifact.version} • {artifact.sizeLabel} •{" "}
                  {artifact.minRequirements}
                </p>
              </div>
              <span
                className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                  selected
                    ? isSoftmax
                      ? "border-emerald-600 bg-emerald-600 dark:border-emerald-400 dark:bg-emerald-400"
                      : "border-sky-600 bg-sky-600 dark:border-sky-400 dark:bg-sky-400"
                    : "border-slate-300 dark:border-slate-600"
                }`}
              />
            </button>
          );
        })}
      </div>

      {activeArtifact ? (
        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 ${
              isSoftmax
                ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                : "bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            }`}
          >
            {!requiresAuth || user ? (
              <Download className="h-4 w-4 shrink-0" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {requiresAuth && !user
                ? `Sign in to Download (${activeArtifact.sizeLabel})`
                : downloading
                ? "Starting Download..."
                : `Download for ${activeMeta.shortLabel} (${activeArtifact.sizeLabel})`}
            </span>
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:border-white/10 dark:bg-black/30 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Verified Safe Download • Checked by Softmax</span>
          </div>
        </div>
      ) : null}
    </div>
  );

  const activeLightbox =
    lightboxIndex !== null ? lightboxImages[lightboxIndex] ?? null : null;

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F6F8FB] text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl px-3.5 pt-4 sm:px-6 sm:pt-7 lg:px-8">
        {/* Top Action Bar */}
        <div className="mb-4 flex items-center justify-between gap-2 sm:mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-3.5 dark:border-white/10 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Back to Store</span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleSave(app.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:px-3.5 ${
                isSaved
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/35"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/10"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? "fill-emerald-500 dark:fill-emerald-400" : ""}`}
              />
              <span>{isSaved ? "Saved" : "Save"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-3.5 dark:border-white/10 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-white/10"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    Copied
                  </span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main Responsive Layout */}
        <section className="grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-7">
          {/* Left Content Column */}
          <div className="min-w-0 w-full space-y-5 lg:col-span-7">
            {/* App Hero Card */}
            <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-7 dark:border-white/[0.08] dark:bg-[#111827]">
              <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-5">
                {resolveDriveImageSrc(app.iconUrl, app.iconDriveFileId, "w400") ? (
                  <ShimmerImage
                    src={resolveDriveImageSrc(
                      app.iconUrl,
                      app.iconDriveFileId,
                      "w400"
                    )}
                    alt={app.name}
                    wrapperClassName="h-16 w-16 shrink-0 rounded-2xl shadow-sm ring-1 ring-slate-200 sm:h-24 sm:w-24 sm:rounded-3xl dark:ring-white/15"
                    className="h-full w-full object-cover"
                    fallback={
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-xl font-black text-white shadow-sm sm:h-24 sm:w-24 sm:rounded-3xl sm:text-3xl`}
                      >
                        {app.iconText}
                      </div>
                    }
                  />
                ) : (
                  <div
                    className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-xl font-black text-white shadow-sm sm:h-24 sm:w-24 sm:rounded-3xl sm:text-3xl`}
                  >
                    {app.iconText}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <VerificationBadge
                      tier={app.publisherTier}
                      variant="pill"
                      publisherName={app.publisherName}
                    />
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:text-xs dark:bg-white/5 dark:text-slate-300">
                      {app.category}
                    </span>
                  </div>

                  <h1 className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                    {app.name}
                  </h1>

                  <p className="truncate text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                    By {app.publisherName}
                  </p>
                </div>
              </div>

              <p className="mt-4 break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {app.tagline}
              </p>

              {/* Key Metrics Strip */}
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-base font-bold text-amber-600 sm:text-lg dark:text-amber-300">
                    <Star className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500 dark:fill-amber-300 dark:text-amber-300" />
                    <span>{realReviewCount > 0 ? realRating.toFixed(1) : "—"}</span>
                  </div>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {realReviewCount} {realReviewCount === 1 ? "rating" : "ratings"}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                    {formatCompactCount(app.downloadCount)}
                  </div>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Downloads
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-emerald-700 sm:text-lg dark:text-emerald-300">
                    {activeArtifact?.sizeLabel || "Ready"}
                  </div>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {activeArtifact ? `Version ${activeArtifact.version}` : "Latest"}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">
                      {formatReadableDate(app.updatedAt)}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Updated
                  </p>
                </div>
              </div>
            </div>

            {/* Mobile/Tablet Download Card */}
            <div className="lg:hidden">{DownloadCard}</div>

            {/* Preview Screens */}
            {app.screenshots.length > 0 ? (
              <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    App Screenshots
                  </h2>
                  {lightboxImages.length > 0 ? (
                    <span className="text-[11px] font-medium text-slate-400">
                      Tap image to view ({lightboxImages.length})
                    </span>
                  ) : null}
                </div>

                <div className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
                  {app.screenshots.map((shot, idx) => {
                    const shotSrc = resolveDriveImageSrc(
                      shot.imageUrl,
                      shot.driveFileId,
                      "w1200"
                    );
                    const lbIdx = shotSrc
                      ? lightboxImages.findIndex((item) => item.src === shotSrc)
                      : -1;
                    return shotSrc ? (
                      <button
                        key={`${shot.title}-${idx}`}
                        type="button"
                        onClick={() => setLightboxIndex(lbIdx >= 0 ? lbIdx : 0)}
                        className="group relative w-[78%] max-w-[260px] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-left sm:w-full sm:max-w-none dark:border-white/10 dark:bg-black/30"
                      >
                        <ShimmerImage
                          src={shotSrc}
                          alt={shot.title || `Screenshot ${idx + 1}`}
                          wrapperClassName="h-44 w-full sm:h-52"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                        {shot.title || shot.subtitle ? (
                          <div className="border-t border-slate-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0D131F]">
                            {shot.title ? (
                              <h3 className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                {shot.title}
                              </h3>
                            ) : null}
                            {shot.subtitle ? (
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {shot.subtitle}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </button>
                    ) : (
                      <div
                        key={`${shot.title}-${idx}`}
                        className={`relative flex min-h-[160px] w-[78%] max-w-[260px] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br sm:w-full sm:max-w-none dark:border-white/10 ${shot.gradient} p-5`}
                      >
                        <div className="absolute right-3 top-3 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          Preview {idx + 1}
                        </div>
                        <h3 className="text-base font-bold text-white">
                          {shot.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-200">
                          {shot.subtitle}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* App Promo / Demo Video */}
            {app.videoUrl || videoDriveId ? (
              <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  App Video Preview
                </h2>
                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-white/10">
                  {videoDriveId ? (
                    <iframe
                      src={`https://drive.google.com/file/d/${encodeURIComponent(
                        videoDriveId
                      )}/preview`}
                      title={`${app.name} video preview`}
                      allow="autoplay; encrypted-media"
                      allowFullScreen
                      className="aspect-video w-full border-0 bg-black"
                    />
                  ) : (
                    <video
                      src={app.videoUrl}
                      controls
                      playsInline
                      className="aspect-video w-full bg-black object-contain"
                    />
                  )}
                </div>
              </div>
            ) : null}

            {/* About */}
            <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                About this app
              </h2>
              <p className="mt-2.5 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {app.description}
              </p>
              {app.tags.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {app.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Sidebar Column */}
          <div className="min-w-0 w-full space-y-5 lg:sticky lg:top-24 lg:col-span-5">
            {/* Desktop Download Card */}
            <div className="hidden lg:block">{DownloadCard}</div>

            {/* Release Changelog */}
            {app.changelog.length > 0 ? (
              <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <History className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <h2>What&apos;s New</h2>
                </div>
                <div className="mt-4 space-y-4">
                  {app.changelog.map((entry, idx) => (
                    <div
                      key={`${entry.version}-${idx}`}
                      className="border-l-2 border-emerald-500/40 pl-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          Version {entry.version}
                        </span>
                        <span className="shrink-0 text-slate-500 dark:text-slate-400">
                          {formatReadableDate(entry.date)}
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1 break-words text-xs text-slate-600 dark:text-slate-300">
                        {entry.notes.map((note) => (
                          <li key={note}>• {note}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Privacy & Permissions Transparency */}
            <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-white/[0.08] dark:bg-[#111827]">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Lock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <h2>Safety &amp; Permissions</h2>
              </div>
              <div className="mt-3 space-y-2">
                {app.privacyHighlights.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="break-words">{item}</span>
                  </div>
                ))}
              </div>
              {app.permissions.length > 0 ? (
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-white/10">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    App Permissions
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {app.permissions.map((perm) => (
                      <li key={perm} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" />
                        <span className="break-words">{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Reviews Section */}
        <section className="mt-8 w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:mt-10 sm:p-8 dark:border-white/[0.08] dark:bg-[#111827]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Ratings &amp; Reviews
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {realReviewCount > 0
                  ? `${realRating.toFixed(1)} average from ${realReviewCount} verified review${
                      realReviewCount === 1 ? "" : "s"
                    }`
                  : "Feedback from verified Softmax Apps users"}
              </p>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 sm:w-auto dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>Sign in to Review</span>
              </button>
            ) : null}
          </div>

          {realReviewCount > 0 ? (
            <div className="mt-5 grid gap-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12 sm:items-center dark:border-white/10 dark:bg-black/25">
              <div className="flex flex-col items-center justify-center border-b border-slate-200 pb-4 sm:col-span-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4 dark:border-white/10">
                <span className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                  {realRating.toFixed(1)}
                </span>
                <div className="mt-1 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= Math.round(realRating)
                          ? "fill-amber-500 text-amber-500 dark:fill-amber-300 dark:text-amber-300"
                          : "text-slate-300 dark:text-slate-600"
                      }`}
                    />
                  ))}
                </div>
                <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {realReviewCount} {realReviewCount === 1 ? "review" : "reviews"}
                </span>
              </div>
              <div className="space-y-1.5 sm:col-span-8">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = ratingBreakdown[star] ?? 0;
                  const pct = Math.round((count / realReviewCount) * 100);
                  return (
                    <div key={star} className="flex items-center gap-3 text-xs">
                      <span className="w-6 shrink-0 font-semibold text-slate-700 dark:text-slate-300">
                        {star} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all dark:bg-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right text-slate-500 dark:text-slate-400">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {user && (!myReview || editingReviewId) ? (
            <form
              onSubmit={handleReviewSubmit}
              className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-black/25"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {editingReviewId
                    ? "Editing your review"
                    : `Reviewing as ${user.displayName || user.email}`}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= rating
                            ? "fill-amber-500 text-amber-500 dark:fill-amber-300 dark:text-amber-300"
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience with this app..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-400/50"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                {reviewNotice ? (
                  <span className="text-xs text-emerald-700 dark:text-emerald-300">
                    {reviewNotice}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    One review per account • {activeMeta.shortLabel}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  {editingReviewId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReviewId(null);
                        setComment("");
                        setRating(5);
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    >
                      Cancel
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    disabled={submittingReview || !comment.trim()}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                  >
                    {submittingReview
                      ? "Saving..."
                      : editingReviewId
                      ? "Update Review"
                      : "Post Review"}
                  </button>
                </div>
              </div>
            </form>
          ) : null}

          {reviewNotice && myReview && !editingReviewId ? (
            <p className="mt-4 text-xs text-emerald-700 dark:text-emerald-300">
              {reviewNotice}
            </p>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No reviews posted yet. Be the first to review {app.name}!
              </p>
            ) : (
              reviews.map((rev) => {
                const isMine = Boolean(
                  user && (rev.userId === user.uid || rev.id === user.uid)
                );
                return (
                  <div
                    key={rev.id}
                    className={`min-w-0 overflow-hidden rounded-2xl border p-4 ${
                      isMine
                        ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/35 dark:bg-emerald-500/[0.04]"
                        : "border-slate-200 bg-slate-50/50 dark:border-white/10 dark:bg-white/[0.02]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {rev.userPhoto ? (
                          <ShimmerImage
                            src={rev.userPhoto}
                            alt={rev.userName}
                            wrapperClassName="h-8 w-8 shrink-0 rounded-full"
                            className="h-8 w-8 object-cover"
                            fallback={
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-white">
                                {rev.userName.slice(0, 2).toUpperCase()}
                              </span>
                            }
                          />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-white">
                            {rev.userName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {rev.userName}
                            {isMine ? (
                              <span className="ml-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                (You)
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {PLATFORM_META[rev.platformUsed]?.shortLabel ||
                              "Android"}{" "}
                            •{" "}
                            {rev.updatedAt
                              ? `Edited ${formatReadableDate(rev.updatedAt)}`
                              : formatReadableDate(rev.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 text-amber-500 dark:text-amber-300">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-3.5 w-3.5 fill-amber-500 dark:fill-amber-300"
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-3 break-words text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {rev.comment}
                    </p>
                    {isMine ? (
                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200 pt-2.5 dark:border-white/10">
                        <button
                          type="button"
                          disabled={submittingReview}
                          onClick={() => handleEditReview(rev)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={submittingReview}
                          onClick={() => void handleDeleteReview(rev)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {/* Screenshot Lightbox with Left / Right Navigation */}
      {activeLightbox && lightboxIndex !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {activeLightbox.title}
                </p>
                {activeLightbox.subtitle ? (
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {activeLightbox.subtitle}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {lightboxImages.length > 1 ? (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {lightboxIndex + 1} / {lightboxImages.length}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
                  aria-label="Close image preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-[260px] flex-1 items-center justify-center bg-slate-950 p-2 sm:p-4">
              {lightboxImages.length > 1 ? (
                <button
                  type="button"
                  onClick={goPrevImage}
                  aria-label="Previous screenshot"
                  className="absolute left-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white shadow-lg backdrop-blur-md transition hover:bg-black/85 active:scale-95 sm:left-4 sm:h-11 sm:w-11"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : null}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeLightbox.src}
                alt={activeLightbox.title}
                className="max-h-[68vh] w-auto max-w-full rounded-lg object-contain"
              />

              {lightboxImages.length > 1 ? (
                <button
                  type="button"
                  onClick={goNextImage}
                  aria-label="Next screenshot"
                  className="absolute right-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white shadow-lg backdrop-blur-md transition hover:bg-black/85 active:scale-95 sm:right-4 sm:h-11 sm:w-11"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              ) : null}
            </div>

            {lightboxImages.length > 1 ? (
              <div className="flex items-center justify-center gap-1.5 border-t border-slate-200 bg-white px-4 py-2.5 dark:border-white/10 dark:bg-[#0E1420]">
                {lightboxImages.map((item, idx) => (
                  <button
                    key={`${item.src}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`View screenshot ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === lightboxIndex
                        ? "w-6 bg-emerald-600 dark:bg-emerald-400"
                        : "w-2 bg-slate-300 hover:bg-slate-400 dark:bg-white/20 dark:hover:bg-white/40"
                    }`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <Footer officialApp={officialApp} />
      <OfficialStoreAppPromo apps={officialApp ? [officialApp] : []} />
      <AuthModal />
    </div>
  );
}
