export function extractDriveFileId(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;

  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function isGoogleDriveUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.includes("drive.google.com") ||
    url.includes("drive.usercontent.google.com") ||
    url.includes("lh3.googleusercontent.com")
  );
}

/**
 * Resolves any stored icon/screenshot URL or Drive file ID into a reliable,
 * CORS/CORP-safe image src for web <img> tags via `/api/drive-image`.
 */
export function resolveDriveImageSrc(
  url?: string | null,
  driveFileId?: string | null,
  size: "w400" | "w1200" = "w1200"
): string | undefined {
  const cleanUrl = url?.trim() || "";
  const cleanId =
    driveFileId?.trim() ||
    (isGoogleDriveUrl(cleanUrl) ? extractDriveFileId(cleanUrl) : null) ||
    (!cleanUrl.startsWith("http") ? extractDriveFileId(cleanUrl) : null);

  if (cleanId) {
    return `/api/drive-image?id=${encodeURIComponent(cleanId)}&sz=${size}`;
  }
  return cleanUrl || undefined;
}
