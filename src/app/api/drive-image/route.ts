import { NextRequest, NextResponse } from "next/server";

const VALID_ID = /^[a-zA-Z0-9_-]{10,128}$/;

function buildCandidateUrls(fileId: string, size: string): string[] {
  const safeSize = /^w\d{2,4}$/.test(size) ? size : "w1200";
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim();
  const candidates: string[] = [];

  if (apiKey) {
    candidates.push(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?alt=media&key=${encodeURIComponent(apiKey)}`
    );
  }

  candidates.push(
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=${safeSize}`,
    `https://drive.google.com/thumbnail?id=${encodeURIComponent(
      fileId
    )}&sz=${safeSize}`,
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
      fileId
    )}&export=view`,
    `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`
  );

  return candidates;
}

export async function GET(request: NextRequest) {
  const fileId = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  const size = request.nextUrl.searchParams.get("sz")?.trim() ?? "w1200";

  if (!VALID_ID.test(fileId)) {
    return NextResponse.json(
      { error: "Invalid Google Drive file ID." },
      { status: 400 }
    );
  }

  const candidates = buildCandidateUrls(fileId, size);

  for (const upstreamUrl of candidates) {
    try {
      const res = await fetch(upstreamUrl, {
        redirect: "follow",
        headers: {
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        },
        next: { revalidate: 3600 },
      });

      if (!res.ok) continue;

      const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
      if (!contentType.startsWith("image/")) {
        continue;
      }

      const bytes = await res.arrayBuffer();
      if (bytes.byteLength === 0) continue;

      return new NextResponse(bytes, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control":
            "public, max-age=86400, stale-while-revalidate=604800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      // Try next upstream URL candidate
    }
  }

  return NextResponse.json(
    {
      error:
        'Could not load image from Google Drive. Ensure the file is shared as "Anyone with the link".',
    },
    { status: 404 }
  );
}
