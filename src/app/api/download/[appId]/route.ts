import { NextRequest, NextResponse } from "next/server";
import {
  fetchAppByIdFromServer,
  fetchAppBySlugFromServer,
} from "@/lib/firestore-rest";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function extractDriveFileId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

function buildFileName(
  slug: string,
  version: string,
  fileType: string,
  architecture?: string
): string {
  const cleanSlug =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "softmax-app";
  const cleanVer = version.replace(/[^a-zA-Z0-9._-]+/g, "") || "1.0.0";
  const archPart = architecture
    ? `-${architecture.replace(/[^a-zA-Z0-9_-]+/g, "")}`
    : "";
  const ext = fileType.replace(/[^a-zA-Z0-9]+/g, "") || "apk";
  return `${cleanSlug}-v${cleanVer}${archPart}.${ext}`;
}

function contentTypeForFile(fileType: string, upstreamType: string): string {
  const clean = fileType.toLowerCase();
  if (clean === "apk") return "application/vnd.android.package-archive";
  if (clean === "exe" || clean === "msi") return "application/octet-stream";
  if (clean === "zip") return "application/zip";
  if (upstreamType && !upstreamType.includes("text/html")) {
    return upstreamType;
  }
  return "application/octet-stream";
}

async function fetchDriveBinaryStream(
  fileId: string,
  rangeHeader: string | null
): Promise<Response | null> {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim();
  const baseHeaders: Record<string, string> = {
    "User-Agent": UA,
  };
  if (rangeHeader) {
    baseHeaders.Range = rangeHeader;
  }

  const candidateUrls: string[] = [];
  if (apiKey) {
    candidateUrls.push(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?alt=media&key=${encodeURIComponent(apiKey)}`
    );
  }
  candidateUrls.push(
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
      fileId
    )}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&confirm=t&id=${encodeURIComponent(
      fileId
    )}`
  );

  for (const url of candidateUrls) {
    try {
      let res = await fetch(url, {
        redirect: "follow",
        headers: baseHeaders,
        cache: "no-store",
      });

      if (!res.ok && res.status !== 206) continue;

      const ctype = (res.headers.get("content-type") || "").toLowerCase();
      if (ctype.includes("text/html")) {
        const html = await res.text();
        const params = new URLSearchParams({
          export: "download",
          id: fileId,
          confirm: "t",
        });

        const hiddenInputs = html.matchAll(
          /<input[^>]+type=["']hidden["'][^>]+name=["']([^"']+)["'][^>]+value=["']([^"']*)["']/gi
        );
        for (const m of hiddenInputs) {
          if (m[1] && m[2]) params.set(m[1], m[2]);
        }

        const confirmMatch = html.match(/confirm=([0-9A-Za-z_-]+)/);
        if (confirmMatch?.[1]) params.set("confirm", confirmMatch[1]);

        const uuidMatch = html.match(/uuid=([0-9A-Za-z_-]+)/);
        if (uuidMatch?.[1]) params.set("uuid", uuidMatch[1]);

        const confirmedUrl = `https://drive.usercontent.google.com/download?${params.toString()}`;
        res = await fetch(confirmedUrl, {
          redirect: "follow",
          headers: baseHeaders,
          cache: "no-store",
        });
      }

      const finalType = (res.headers.get("content-type") || "").toLowerCase();
      if ((res.ok || res.status === 206) && !finalType.includes("text/html") && res.body) {
        return res;
      }
    } catch {
      // Try next upstream URL
    }
  }

  return null;
}

async function verifyFirebaseIdToken(idToken: string | null): Promise<boolean> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    return true;
  }
  if (!idToken || !idToken.trim()) {
    return false;
  }
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: idToken.trim() }),
        cache: "no-store",
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { users?: { localId?: string }[] };
    return Boolean(data.users && data.users.length > 0 && data.users[0]?.localId);
  } catch {
    return false;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ appId: string }> }
) {
  const token =
    request.nextUrl.searchParams.get("token") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    null;

  const { appId } = await context.params;
  const artifactId = request.nextUrl.searchParams.get("artifactId");
  const preferredPlatform = request.nextUrl.searchParams.get("platform");

  let app = await fetchAppByIdFromServer(appId);
  if (!app) {
    const bySlug = await fetchAppBySlugFromServer(appId);
    app = bySlug.app;
  }

  if (!app || app.artifacts.length === 0) {
    return NextResponse.json(
      { error: "This app could not be found." },
      { status: 404 }
    );
  }

  const isAuthenticated = await verifyFirebaseIdToken(token);
  if (!isAuthenticated) {
    return NextResponse.json(
      { error: "Please sign in with your Google account to download this app." },
      { status: 401 }
    );
  }

  const artifact =
    (artifactId
      ? app.artifacts.find((a) => a.id === artifactId)
      : undefined) ??
    (preferredPlatform
      ? app.artifacts.find(
          (a) =>
            a.platform === preferredPlatform &&
            (a.architecture === "arm64-v8a" || a.abiLabel === "64")
        ) ?? app.artifacts.find((a) => a.platform === preferredPlatform)
      : undefined) ??
    app.artifacts[0];

  const fileName = buildFileName(
    app.slug || app.name,
    artifact.version,
    artifact.fileType,
    artifact.architecture
  );
  const rangeHeader = request.headers.get("range");
  const driveId =
    artifact.driveFileId || extractDriveFileId(artifact.downloadUrl);

  if (driveId) {
    const upstream = await fetchDriveBinaryStream(driveId, rangeHeader);
    if (upstream && upstream.body) {
      const headers = new Headers();
      headers.set(
        "Content-Type",
        contentTypeForFile(
          artifact.fileType,
          upstream.headers.get("content-type") || ""
        )
      );
      headers.set(
        "Content-Disposition",
        `attachment; filename="${fileName}"`
      );
      headers.set("Accept-Ranges", "bytes");
      headers.set("Cache-Control", "private, no-store");

      const contentLength = upstream.headers.get("content-length");
      if (contentLength) headers.set("Content-Length", contentLength);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) headers.set("Content-Range", contentRange);

      return new NextResponse(upstream.body, {
        status: upstream.status === 206 ? 206 : 200,
        headers,
      });
    }

    return NextResponse.json(
      {
        error:
          "Download is temporarily unavailable. Please try again in a moment.",
      },
      { status: 502 }
    );
  }

  if (
    artifact.downloadUrl &&
    !artifact.downloadUrl.startsWith("https://apps.softmax.in/releases/")
  ) {
    return NextResponse.redirect(artifact.downloadUrl, 302);
  }

  return NextResponse.json(
    {
      error: "No downloadable file is attached for this app yet.",
    },
    { status: 404 }
  );
}
