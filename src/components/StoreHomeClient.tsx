"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Download,
  Filter,
  Laptop,
  Layers,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  TabletSmartphone,
  Zap,
} from "lucide-react";
import { AppCard, formatCompactCount } from "@/components/AppCard";
import { AuthModal } from "@/components/AuthModal";
import { useStoreAuth } from "@/components/AuthProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import {
  OfficialAppIcon,
  OfficialStoreAppPromo,
  pickPreferredAndroidArtifact,
  resolveOfficialStoreApp,
} from "@/components/OfficialStoreAppPromo";
import { PlatformPills } from "@/components/PlatformPills";
import { QuickDownloadModal } from "@/components/QuickDownloadModal";
import {
  AppCardSkeleton,
  ShimmerImage,
  StoreCatalogSkeleton,
} from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import { fetchStoreApps } from "@/lib/store-service";
import type { AppListing, PublisherTier } from "@/types/store";

export type StorePlatformRoute = "all" | "mobile" | "android" | "desktop" | "ios";
type TierFilter = "all" | PublisherTier;
type SortOption = "popular" | "rating" | "updated";

const PLATFORM_TABS: {
  id: StorePlatformRoute;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "all", label: "All Apps", href: "/", icon: Layers },
  { id: "mobile", label: "Mobile Apps", href: "/mobile", icon: Smartphone },
  { id: "android", label: "Android", href: "/android", icon: Smartphone },
  { id: "desktop", label: "Desktop", href: "/desktop", icon: Laptop },
  { id: "ios", label: "iPhone & iPad", href: "/ios", icon: TabletSmartphone },
];

const PLATFORM_PAGE_INFO: Record<
  Exclude<StorePlatformRoute, "all">,
  {
    title: string;
    badge: string;
    description: string;
    sectionTitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  mobile: {
    title: "Mobile Apps",
    badge: "Android & iPhone",
    description:
      "Download official and verified mobile apps for Android phones, tablets, iPhone, and iPad.",
    sectionTitle: "All Mobile Apps",
    icon: Smartphone,
  },
  android: {
    title: "Android Apps",
    badge: "Android Phones & Tablets",
    description:
      "Browse and download all official and verified Android apps directly to your phone.",
    sectionTitle: "All Android Apps",
    icon: Smartphone,
  },
  desktop: {
    title: "Desktop Apps",
    badge: "Windows, Mac & Linux",
    description:
      "Download official and verified desktop apps built for Windows, Mac, and Linux computers.",
    sectionTitle: "All Desktop Apps",
    icon: Laptop,
  },
  ios: {
    title: "iPhone & iPad Apps",
    badge: "iOS & iPadOS",
    description:
      "Official and verified Softmax and partner apps designed for iPhone and iPad.",
    sectionTitle: "All iPhone & iPad Apps",
    icon: TabletSmartphone,
  },
};

function matchesPlatformRoute(
  app: AppListing,
  route: StorePlatformRoute
): boolean {
  if (route === "all") return true;
  if (route === "mobile") {
    return app.platforms.includes("android") || app.platforms.includes("ios");
  }
  return app.platforms.includes(route);
}

