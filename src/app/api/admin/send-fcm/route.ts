import { NextRequest, NextResponse } from "next/server";
import { decodeFirestoreDoc } from "@/lib/firestore-rest";
import {
  extractFcmTokensFromUserData,
  getGoogleServiceAccessToken,
  isFcmServerConfigured,
  verifyFirebaseUserAndAdmin,
} from "@/lib/firebase-admin-rest";

interface SendFcmRequestBody {
  mode?: "selected" | "all";
  userIds?: string[];
  title?: string;
  body?: string;
  imageUrl?: string;
  link?: string;
  appSlug?: string;
  data?: Record<string, string>;
}

interface FirestoreListUsersResponse {
  documents?: { name: string; fields?: Record<string, never> }[];
  nextPageToken?: string;
}

function getBearerToken(request: NextRequest): string | null {
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

function isValidHttpUrl(value?: string): boolean {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

async function fetchAllUserDocs(
  projectId: string,
  accessToken: string
): Promise<{ uid: string; data: Record<string, unknown> }[]> {
  const results: { uid: string; data: Record<string, unknown> }[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/users`
    );
    url.searchParams.set("pageSize", "200");
    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to fetch users from Firestore (${res.status}): ${errText}`);
    }

    const json = (await res.json()) as FirestoreListUsersResponse;
    for (const doc of json.documents ?? []) {
      const decoded = decodeFirestoreDoc(doc);
      results.push({ uid: decoded.id, data: decoded.data });
    }
    pageToken = json.nextPageToken;
  } while (pageToken);

  return results;
}

