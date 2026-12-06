"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Download, ShieldCheck, Smartphone } from "lucide-react";
import { useStoreAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import {
  OfficialAppIcon,
  pickPreferredAndroidArtifact,
} from "@/components/OfficialStoreAppPromo";
import { triggerDirectDownload } from "@/lib/download-client";
import type { AppListing } from "@/types/store";

export function Footer({ officialApp = null }: { officialApp?: AppListing | null }) {
  const { user, loading, setAuthModalOpen, trackDownload } = useStoreAuth();
  const [downloading, setDownloading] = useState(false);
  const androidBuild = pickPreferredAndroidArtifact(officialApp);

  const handleDownload = async () => {
    if (!officialApp || !androidBuild || loading) return;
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
          androidBuild.platform,
          androidBuild.version
        );
        tokenParam = `&token=${encodeURIComponent(idToken)}`;
      }
      const href = `/api/download/${encodeURIComponent(
        officialApp.id
      )}?artifactId=${encodeURIComponent(androidBuild.id)}${tokenParam}`;
      triggerDirectDownload(href);
    } finally {
      window.setTimeout(() => setDownloading(false), 900);
    }
  };

  return (
    <footer className="mt-16 border-t border-slate-200 bg-white pt-10 pb-20 text-slate-600 sm:pb-12 dark:border-white/10 dark:bg-[#090D14] dark:text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
              <BrandLogo
                sizeClass="h-8 w-8"
                roundedClass="rounded-xl"
                iconSizeClass="h-4 w-4"
              />
              <span className="text-base font-bold tracking-tight">
                Softmax Apps
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Official store for verified apps across Android, iPhone, and
              Desktop.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
              <Link
                href="/mobile"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                Mobile Apps
              </Link>
              <Link
                href="/android"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                Android Apps
              </Link>
              <Link
                href="/desktop"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                Desktop Apps
              </Link>
              <Link
                href="/ios"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                iPhone &amp; iPad
              </Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">
              Trust &amp; Safety
            </p>
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                <strong>Official Softmax:</strong> Built &amp; published
                directly by Softmax
              </span>
            </div>
            <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300">
              <BadgeCheck className="h-4 w-4 shrink-0" />
              <span>
                <strong>Verified Partner:</strong> Trusted apps for partner
                businesses
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-300">
              Softmax Apps for Android
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {officialApp?.tagline ||
                "Get our official Android app for automatic updates and easy app downloads."}
            </p>
            {officialApp && androidBuild ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloading
                      ? "Starting..."
                      : `Download ${officialApp.name} (${androidBuild.sizeLabel})`}
                  </span>
                </button>
                <Link
                  href={`/apps/${officialApp.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <OfficialAppIcon
                    app={officialApp}
                    sizeClass="h-4 w-4"
                    roundedClass="rounded-md"
                  />
                  <span>Details</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/android"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Get Softmax Apps for Android</span>
              </Link>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-[11px] text-slate-500 sm:flex-row sm:items-center dark:border-white/10 dark:text-slate-400">
          <p>
            © {new Date().getFullYear()} Softmax Technologies &amp; IT Services.
            All rights reserved.
          </p>
          <p>
            Developed by{" "}
            <a
              href="https://softmax.in"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-700 transition hover:text-emerald-600 dark:text-emerald-300 dark:hover:text-emerald-200"
            >
              softmax.in
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
