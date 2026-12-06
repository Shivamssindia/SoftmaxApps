"use client";

import React from "react";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import type { PublisherTier } from "@/types/store";

interface VerificationBadgeProps {
  tier: PublisherTier;
  variant?: "icon" | "pill";
  publisherName?: string;
}

export function VerificationBadge({
  tier,
  variant = "icon",
  publisherName,
}: VerificationBadgeProps) {
  if (tier === "softmax") {
    if (variant === "icon") {
      return (
        <span
          title="Official Softmax App"
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-50 p-0.5 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25">
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>Official Softmax</span>
      </span>
    );
  }

  if (variant === "icon") {
    return (
      <span
        title={`Verified Partner App${publisherName ? ` • ${publisherName}` : ""}`}
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-sky-50 p-0.5 text-sky-600 ring-1 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-400 dark:ring-sky-500/30"
      >
        <BadgeCheck className="h-3.5 w-3.5" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/25">
      <BadgeCheck className="h-3.5 w-3.5" />
      <span>Verified Partner</span>
    </span>
  );
}