async function fetchSelectedUserDocs(
  projectId: string,
  accessToken: string,
  userIds: string[]
): Promise<{ uid: string; data: Record<string, unknown> }[]> {
  const uniqueIds = Array.from(
    new Set(userIds.map((id) => id.trim()).filter(Boolean))
  );
  const results: { uid: string; data: Record<string, unknown> }[] = [];
  const concurrency = 15;

  for (let i = 0; i < uniqueIds.length; i += concurrency) {
    const slice = uniqueIds.slice(i, i + concurrency);
    const chunkResults = await Promise.all(
      slice.map(async (uid) => {
        const res = await fetch(
          `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
            projectId
          )}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: "no-store",
          }
        );
        if (!res.ok) return null;
        const doc = await res.json();
        const decoded = decodeFirestoreDoc(doc);
        return { uid: decoded.id || uid, data: decoded.data };
      })
    );
    for (const item of chunkResults) {
      if (item) results.push(item);
    }
  }

  return results;
}

async function sendSingleFcmMessage(options: {
  projectId: string;
  accessToken: string;
  token: string;
  title: string;
  body: string;
  imageUrl?: string;
  link?: string;
  dataPayload: Record<string, string>;
}): Promise<{ ok: boolean; error?: string }> {
  const {
    projectId,
    accessToken,
    token,
    title,
    body,
    imageUrl,
    link,
    dataPayload,
  } = options;

  const validImage = isValidHttpUrl(imageUrl) ? imageUrl!.trim() : undefined;
  const validLink = isValidHttpUrl(link) ? link!.trim() : undefined;

  const message: Record<string, unknown> = {
    token,
    notification: {
      title,
      body,
      ...(validImage ? { image: validImage } : {}),
    },
    data: dataPayload,
    android: {
      priority: "HIGH",
      notification: {
        ...(validImage ? { image: validImage } : {}),
      },
    },
    ...(validLink
      ? {
          webpush: {
            fcm_options: {
              link: validLink,
            },
          },
        }
      : {}),
  };

  try {
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message }),
        cache: "no-store",
      }
    );

    if (res.ok) {
      return { ok: true };
    }

    const errJson = (await res.json().catch(() => null)) as {
      error?: { message?: string; status?: string };
    } | null;
    return {
      ok: false,
      error:
        errJson?.error?.message ||
        errJson?.error?.status ||
        `FCM HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error sending FCM",
    };
  }
}

async function logFcmDispatch(options: {
  projectId: string;
  accessToken: string;
  adminUid: string;
  adminEmail: string | null;
  mode: "selected" | "all";
  title: string;
  body: string;
  appSlug?: string;
  targetUserCount: number;
  sentCount: number;
  failedCount: number;
}): Promise<void> {
  try {
    const now = new Date().toISOString();
    await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        options.projectId
      )}/databases/(default)/documents/fcm_logs`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fields: {
            adminUid: { stringValue: options.adminUid },
            adminEmail: { stringValue: options.adminEmail || "" },
            mode: { stringValue: options.mode },
            title: { stringValue: options.title },
            body: { stringValue: options.body },
            appSlug: { stringValue: options.appSlug || "" },
            targetUserCount: { integerValue: String(options.targetUserCount) },
            sentCount: { integerValue: String(options.sentCount) },
            failedCount: { integerValue: String(options.failedCount) },
            createdAt: { stringValue: now },
          },
        }),
        cache: "no-store",
      }
    );
  } catch {
    // Non-fatal: logging failure should not break FCM response
  }
}

export async function GET(request: NextRequest) {
  const idToken = getBearerToken(request);
  if (!idToken) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (!isFcmServerConfigured()) {
    return NextResponse.json({
      configured: false,
      reason:
        "Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) in server environment variables to enable FCM sending.",
    });
  }

  try {
    const authResult = await verifyFirebaseUserAndAdmin(idToken);
    if (!authResult.isAdmin) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }
    return NextResponse.json({ configured: true });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        error:
          err instanceof Error
            ? err.message
            : "Unable to verify admin session.",
      },
      { status: 401 }
    );
  }
}

export async function POST(request: NextRequest) {
  const idToken = getBearerToken(request);
  if (!idToken) {
    return NextResponse.json(
      { error: "Missing Authorization Bearer token." },
      { status: 401 }
    );
  }

  if (!isFcmServerConfigured()) {
    return NextResponse.json(
      {
        error:
          "FCM server credentials are not configured. Add FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL & FIREBASE_PRIVATE_KEY) in Vercel / .env.local.",
      },
      { status: 503 }
    );
  }

  try {
    const adminUser = await verifyFirebaseUserAndAdmin(idToken);
    if (!adminUser.isAdmin) {
      return NextResponse.json(
        { error: "Only administrators can send push notifications." },
        { status: 403 }
      );
    }

    const payload = (await request.json().catch(() => null)) as
      | SendFcmRequestBody
      | null;
    if (!payload) {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const mode = payload.mode === "all" ? "all" : "selected";
    const title = (payload.title || "").trim();
    const body = (payload.body || "").trim();
    const imageUrl = payload.imageUrl?.trim() || undefined;
    const link = payload.link?.trim() || undefined;
    const appSlug = payload.appSlug?.trim() || undefined;

    if (!title || !body) {
      return NextResponse.json(
        { error: "Notification title and message body are required." },
        { status: 400 }
      );
    }

    if (mode === "selected" && (!payload.userIds || payload.userIds.length === 0)) {
      return NextResponse.json(
        { error: "Select at least one user to send the notification." },
        { status: 400 }
      );
    }

    const { accessToken, projectId } = await getGoogleServiceAccessToken();

    const targetDocs =
      mode === "all"
        ? await fetchAllUserDocs(projectId, accessToken)
        : await fetchSelectedUserDocs(
            projectId,
            accessToken,
            payload.userIds ?? []
          );

    const uniqueTokens = new Set<string>();
    let usersWithTokens = 0;
    let usersWithoutTokens = 0;

    for (const userDoc of targetDocs) {
      const tokens = extractFcmTokensFromUserData(userDoc.data);
      if (tokens.length > 0) {
        usersWithTokens += 1;
        for (const t of tokens) uniqueTokens.add(t);
      } else {
        usersWithoutTokens += 1;
      }
    }

    const tokenList = Array.from(uniqueTokens);
    if (tokenList.length === 0) {
      return NextResponse.json(
        {
          error:
            "None of the targeted users have a registered FCM token (`fcmToken` / `fcmTokens`) in Firestore yet.",
          stats: {
            totalTargetUsers: targetDocs.length,
            usersWithTokens,
            usersWithoutTokens,
            totalTokens: 0,
            sentCount: 0,
            failedCount: 0,
          },
        },
        { status: 400 }
      );
    }

    const dataPayload: Record<string, string> = {
      title,
      body,
      type: appSlug ? "app_update" : "store_announcement",
      sentAt: new Date().toISOString(),
      ...(appSlug ? { appSlug } : {}),
      ...(link ? { link } : {}),
    };
    if (payload.data && typeof payload.data === "object") {
      for (const [k, v] of Object.entries(payload.data)) {
        if (typeof v === "string" && k.trim()) {
          dataPayload[k.trim()] = v;
        }
      }
    }

    let sentCount = 0;
    let failedCount = 0;
    const sampleErrors: string[] = [];
    const batchSize = 15;

    for (let i = 0; i < tokenList.length; i += batchSize) {
      const batch = tokenList.slice(i, i + batchSize);
      const outcomes = await Promise.all(
        batch.map((token) =>
          sendSingleFcmMessage({
            projectId,
            accessToken,
            token,
            title,
            body,
            imageUrl,
            link,
            dataPayload,
          })
        )
      );
      for (const outcome of outcomes) {
        if (outcome.ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
          if (outcome.error && sampleErrors.length < 5) {
            sampleErrors.push(outcome.error);
          }
        }
      }
    }

    await logFcmDispatch({
      projectId,
      accessToken,
      adminUid: adminUser.uid,
      adminEmail: adminUser.email,
      mode,
      title,
      body,
      appSlug,
      targetUserCount: targetDocs.length,
      sentCount,
      failedCount,
    });

    return NextResponse.json({
      ok: sentCount > 0,
      stats: {
        totalTargetUsers: targetDocs.length,
        usersWithTokens,
        usersWithoutTokens,
        totalTokens: tokenList.length,
        sentCount,
        failedCount,
      },
      sampleErrors,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error while sending FCM notification.",
      },
      { status: 500 }
    );
  }
}
