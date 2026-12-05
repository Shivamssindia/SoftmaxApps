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
    badgeClass: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25",
  },
  desktop: {
    label: "Desktop",
    shortLabel: "Desktop",
    badgeClass: "bg-indigo-500/10 text-indigo-300 ring-indigo-500/25",
  },
  ios: {
    label: "iPhone & iPad",
    shortLabel: "iOS",
    badgeClass: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
  },
  web: {
    label: "Online",
    shortLabel: "Online",
    badgeClass: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  },
  other: {
    label: "All Devices",
    shortLabel: "Other",
    badgeClass: "bg-slate-500/15 text-slate-300 ring-slate-500/25",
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
      return { title: "Android Phones & Tablets", badge: "Recommended" };
    }
    if (arch === "armeabi-v7a" || abi === "32") {
      return { title: "Older Android Devices", badge: "Compatibility" };
    }
    if (arch === "x86_64" || abi === "64x") {
      return { title: "Android Tablets & Chromebooks", badge: "Tablet / PC" };
    }
    return { title: "Android Device", badge: null };
  }

  const cleanedTitle = artifact.osLabel
    .replace(/\s*\((arm64-v8a|armeabi-v7a|x86_64)\)/gi, "")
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
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ${meta.badgeClass}`}
          >
            <PlatformIcon platform={platform} className="h-3 w-3" />
            <span>{compact ? meta.shortLabel : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}
