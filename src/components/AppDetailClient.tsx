"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  History,
  Lock,
  MessageSquarePlus,
  Pencil,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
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

  // Review composer state (1 review per user, with edit & delete)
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
      <div className="min-h-screen bg-[#070B12] text-slate-100">
        <Navbar />
        <AppDetailSkeleton embedded />
        <Footer />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100">
        <Navbar />
        <main className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4">
          <h1 className="text-2xl font-bold text-white">App not found</h1>
          <p className="text-sm text-slate-400">
            This application is not published on Softmax Apps yet.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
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
  const requiresAuth = !app.isOfficialStoreApp;

  const handleDownload = async () => {
    if (!activeArtifact) return;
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
      window.open(href, "_blank", "noopener,noreferrer");
    } finally {
      setTimeout(() => setDownloading(false), 900);
    }
  };

  const handleShare = async () => {
    try {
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
        setReviewNotice("Thanks! Your review has been published.");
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
      setReviewNotice("Your review has been deleted.");
      setTimeout(() => setReviewNotice(null), 3000);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Store</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleSave(app.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                isSaved
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35"
                  : "border border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.08]"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? "fill-emerald-400" : ""}`}
              />
              <span>{isSaved ? "Saved" : "Save"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Link Copied</span>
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

        {/* Hero App Header + Platform Build Matrix */}
        <section className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {resolveDriveImageSrc(app.iconUrl, app.iconDriveFileId, "w400") ? (
                <ShimmerImage
                  src={resolveDriveImageSrc(
                    app.iconUrl,
                    app.iconDriveFileId,
                    "w400"
                  )}
                  alt={app.name}
                  wrapperClassName="h-24 w-24 shrink-0 rounded-3xl shadow-2xl ring-1 ring-white/15"
                  className="h-24 w-24 object-cover"
                  fallback={
                    <div
                      className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br ${app.iconGradient} text-3xl font-black text-white shadow-2xl`}
                    >
                      {app.iconText}
                    </div>
                  }
                />
              ) : (
                <div
                  className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br ${app.iconGradient} text-3xl font-black text-white shadow-2xl`}
                >
                  {app.iconText}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge
                    tier={app.publisherTier}
                    variant="pill"
                    publisherName={app.publisherName}
                  />
                  <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 ring-1 ring-white/10">
                    {app.category}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {app.name}
                  </h1>
                  <VerificationBadge
                    tier={app.publisherTier}
                    publisherName={app.publisherName}
                  />
                </div>

                <p className="text-sm font-medium text-slate-400">
                  {app.developerCredit} • Publisher: {app.publisherName}
                </p>
              </div>
            </div>

            {/* Key Metrics Bar */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-[#0D131F] p-4">
              <div>
                <div className="flex items-center gap-1 text-lg font-bold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-300" />
                  <span>{realReviewCount > 0 ? realRating.toFixed(1) : "—"}</span>
                </div>
                <p className="text-xs text-slate-400">
                  {realReviewCount} {realReviewCount === 1 ? "rating" : "ratings"}
                </p>
              </div>
              <div className="border-x border-white/10 px-4">
                <div className="text-lg font-bold text-white">
                  {formatCompactCount(app.downloadCount)}
                </div>
                <p className="text-xs text-slate-400">Downloads</p>
              </div>
              <div className="pl-2">
                <div className="text-lg font-bold text-emerald-300">
                  {activeArtifact?.sizeLabel || "Multi-Device"}
                </div>
                <p className="text-xs text-slate-400">
                  {activeArtifact ? `v${activeArtifact.version}` : "Latest"}
                </p>
              </div>
            </div>

            {/* About */}
            <div className="rounded-3xl border border-white/10 bg-[#0D131F]/80 p-6">
              <h2 className="text-base font-bold text-white">About this app</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                {app.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {app.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Preview Screens */}
            {app.screenshots.length > 0 ? (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-white">
                  App Screenshots
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {app.screenshots.map((shot, idx) => {
                    const shotSrc = resolveDriveImageSrc(
                      shot.imageUrl,
                      shot.driveFileId,
                      "w1200"
                    );
                    return shotSrc ? (
                      <div
                        key={`${shot.title}-${idx}`}
                        className="group relative overflow-hidden rounded-3xl border border-white/10 bg-[#0D131F]"
                      >
                        <ShimmerImage
                          src={shotSrc}
                          alt={shot.title || `Screenshot ${idx + 1}`}
                          wrapperClassName="h-56 w-full"
                          className="h-56 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                        {(shot.title || shot.subtitle) ? (
                          <div className="border-t border-white/10 bg-black/50 px-4 py-2.5">
                            {shot.title ? (
                              <h3 className="text-xs font-bold text-white">
                                {shot.title}
                              </h3>
                            ) : null}
                            {shot.subtitle ? (
                              <p className="text-[11px] text-slate-300">
                                {shot.subtitle}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div
                        key={`${shot.title}-${idx}`}
                        className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br ${shot.gradient} p-5 min-h-[170px] flex flex-col justify-end`}
                      >
                        <div className="absolute right-4 top-4 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white/80">
                          Preview {idx + 1}
                        </div>
                        <h3 className="text-base font-bold text-white">
                          {shot.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-300">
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
              <div className="space-y-3">
                <h2 className="text-base font-bold text-white">
                  App Video Preview
                </h2>
                <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0D131F]">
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
          </div>

          {/* Right Column: Build Picker + Security Transparency + Changelog */}
          <div className="lg:col-span-5 space-y-6">
            {/* Multi-Platform Download Card */}
            <div className="rounded-3xl border border-white/15 bg-[#0D131F] p-6 shadow-2xl">
              <h2 className="text-base font-bold text-white">
                Choose Your Device &amp; Download
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Pick your phone or computer below to download the official app.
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
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? isSoftmax
                            ? "border-emerald-400/60 bg-emerald-500/10"
                            : "border-sky-400/60 bg-sky-500/10"
                          : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${meta.badgeClass}`}
                          >
                            <PlatformIcon
                              platform={artifact.platform}
                              className="h-3 w-3"
                            />
                            <span>{meta.shortLabel}</span>
                          </span>
                          <span className="truncate text-sm font-semibold text-white">
                            {device.title}
                          </span>
                          {device.badge ? (
                            <span className="shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              {device.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          Version {artifact.version} • {artifact.sizeLabel} •{" "}
                          {artifact.minRequirements}
                        </p>
                      </div>
                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                          selected
                            ? isSoftmax
                              ? "border-emerald-400 bg-emerald-400"
                              : "border-sky-400 bg-sky-400"
                            : "border-slate-600"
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
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition active:scale-[0.99] ${
                      isSoftmax
                        ? "bg-emerald-500 hover:bg-emerald-400 shadow-emerald-500/25"
                        : "bg-sky-500 hover:bg-sky-400 shadow-sky-500/25"
                    }`}
                  >
                    {!requiresAuth || user ? (
                      <Download className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    <span>
                      {requiresAuth && !user
                        ? `Sign in with Google to Download (${activeArtifact.sizeLabel})`
                        : downloading
                        ? "Starting Download..."
                        : `Download for ${activeMeta.shortLabel} (${activeArtifact.sizeLabel})`}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/35 p-3 text-xs text-slate-300">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Verified Safe Download • Checked by Softmax Security
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Privacy & Permissions Transparency */}
            <div className="rounded-3xl border border-white/10 bg-[#0D131F]/80 p-6">
              <div className="flex items-center gap-2 text-base font-bold text-white">
                <Lock className="h-4 w-4 text-emerald-400" />
                <h2>Privacy &amp; Permissions</h2>
              </div>
              <div className="mt-3 space-y-2">
                {app.privacyHighlights.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 text-xs text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              {app.permissions.length > 0 ? (
                <div className="mt-4 border-t border-white/10 pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    App Permissions
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {app.permissions.map((perm) => (
                      <li key={perm} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* Release Changelog */}
            {app.changelog.length > 0 ? (
              <div className="rounded-3xl border border-white/10 bg-[#0D131F]/80 p-6">
                <div className="flex items-center gap-2 text-base font-bold text-white">
                  <History className="h-4 w-4 text-sky-400" />
                  <h2>What&apos;s New</h2>
                </div>
                <div className="mt-4 space-y-4">
                  {app.changelog.map((entry) => (
                    <div
                      key={entry.version}
                      className="border-l-2 border-emerald-500/40 pl-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">
                          v{entry.version}
                        </span>
                        <span className="text-slate-400">{entry.date}</span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                        {entry.notes.map((note) => (
                          <li key={note}>• {note}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Reviews Section */}
        <section className="mt-12 rounded-3xl border border-white/10 bg-[#0D131F]/80 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-white">
                Ratings &amp; Reviews
              </h2>
              <p className="text-xs text-slate-400">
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
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-100"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>Sign in with Google to Review</span>
              </button>
            ) : null}
          </div>

          {realReviewCount > 0 ? (
            <div className="mt-5 grid gap-5 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-4 flex flex-col items-center justify-center border-b border-white/10 pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
                <span className="text-4xl font-black tracking-tight text-white">
                  {realRating.toFixed(1)}
                </span>
                <div className="mt-1 flex items-center gap-1 text-amber-300">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= Math.round(realRating)
                          ? "fill-amber-300 text-amber-300"
                          : "text-slate-600"
                      }`}
                    />
                  ))}
                </div>
                <span className="mt-1 text-xs text-slate-400">
                  {realReviewCount} {realReviewCount === 1 ? "review" : "reviews"}
                </span>
              </div>
              <div className="sm:col-span-8 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = ratingBreakdown[star] ?? 0;
                  const pct = Math.round((count / realReviewCount) * 100);
                  return (
                    <div key={star} className="flex items-center gap-3 text-xs">
                      <span className="w-6 font-semibold text-slate-300">
                        {star} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-slate-400">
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
              className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-200">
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
                            ? "fill-amber-300 text-amber-300"
                            : "text-slate-600"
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
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
              />
              <div className="flex items-center justify-between gap-2">
                {reviewNotice ? (
                  <span className="text-xs text-emerald-300">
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
                      className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/5"
                    >
                      Cancel
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    disabled={submittingReview || !comment.trim()}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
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
            <p className="mt-4 text-xs text-emerald-300">{reviewNotice}</p>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-400">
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
                    className={`rounded-2xl border p-4 ${
                      isMine
                        ? "border-emerald-500/35 bg-emerald-500/[0.04]"
                        : "border-white/10 bg-white/[0.02]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {rev.userPhoto ? (
                          <ShimmerImage
                            src={rev.userPhoto}
                            alt={rev.userName}
                            wrapperClassName="h-8 w-8 shrink-0 rounded-full"
                            className="h-8 w-8 object-cover"
                            fallback={
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
                                {rev.userName.slice(0, 2).toUpperCase()}
                              </span>
                            }
                          />
                        ) : (
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
                            {rev.userName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <p className="text-xs font-semibold text-white">
                            {rev.userName}
                            {isMine ? (
                              <span className="ml-1.5 text-[10px] font-bold text-emerald-400">
                                (You)
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {(PLATFORM_META[rev.platformUsed]?.shortLabel ||
                              "Android")}{" "}
                            •{" "}
                            {rev.updatedAt
                              ? `Edited ${rev.updatedAt}`
                              : rev.createdAt}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 text-amber-300">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-3.5 w-3.5 fill-amber-300"
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      {rev.comment}
                    </p>
                    {isMine ? (
                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-white/10 pt-2.5">
                        <button
                          type="button"
                          disabled={submittingReview}
                          onClick={() => handleEditReview(rev)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={submittingReview}
                          onClick={() => void handleDeleteReview(rev)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15"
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

      <Footer officialApp={officialApp} />
      <OfficialStoreAppPromo apps={officialApp ? [officialApp] : []} />
      <AuthModal />
    </div>
  );
}
