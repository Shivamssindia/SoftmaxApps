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
  { id: "mobile", label: "Mobile", href: "/mobile", icon: Smartphone },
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
      "Browse and download official and verified Android apps directly to your phone.",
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
    <div className="min-h-screen w-full overflow-x-clip bg-[#F6F8FB] text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showSavedOnly={showSavedOnly}
        onToggleSavedOnly={() => setShowSavedOnly((prev) => !prev)}
      />

      <main className="mx-auto w-full max-w-7xl px-3.5 pt-4 sm:px-6 sm:pt-7 lg:px-8">
        {/* Mobile Search Bar */}
        <div className="mb-4 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apps, tools, categories..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#111827] dark:text-white dark:placeholder-slate-500"
            />
          </div>
        </div>

        {loadingApps && apps.length === 0 ? (
          <StoreCatalogSkeleton embedded cardCount={6} />
        ) : (
          <>
            {/* Platform Dedicated Header Banner */}
            {platformInfo ? (
              <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-8 dark:border-white/[0.08] dark:bg-[#111827]">
                <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>All Apps</span>
                      </Link>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <platformInfo.icon className="h-3.5 w-3.5" />
                        <span>{platformInfo.badge}</span>
                      </span>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                      {platformInfo.title}
                    </h1>
                    <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {platformInfo.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                        {platformApps.length}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Verified Apps
                      </div>
                    </div>
                    {platformFilter === "android" || platformFilter === "mobile" ? (
                      officialApp && officialAndroidBuild ? (
                        <button
                          type="button"
                          onClick={() => setDownloadTarget(officialApp)}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                        >
                          <Download className="h-4 w-4" />
                          <span>Get {officialApp.name}</span>
                        </button>
                      ) : (
                        <Link
                          href="/android"
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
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
              <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-8 dark:border-white/[0.08] dark:bg-[#111827]">
                <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-8">
                  <div className="min-w-0 space-y-4 lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Featured App</span>
                      </span>
                      <VerificationBadge
                        tier={spotlightApp.publisherTier}
                        variant="pill"
                        publisherName={spotlightApp.publisherName}
                      />
                    </div>

                    <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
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
                          wrapperClassName="h-16 w-16 shrink-0 rounded-2xl shadow-sm ring-1 ring-slate-200 sm:h-20 sm:w-20 dark:ring-white/15"
                          className="h-full w-full object-cover"
                          fallback={
                            <div
                              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${spotlightApp.iconGradient} text-2xl font-black text-white shadow-sm sm:h-20 sm:w-20`}
                            >
                              {spotlightApp.iconText}
                            </div>
                          }
                        />
                      ) : (
                        <div
                          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${spotlightApp.iconGradient} text-2xl font-black text-white shadow-sm sm:h-20 sm:w-20`}
                        >
                          {spotlightApp.iconText}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                            {spotlightApp.name}
                          </h1>
                          <VerificationBadge
                            tier={spotlightApp.publisherTier}
                            publisherName={spotlightApp.publisherName}
                          />
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                          {spotlightApp.publisherName} • {spotlightApp.category}
                        </p>
                      </div>
                    </div>

                    <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                      {spotlightApp.description}
                    </p>

                    <PlatformPills platforms={spotlightApp.platforms} />

                    <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                      <button
                        type="button"
                        onClick={() => setDownloadTarget(spotlightApp)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download App</span>
                      </button>
                      <Link
                        href={`/apps/${spotlightApp.slug}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:w-auto dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                      >
                        <span>View Details</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>

                  {/* Right Panel: Featured Switcher + Verification Guide */}
                  <div className="min-w-0 space-y-3.5 lg:col-span-5">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Featured Picks
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {spotlightApp.reviewCount > 0
                            ? `${spotlightApp.rating.toFixed(1)} ★ (${spotlightApp.reviewCount})`
                            : "New"}{" "}
                          • {formatCompactCount(spotlightApp.downloadCount)} DLs
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {featuredApps.map((item, idx) => {
                          const active = item.id === spotlightApp.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSpotlightIndex(idx)}
                              className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-xl p-2.5 text-left transition ${
                                active
                                  ? "bg-white shadow-xs ring-1 ring-emerald-500/40 dark:bg-white/10 dark:ring-emerald-400/40"
                                  : "hover:bg-white/70 dark:hover:bg-white/5"
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-3">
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
                                    wrapperClassName="h-10 w-10 shrink-0 rounded-xl ring-1 ring-slate-200 dark:ring-white/10"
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
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                      {item.name}
                                    </span>
                                    <VerificationBadge
                                      tier={item.publisherTier}
                                      publisherName={item.publisherName}
                                    />
                                  </div>
                                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                    {item.publisherName} • {item.platforms.length}{" "}
                                    device{item.platforms.length > 1 ? "s" : ""}
                                  </p>
                                </div>
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500 dark:fill-amber-300 dark:text-amber-300" />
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
                        className="min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 text-left transition hover:bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-500/[0.06] dark:hover:bg-emerald-500/10"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="truncate">Official Softmax</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                          Built &amp; published by Softmax
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTierFilter("client")}
                        className="min-w-0 rounded-2xl border border-sky-200 bg-sky-50/60 p-3 text-left transition hover:bg-sky-50 dark:border-sky-500/20 dark:bg-sky-500/[0.06] dark:hover:bg-sky-500/10"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300">
                          <BadgeCheck className="h-4 w-4 shrink-0" />
                          <span className="truncate">Verified Partners</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                          Trusted partner apps
                        </p>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Store Advantage Strip */}
            {platformFilter === "all" ? (
              <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    icon: Zap,
                    title: "Mobile & Desktop",
                    desc: "Download Android, iPhone, Windows, and Mac apps in one place.",
                    color: "text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    icon: Lock,
                    title: "Safe & Private",
                    desc: "Every app is checked for safety with clear permissions and zero ads.",
                    color: "text-sky-600 dark:text-sky-400",
                  },
                  {
                    icon: CheckCircle2,
                    title: "Verified Publishers",
                    desc: "All official Softmax and partner apps are verified before publishing.",
                    color: "text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    icon: Smartphone,
                    title: "Always Up to Date",
                    desc: "Get the Android store app to receive updates automatically.",
                    color: "text-amber-600 dark:text-amber-400",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#111827]"
                    >
                      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${item.color}`} />
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h2>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </section>
            ) : null}

            {/* Filter & Platform Toolbar */}
            <section className="mt-7 space-y-3.5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                  {PLATFORM_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = platformFilter === tab.id;
                    return (
                      <Link
                        key={tab.id}
                        href={tab.href}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#111827]">
                    <button
                      type="button"
                      onClick={() => setTierFilter("all")}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        tierFilter === "all"
                          ? "bg-slate-900 text-white dark:bg-white/15 dark:text-white"
                          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setTierFilter("softmax")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        tierFilter === "softmax"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Official</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTierFilter("client")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        tierFilter === "client"
                          ? "bg-sky-50 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                          : "text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300"
                      }`}
                    >
                      <BadgeCheck className="h-3.5 w-3.5" />
                      <span>Partners</span>
                    </button>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-white/10 dark:bg-[#111827] dark:text-slate-300">
                    <Filter className="h-3.5 w-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      aria-label="Sort apps"
                      className="bg-transparent text-xs font-semibold text-slate-900 outline-none dark:text-white"
                    >
                      <option value="popular" className="bg-white dark:bg-[#111827]">
                        Most Popular
                      </option>
                      <option value="rating" className="bg-white dark:bg-[#111827]">
                        Top Rated
                      </option>
                      <option value="updated" className="bg-white dark:bg-[#111827]">
                        Recently Updated
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                {categories.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-emerald-600 text-white shadow-xs dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/40"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-[#111827] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200"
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
              <div className="mt-9 space-y-10">
                {softmaxOfficialApps.length > 0 ? (
                  <section>
                    <div className="mb-4 flex items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30">
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                            Official Softmax Apps
                          </h2>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            Built and maintained directly by Softmax
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTierFilter("softmax")}
                        className="shrink-0 text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                      >
                        View all →
                      </button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

                {clientVerifiedApps.length > 0 ? (
                  <section>
                    <div className="mb-4 flex items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-500/30">
                          <BadgeCheck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                            Verified Partner Apps
                          </h2>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            Trusted apps crafted for partner businesses
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTierFilter("client")}
                        className="shrink-0 text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-400 dark:hover:text-sky-300"
                      >
                        View all →
                      </button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <section className="overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-white to-sky-50/70 p-5 shadow-xs sm:p-8 dark:border-emerald-500/20 dark:from-emerald-950/30 dark:via-[#111827] dark:to-sky-950/25">
                  <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
                    <div className="flex min-w-0 max-w-2xl items-start gap-4">
                      <OfficialAppIcon
                        app={officialApp}
                        sizeClass="h-14 w-14 sm:h-16 sm:w-16"
                        roundedClass="rounded-2xl"
                      />
                      <div className="min-w-0 space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          <Smartphone className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {officialAndroidBuild
                              ? `Android App • v${officialAndroidBuild.version} • ${officialAndroidBuild.sizeLabel}`
                              : "Softmax Apps for Android"}
                          </span>
                        </span>
                        <h2 className="text-lg font-bold text-slate-900 sm:text-2xl dark:text-white">
                          {officialApp
                            ? `Get ${officialApp.name} for Android`
                            : "Get Softmax Apps for Android"}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {officialApp?.tagline ||
                            "Browse Android apps easily and get instant app updates right on your phone."}
                        </p>
                      </div>
                    </div>
                    <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
                      {officialApp && officialAndroidBuild ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setDownloadTarget(officialApp)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                          >
                            <Download className="h-4 w-4" />
                            <span>Download {officialApp.name}</span>
                          </button>
                          <Link
                            href={`/apps/${officialApp.slug}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                          >
                            <span>App Details</span>
                          </Link>
                        </>
                      ) : (
                        <Link
                          href="/android"
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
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
            <section className="mt-10">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {showSavedOnly
                      ? "Your Saved Apps"
                      : hasSubFilters
                      ? "Matching Apps"
                      : platformInfo
                      ? platformInfo.sectionTitle
                      : "All Apps"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Showing {filteredApps.length} verified app
                    {filteredApps.length === 1 ? "" : "s"}
                  </p>
                </div>
                {hasSubFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    Reset filters
                  </button>
                ) : null}
              </div>

              {loadingApps && filteredApps.length === 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <AppCardSkeleton key={i} />
                  ))}
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-white/15 dark:bg-white/[0.02]">
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {showSavedOnly
                      ? "No saved apps yet"
                      : apps.length === 0
                      ? "No apps published yet"
                      : "No matching apps found"}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {showSavedOnly
                      ? "Tap the bookmark icon on any app card to save it here."
                      : apps.length === 0
                      ? "Publish an app from the Admin Dashboard to see it live here."
                      : "Try clearing your search or choosing another device filter."}
                  </p>
                  {hasSubFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                    >
                      Show all apps
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
