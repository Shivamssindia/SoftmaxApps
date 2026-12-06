"use client";

/**
 * Triggers a direct file download via our first-party `/api/download/...`
 * route using a hidden anchor element so mobile browsers do not open blank
 * tabs or hand off links to external storage apps.
 */
export function triggerDirectDownload(href: string, suggestedFilename?: string) {
  if (typeof document === "undefined") return;
  const link = document.createElement("a");
  link.href = href;
  if (suggestedFilename) {
    link.download = suggestedFilename;
  }
  link.rel = "noopener noreferrer";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1500);
}
