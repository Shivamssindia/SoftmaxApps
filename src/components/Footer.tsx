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
import type { AppListing } from "@/types/store";

export function Footer({ officialApp = null }: { officialApp?: AppListing | null }) {
  const { user, setAuthModalOpen, trackDownload } = useStoreAuth();
  const [downloading, setDownloading] = useState(false);
  const androidBuild = pickPreferredAndroidArtifact(officialApp);

  const handleDownload = async () => {
    if (!officialApp || !androidBuild) return;
    if (!officialApp.isOfficialStoreApp && !user) {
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
      window.open(href, "_blank", "noopener,noreferrer");
    } finally {
      window.setTimeout(() => setDownloading(false), 900);
    }
  };

  return (
    <footer className="mt-20 border-t border-white/10 bg-[#05080E] pt-12 pb-24 text-slate-400 sm:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <BrandLogo
                sizeClass="h-8 w-8"
                roundedClass="rounded-xl"
                iconSizeClass="h-4 w-4"
              />
              <span className="text-base font-bold tracking-tight">
                Softmax Apps
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Official Softmax Apps store for verified apps across Android,
              iPhone, and Desktop.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
              <Link
                href="/mobile"
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                Mobile Apps
              </Link>
              <Link
                href="/android"
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                Android Apps
              </Link>
              <Link
                href="/desktop"
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                Desktop Apps
              </Link>
              <Link
                href="/ios"
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                iPhone &amp; iPad
              </Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-300">
              Trust &amp; Safety
            </p>
            <div className="flex items-center gap-2 text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                <strong>Official Softmax:</strong> Built &amp; published
                directly by Softmax
              </span>
            </div>
            <div className="flex items-center gap-2 text-sky-300">
              <BadgeCheck className="h-4 w-4 shrink-0" />
              <span>
                <strong>Verified Partner:</strong> Built by Softmax for trusted
                partner businesses
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-300">
              Softmax Apps for Android
            </p>
            <p className="text-slate-400">
              {officialApp?.tagline ||
                "Get our official Android app for automatic updates and easy Android app downloads."}
            </p>
            {officialApp && androidBuild ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Get Softmax Apps for Android</span>
              </Link>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-slate-400 sm:flex-row sm:items-center">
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
              className="font-semibold text-emerald-300 transition hover:text-emerald-200"
            >
              softmax.in
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
