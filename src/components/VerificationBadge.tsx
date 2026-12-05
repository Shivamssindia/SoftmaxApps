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
          className="inline-flex items-center justify-center rounded-full bg-emerald-500/15 p-0.5 text-emerald-400 ring-1 ring-emerald-500/35"
        >
          <ShieldCheck className="h-4 w-4 fill-emerald-500/20 text-emerald-400" />
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
        <span>Official Softmax</span>
      </span>
    );
  }

  if (variant === "icon") {
    return (
      <span
        title={`Verified Partner App${publisherName ? ` • ${publisherName}` : ""}`}
        className="inline-flex items-center justify-center rounded-full bg-sky-500/15 p-0.5 text-sky-400 ring-1 ring-sky-500/35"
      >
        <BadgeCheck className="h-4 w-4 fill-sky-500/20 text-sky-400" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-2.5 py-1 text-xs font-semibold text-sky-400 ring-1 ring-sky-500/30">
      <BadgeCheck className="h-3.5 w-3.5 text-sky-400" />
      <span>Verified Partner App</span>
    </span>
  );
}
