"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";

export function BrandLogo({
  sizeClass = "h-10 w-10",
  roundedClass = "rounded-2xl",
  iconSizeClass = "h-5 w-5",
}: {
  sizeClass?: string;
  roundedClass?: string;
  iconSizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center ${sizeClass} ${roundedClass} bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm`}
      >
        <Sparkles className={`${iconSizeClass} stroke-[2.2]`} />
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${sizeClass} ${roundedClass} border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo/logo.png"
        alt="Softmax Apps"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
