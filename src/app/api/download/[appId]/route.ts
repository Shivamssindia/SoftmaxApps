import { NextRequest, NextResponse } from "next/server";
import {
  fetchAppByIdFromServer,
  fetchAppBySlugFromServer,
} from "@/lib/firestore-rest";

function extractDriveFileId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

function buildDirectDriveUrl(fileId: string): string {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim();
  if (apiKey) {
    return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media&key=${encodeURIComponent(apiKey)}`;
  }
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(
    fileId
  )}`;
}

async function verifyFirebaseIdToken(idToken: string | null): Promise<boolean> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    // Allow local/preview mode when Firebase Auth is not configured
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
      { error: "Requested application package was not found." },
      { status: 404 }
    );
  }

  const isAuthenticated = await verifyFirebaseIdToken(token);
  if (!isAuthenticated && !app.isOfficialStoreApp) {
    return NextResponse.json(
      { error: "Please sign in with Google to download this application." },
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

  const driveId =
    artifact.driveFileId || extractDriveFileId(artifact.downloadUrl);

  if (driveId) {
    return NextResponse.redirect(buildDirectDriveUrl(driveId), 302);
  }

  if (
    artifact.downloadUrl &&
    !artifact.downloadUrl.startsWith("https://apps.softmax.in/releases/")
  ) {
    return NextResponse.redirect(artifact.downloadUrl, 302);
  }

  return NextResponse.json(
    {
      error:
        "No live Google Drive package link is attached for this build yet.",
    },
    { status: 404 }
  );
}