export function StoreHomeClient({
  initialApps,
  initialPlatform = "all",
}: {
  initialApps: AppListing[];
  initialPlatform?: StorePlatformRoute;
}) {
  const { savedAppIds } = useStoreAuth();
  const [apps, setApps] = useState<AppListing[]>(initialApps);
  const [loadingApps, setLoadingApps] = useState(initialApps.length === 0);
  const [searchQuery, setSearchQuery] = useState("");
  const platformFilter = initialPlatform;
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [downloadTarget, setDownloadTarget] = useState<AppListing | null>(null);

  // Refresh live catalog from cloud store on mount
  useEffect(() => {
    let active = true;
    fetchStoreApps()
      .then((live) => {
        if (!active) return;
        setApps(live);
        setLoadingApps(false);
      })
      .catch(() => {
        if (active) setLoadingApps(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const platformApps = useMemo(
    () => apps.filter((app) => matchesPlatformRoute(app, platformFilter)),
    [apps, platformFilter]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    platformApps.forEach((a) => set.add(a.category));
    return ["All", ...Array.from(set).sort()];
  }, [platformApps]);

  const featuredApps = useMemo(() => {
    const list = apps.filter((a) => a.featured);
    return list.length > 0 ? list : apps.slice(0, 3);
  }, [apps]);

  const spotlightApp = featuredApps[spotlightIndex % featuredApps.length] ?? apps[0];

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = platformApps.filter((app) => {
      if (showSavedOnly && !savedAppIds.includes(app.id)) return false;
      if (tierFilter !== "all" && app.publisherTier !== tierFilter) {
        return false;
      }
      if (categoryFilter !== "All" && app.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          app.name,
          app.tagline,
          app.description,
          app.publisherName,
          app.category,
          ...app.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "rating") return b.rating - a.rating;
      if (sortBy === "updated") return b.updatedAt.localeCompare(a.updatedAt);
      return b.downloadCount - a.downloadCount;
    });
  }, [
    platformApps,
    categoryFilter,
    savedAppIds,
    searchQuery,
    showSavedOnly,
    sortBy,
    tierFilter,
  ]);

  const softmaxOfficialApps = useMemo(
    () => apps.filter((a) => a.publisherTier === "softmax").slice(0, 3),
    [apps]
  );
  const clientVerifiedApps = useMemo(
    () => apps.filter((a) => a.publisherTier === "client").slice(0, 3),
    [apps]
  );

  const isDefaultView =
    platformFilter === "all" &&
    !searchQuery.trim() &&
    tierFilter === "all" &&
    categoryFilter === "All" &&
    !showSavedOnly;

  const hasSubFilters =
    Boolean(searchQuery.trim()) ||
    tierFilter !== "all" ||
    categoryFilter !== "All" ||
    showSavedOnly;

  const resetFilters = () => {
    setSearchQuery("");
    setTierFilter("all");
    setCategoryFilter("All");
    setShowSavedOnly(false);
  };

  const officialApp = useMemo(() => resolveOfficialStoreApp(apps), [apps]);
  const officialAndroidBuild = useMemo(
    () => pickPreferredAndroidArtifact(officialApp),
    [officialApp]
  );

  const platformInfo =
    platformFilter !== "all" ? PLATFORM_PAGE_INFO[platformFilter] : null;

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showSavedOnly={showSavedOnly}
        onToggleSavedOnly={() => setShowSavedOnly((prev) => !prev)}
      />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Mobile Search Bar */}
        <div className="mb-5 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mobile apps, desktop apps, tools..."
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400/50"
            />
          </div>
        </div>

        {loadingApps && apps.length === 0 ? (
          <StoreCatalogSkeleton embedded cardCount={6} />
        ) : (
          <>
        {/* Platform Dedicated Header Banner */}
        {platformInfo ? (
          <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0E1726] via-[#0B1220] to-[#081519] p-6 sm:p-8 shadow-2xl">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>All Apps</span>
                  </Link>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <platformInfo.icon className="h-3.5 w-3.5" />
                    <span>{platformInfo.badge}</span>
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {platformInfo.title}
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                  {platformInfo.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center">
                  <div className="text-xl font-extrabold text-emerald-300">
                    {platformApps.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Verified Apps
                  </div>
                </div>
                {platformFilter === "android" || platformFilter === "mobile" ? (
                  officialApp && officialAndroidBuild ? (
                    <button
                      type="button"
                      onClick={() => setDownloadTarget(officialApp)}
                      className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                    >
                      <Download className="h-4 w-4" />
                      <span>Get {officialApp.name}</span>
                    </button>
                  ) : (
                    <Link
                      href="/android"
                      className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                    >
                      <Download className="h-4 w-4" />
                      <span>Get Softmax Apps</span>
                    </Link>
                  )
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* Hero Spotlight Section */}
        {isDefaultView && spotlightApp ? (
          <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0E1726] via-[#0B1220] to-[#081519] p-6 sm:p-8 lg:p-10 shadow-2xl">
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

            <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Featured App</span>
                  </span>
                  <VerificationBadge
                    tier={spotlightApp.publisherTier}
                    variant="pill"
                    publisherName={spotlightApp.publisherName}
                  />
                </div>

                <div className="flex items-center gap-4">
                  {resolveDriveImageSrc(
                    spotlightApp.iconUrl,
                    spotlightApp.iconDriveFileId,
                    "w400"
                  ) ? (
                    <ShimmerImage
                      src={resolveDriveImageSrc(
                        spotlightApp.iconUrl,
                        spotlightApp.iconDriveFileId,
                        "w400"
                      )}
                      alt={spotlightApp.name}
                      wrapperClassName="h-16 w-16 shrink-0 rounded-2xl shadow-xl ring-1 ring-white/15 sm:h-20 sm:w-20"
                      className="h-full w-full object-cover"
                      fallback={
                        <div
                          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${spotlightApp.iconGradient} text-2xl font-black text-white shadow-xl sm:h-20 sm:w-20`}
                        >
                          {spotlightApp.iconText}
                        </div>
                      }
                    />
                  ) : (
                    <div
                      className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${spotlightApp.iconGradient} text-2xl font-black text-white shadow-xl sm:h-20 sm:w-20`}
                    >
                      {spotlightApp.iconText}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                        {spotlightApp.name}
                      </h1>
                      <VerificationBadge
                        tier={spotlightApp.publisherTier}
                        publisherName={spotlightApp.publisherName}
                      />
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-400">
                      {spotlightApp.developerCredit} • {spotlightApp.category}
                    </p>
                  </div>
                </div>

                <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  {spotlightApp.description}
                </p>

                <PlatformPills platforms={spotlightApp.platforms} />

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setDownloadTarget(spotlightApp)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download App</span>
                  </button>
                  <Link
                    href={`/apps/${spotlightApp.slug}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    <span>View App Details</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Right Panel: Featured Switcher + Verification Guide */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-black/30 p-4 backdrop-blur-md">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Spotlight Lineup
                    </span>
                    <span className="text-xs text-slate-400">
                      {spotlightApp.reviewCount > 0
                        ? `${spotlightApp.rating.toFixed(1)} ★ (${spotlightApp.reviewCount})`
                        : "New"}{" "}
                      • {formatCompactCount(spotlightApp.downloadCount)} Downloads
                    </span>
                  </div>
                  <div className="space-y-2">
                    {featuredApps.map((item, idx) => {
                      const active = item.id === spotlightApp.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSpotlightIndex(idx)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition ${
                            active
                              ? "bg-white/10 ring-1 ring-emerald-400/40"
                              : "hover:bg-white/5"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {resolveDriveImageSrc(
                              item.iconUrl,
                              item.iconDriveFileId,
                              "w400"
                            ) ? (
                              <ShimmerImage
                                src={resolveDriveImageSrc(
                                  item.iconUrl,
                                  item.iconDriveFileId,
                                  "w400"
                                )}
                                alt={item.name}
                                wrapperClassName="h-10 w-10 shrink-0 rounded-xl ring-1 ring-white/10"
                                className="h-10 w-10 object-cover"
                                fallback={
                                  <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.iconGradient} text-xs font-bold text-white`}
                                  >
                                    {item.iconText}
                                  </div>
                                }
                              />
                            ) : (
                              <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.iconGradient} text-xs font-bold text-white`}
                              >
                                {item.iconText}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-white">
                                  {item.name}
                                </span>
                                <VerificationBadge
                                  tier={item.publisherTier}
                                  publisherName={item.publisherName}
                                />
                              </div>
                              <p className="truncate text-xs text-slate-400">
                                {item.publisherName} • {item.platforms.length}{" "}
                                device{item.platforms.length > 1 ? "s" : ""}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-300">
                            <Star className="h-3 w-3 fill-amber-300" />
                            {item.reviewCount > 0 ? item.rating.toFixed(1) : "New"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trust Legend */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTierFilter("softmax")}
                    className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-left transition hover:bg-emerald-500/15"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Official Softmax</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Apps built &amp; published by Softmax
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTierFilter("client")}
                    className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.07] p-3 text-left transition hover:bg-sky-500/15"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                      <BadgeCheck className="h-4 w-4" />
                      <span>Verified Partners</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Trusted apps for partner businesses
                    </p>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* Store Advantage Strip */}
        {platformFilter === "all" ? (
          <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Zap,
                title: "Mobile & Desktop Apps",
                desc: "Download Android, iPhone, Windows, and Mac apps directly in one place.",
                color: "text-emerald-400",
              },
              {
                icon: Lock,
                title: "Safe & Privacy First",
                desc: "Every app is security-checked, shows clear permissions, and has zero ads.",
                color: "text-sky-400",
              },
              {
                icon: CheckCircle2,
                title: "Trusted & Verified",
                desc: "Every official Softmax and partner app is verified for safe installation.",
                color: "text-emerald-400",
              },
              {
                icon: Smartphone,
                title: "Softmax Apps Mobile",
                desc: "Get our Android app to keep all your mobile apps updated automatically.",
                color: "text-amber-400",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0D131F]/70 p-4"
                >
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${item.color}`} />
                  <div>
                    <h2 className="text-xs font-bold text-white">{item.title}</h2>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>
        ) : null}

        {/* Filter & Platform Toolbar */}
        <section className="mt-8 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Platform Switcher (URL-based Links) */}
            <div className="flex flex-wrap items-center gap-2">
              {PLATFORM_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = platformFilter === tab.id;
                return (
                  <Link
                    key={tab.id}
                    href={tab.href}
                    className={`inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-slate-950 shadow-md"
                        : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Tier + Sort */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                <button
                  type="button"
                  onClick={() => setTierFilter("all")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    tierFilter === "all"
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  All Apps
                </button>
                <button
                  type="button"
                  onClick={() => setTierFilter("softmax")}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    tierFilter === "softmax"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "text-slate-400 hover:text-emerald-300"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Official</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTierFilter("client")}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    tierFilter === "client"
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-slate-400 hover:text-sky-300"
                  }`}
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  <span>Partners</span>
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort apps"
                  className="bg-transparent text-xs font-semibold text-white outline-none"
                >
                  <option value="popular" className="bg-[#0D131F]">
                    Most Popular
                  </option>
                  <option value="rating" className="bg-[#0D131F]">
                    Top Rated
                  </option>
                  <option value="updated" className="bg-[#0D131F]">
                    Recently Updated
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                      : "bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Curated Showcase Sections on Default View */}
        {isDefaultView && apps.length > 0 ? (
          <div className="mt-10 space-y-12">
            {/* Softmax Official Showcase */}
            {softmaxOfficialApps.length > 0 ? (
              <section>
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        Official Softmax Apps
                      </h2>
                      <p className="text-xs text-slate-400">
                        Apps built and maintained directly by Softmax
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTierFilter("softmax")}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    View all →
                  </button>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {softmaxOfficialApps.map((app) => (
                    <AppCard
                      key={app.id}
                      app={app}
                      onQuickDownload={setDownloadTarget}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Client Solutions Showcase */}
            {clientVerifiedApps.length > 0 ? (
              <section>
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                      <BadgeCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        Verified Partner Apps
                      </h2>
                      <p className="text-xs text-slate-400">
                        Trusted apps crafted by Softmax for partner businesses
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTierFilter("client")}
                    className="text-xs font-semibold text-sky-400 hover:text-sky-300"
                  >
                    View all →
                  </button>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {clientVerifiedApps.map((app) => (
                    <AppCard
                      key={app.id}
                      app={app}
                      onQuickDownload={setDownloadTarget}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Dedicated Android Store Banner */}
            <section className="overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-r from-emerald-950/70 via-[#0D1522] to-sky-950/60 p-6 sm:p-8">
              <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="flex max-w-2xl items-start gap-4">
                  <OfficialAppIcon
                    app={officialApp}
                    sizeClass="h-14 w-14 sm:h-16 sm:w-16"
                    roundedClass="rounded-2xl"
                  />
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>
                        {officialAndroidBuild
                          ? `Android APK • v${officialAndroidBuild.version} • ${officialAndroidBuild.sizeLabel}`
                          : "Softmax Apps Android"}
                      </span>
                    </span>
                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                      {officialApp
                        ? `Get ${officialApp.name} for Android`
                        : "Get the Softmax Apps Android App"}
                    </h2>
                    <p className="text-sm text-slate-300">
                      {officialApp?.tagline ||
                        "Browse Android apps easily and get instant app updates right on your phone."}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  {officialApp && officialAndroidBuild ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setDownloadTarget(officialApp)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download {officialApp.name}</span>
                      </button>
                      <Link
                        href={`/apps/${officialApp.slug}`}
                        className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                      >
                        <span>App Details</span>
                      </Link>
                    </>
                  ) : (
                    <Link
                      href="/android"
                      className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                    >
                      <Download className="h-4 w-4" />
                      <span>Browse Android Apps</span>
                    </Link>
                  )}
                </div>
              </div>
            </section>
          </div>
        ) : null}

        {/* Complete / Filtered Directory */}
        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">
                {showSavedOnly
                  ? "Your Saved Library"
                  : hasSubFilters
                  ? "Matching Apps"
                  : platformInfo
                  ? platformInfo.sectionTitle
                  : "All Apps"}
              </h2>
              <p className="text-xs text-slate-400">
                Showing {filteredApps.length} verified app
                {filteredApps.length === 1 ? "" : "s"}
              </p>
            </div>
            {hasSubFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          {loadingApps && filteredApps.length === 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <AppCardSkeleton key={i} />
              ))}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center">
              <p className="text-base font-semibold text-white">
                {showSavedOnly
                  ? "No saved apps in your library yet"
                  : apps.length === 0
                  ? "No apps published in the store yet"
                  : "No matching apps found"}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {showSavedOnly
                  ? "Tap the bookmark icon on any app card to save it here."
                  : apps.length === 0
                  ? "Publish an app using the Softmax Apps Admin console to see it live here."
                  : "Try clearing your search or choosing another device tab."}
              </p>
              {hasSubFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Show all apps
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  onQuickDownload={setDownloadTarget}
                />
              ))}
            </div>
          )}
        </section>
          </>
        )}
      </main>

      <Footer officialApp={officialApp} />
      <OfficialStoreAppPromo apps={apps} loading={loadingApps} />
      <AuthModal />
      <QuickDownloadModal
        app={downloadTarget}
        onClose={() => setDownloadTarget(null)}
      />
    </div>
  );
}
