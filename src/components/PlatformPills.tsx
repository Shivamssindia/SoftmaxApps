"use client";

import React from "react";
import { Globe, Laptop, Layers, Smartphone, TabletSmartphone } from "lucide-react";
import type { AppArtifact, PlatformType } from "@/types/store";

export const PLATFORM_META: Record<
  PlatformType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  android: {
    label: "Android",
    shortLabel: "Android",
    badgeClass:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25",
  },
  desktop: {
    label: "Desktop",
    shortLabel: "Desktop",
    badgeClass:
      "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/25",
  },
  ios: {
    label: "iPhone & iPad",
    shortLabel: "iPhone",
    badgeClass:
      "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/25",
  },
  web: {
    label: "Online",
    shortLabel: "Online",
    badgeClass:
      "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25",
  },
  other: {
    label: "All Devices",
    shortLabel: "Other",
    badgeClass:
      "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-500/25",
  },
};

export function friendlyDeviceProfile(artifact: AppArtifact): {
  title: string;
  badge: string | null;
} {
  if (artifact.platform === "android") {
    const arch = (artifact.architecture || "").toLowerCase();
    const abi = (artifact.abiLabel || "").toLowerCase();
    if (arch === "arm64-v8a" || abi === "64") {
      return { title: "Standard Android Phones", badge: "Recommended" };
    }
    if (arch === "armeabi-v7a" || abi === "32") {
      return { title: "Older Android Phones", badge: "Compatibility" };
    }
    if (arch === "x86_64" || abi === "64x") {
      return { title: "Tablets & Chromebooks", badge: "Tablet" };
    }
    return { title: "Android Phones & Tablets", badge: null };
  }

  const cleanedTitle = artifact.osLabel
    .replace(/\s*\((arm64-v8a|armeabi-v7a|x86_64)\)/gi, "")
    .replace(/64-bit|32-bit/gi, "")
    .trim();
  return { title: cleanedTitle || "All Devices", badge: null };
}

export function PlatformIcon({
  platform,
  className = "h-3.5 w-3.5",
}: {
  platform: PlatformType;
  className?: string;
}) {
  switch (platform) {
    case "android":
      return <Smartphone className={className} />;
    case "desktop":
      return <Laptop className={className} />;
    case "ios":
      return <TabletSmartphone className={className} />;
    case "web":
      return <Globe className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function PlatformPills({
  platforms,
  compact = false,
}: {
  platforms: PlatformType[];
  compact?: boolean;
}) {
  const visiblePlatforms = platforms.filter((p) => p !== "web");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visiblePlatforms.map((platform) => {
        const meta = PLATFORM_META[platform] || PLATFORM_META.other;
        return (
          <span
            key={platform}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ring-1 ${meta.badgeClass}`}
          >
            <PlatformIcon platform={platform} className="h-3 w-3" />
            <span>{compact ? meta.shortLabel : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}
