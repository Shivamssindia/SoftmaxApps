"use client";

import React, { useState } from "react";

export function ShimmerBox({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`shimmer-surface rounded-xl ${className}`}
    />
  );
}

export function ShimmerTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="space-y-3 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.02]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <ShimmerBox className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <ShimmerBox className="h-4 w-44 max-w-full rounded-lg" />
              <ShimmerBox className="h-3 w-64 max-w-full rounded-lg" />
            </div>
          </div>
          <ShimmerBox className="h-8 w-20 shrink-0 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/**
 * Image with a smooth shimmer placeholder until the remote image finishes loading.
 */
export function ShimmerImage({
  src,
  alt,
  className = "",
  wrapperClassName = "",
  fallback,
}: {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallback?: React.ReactNode;
}) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src) {
    return <>{fallback ?? null}</>;
  }

  const isLoaded = loadedSrc === src;
  const hasFailed = failedSrc === src;

  if (hasFailed && fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`}>
      {!isLoaded && !hasFailed ? (
        <div
          aria-hidden="true"
          className="shimmer-surface absolute inset-0 h-full w-full"
        />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={`${className} transition-opacity duration-300 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export function AppCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-[#111827]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <ShimmerBox className="h-14 w-14 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <ShimmerBox className="h-4 w-3/4 rounded-lg" />
              <ShimmerBox className="h-3 w-1/2 rounded-lg" />
            </div>
          </div>
          <ShimmerBox className="h-8 w-8 shrink-0 rounded-xl" />
        </div>

        <div className="mt-4 space-y-2">
          <ShimmerBox className="h-3.5 w-full rounded-lg" />
          <ShimmerBox className="h-3.5 w-5/6 rounded-lg" />
        </div>

        <div className="mt-4 flex gap-2">
          <ShimmerBox className="h-6 w-20 rounded-full" />
          <ShimmerBox className="h-6 w-16 rounded-full" />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-white/10">
        <div className="flex items-center gap-3">
          <ShimmerBox className="h-4 w-12 rounded-lg" />
          <ShimmerBox className="h-4 w-20 rounded-lg" />
        </div>
        <div className="flex items-center gap-2">
          <ShimmerBox className="h-7 w-14 rounded-xl" />
          <ShimmerBox className="h-7 w-16 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function NavbarSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="border-b border-slate-200 bg-white/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#0B0F17]/90"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <ShimmerBox className="h-9 w-9 rounded-xl" />
          <ShimmerBox className="h-5 w-32 rounded-lg" />
        </div>
        <ShimmerBox className="hidden h-9 w-80 rounded-xl md:block" />
        <div className="flex items-center gap-2">
          <ShimmerBox className="h-9 w-24 rounded-xl" />
          <ShimmerBox className="h-9 w-24 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function StoreCatalogSkeleton({
  embedded = false,
  cardCount = 6,
}: {
  embedded?: boolean;
  cardCount?: number;
}) {
  const content = (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:p-10 dark:border-white/10 dark:bg-[#111827]">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex gap-2">
              <ShimmerBox className="h-6 w-28 rounded-full" />
              <ShimmerBox className="h-6 w-32 rounded-full" />
            </div>
            <div className="flex items-center gap-4">
              <ShimmerBox className="h-16 w-16 shrink-0 rounded-2xl sm:h-20 sm:w-20" />
              <div className="flex-1 space-y-2.5">
                <ShimmerBox className="h-7 w-3/5 rounded-xl" />
                <ShimmerBox className="h-4 w-2/5 rounded-lg" />
              </div>
            </div>
            <div className="space-y-2">
              <ShimmerBox className="h-4 w-full rounded-lg" />
              <ShimmerBox className="h-4 w-4/5 rounded-lg" />
            </div>
            <div className="flex gap-3 pt-1">
              <ShimmerBox className="h-11 w-36 rounded-xl" />
              <ShimmerBox className="h-11 w-36 rounded-xl" />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <ShimmerBox className="h-4 w-36 rounded-lg" />
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-center gap-3 p-1.5">
                  <ShimmerBox className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-1.5">
                    <ShimmerBox className="h-3.5 w-3/4 rounded-lg" />
                    <ShimmerBox className="h-3 w-1/2 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <ShimmerBox key={i} className="h-9 w-24 rounded-xl" />
          ))}
        </div>
        <div className="flex gap-2">
          <ShimmerBox className="h-9 w-44 rounded-xl" />
          <ShimmerBox className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cardCount }).map((_, i) => (
          <AppCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <NavbarSkeleton />
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {content}
      </main>
    </div>
  );
}

export function AppDetailSkeleton({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const body = (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <ShimmerBox className="h-9 w-32 rounded-xl" />
        <div className="flex gap-2">
          <ShimmerBox className="h-9 w-20 rounded-xl" />
          <ShimmerBox className="h-9 w-20 rounded-xl" />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <ShimmerBox className="h-24 w-24 shrink-0 rounded-3xl" />
            <div className="flex-1 space-y-2.5">
              <ShimmerBox className="h-7 w-2/3 rounded-xl" />
              <ShimmerBox className="h-4 w-1/2 rounded-lg" />
              <div className="flex gap-2 pt-1">
                <ShimmerBox className="h-6 w-24 rounded-full" />
                <ShimmerBox className="h-6 w-20 rounded-full" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#111827]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2">
                <ShimmerBox className="h-5 w-16 rounded-lg" />
                <ShimmerBox className="h-3 w-20 rounded-lg" />
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#111827]">
            <ShimmerBox className="h-5 w-36 rounded-lg" />
            <ShimmerBox className="h-3.5 w-full rounded-lg" />
            <ShimmerBox className="h-3.5 w-11/12 rounded-lg" />
            <ShimmerBox className="h-3.5 w-4/5 rounded-lg" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ShimmerBox className="h-56 w-full rounded-2xl" />
            <ShimmerBox className="h-56 w-full rounded-2xl" />
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#111827]">
            <ShimmerBox className="h-5 w-48 rounded-lg" />
            <ShimmerBox className="h-3.5 w-64 rounded-lg" />
            <ShimmerBox className="h-16 w-full rounded-2xl" />
            <ShimmerBox className="h-16 w-full rounded-2xl" />
            <ShimmerBox className="h-12 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {body}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <NavbarSkeleton />
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {body}
      </main>
    </div>
  );
}

export function AdminDashboardSkeleton({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const body = (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#111827]">
        <div className="space-y-2.5">
          <ShimmerBox className="h-6 w-44 rounded-full" />
          <ShimmerBox className="h-7 w-64 rounded-xl" />
          <ShimmerBox className="h-3.5 w-80 max-w-full rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2">
          <ShimmerBox className="h-10 w-36 rounded-xl" />
          <ShimmerBox className="h-10 w-24 rounded-xl" />
          <ShimmerBox className="h-10 w-36 rounded-xl" />
        </div>
      </div>

      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <ShimmerBox key={i} className="h-10 w-28 shrink-0 rounded-xl" />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111827]"
          >
            <ShimmerBox className="h-3.5 w-24 rounded-lg" />
            <ShimmerBox className="h-8 w-20 rounded-xl" />
            <ShimmerBox className="h-3 w-36 rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <AppCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {body}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <NavbarSkeleton />
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        {body}
      </main>
    </div>
  );
}
