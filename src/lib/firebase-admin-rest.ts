import { createSign } from "node:crypto";

interface ServiceAccountCreds {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function parseServiceAccountFromEnv(): ServiceAccountCreds | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const fallbackProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    "";

  if (rawJson) {
    try {
      const normalized =
        rawJson.startsWith("{")
          ? rawJson
          : Buffer.from(rawJson, "base64").toString("utf8");
      const parsed = JSON.parse(normalized) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      const projectId = (parsed.project_id || fallbackProjectId).trim();
      const clientEmail = (parsed.client_email || "").trim();
      const privateKey = (parsed.private_key || "")
        .replace(/\\n/g, "\n")
        .trim();

      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || "";
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "")
    .replace(/^"|"$/g, "")
    .replace(/\\n/g, "\n")
    .trim();

  if (fallbackProjectId && clientEmail && privateKey) {
    return {
      projectId: fallbackProjectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function isFcmServerConfigured(): boolean {
  return Boolean(parseServiceAccountFromEnv());
}

export function getFcmProjectId(): string | null {
  return parseServiceAccountFromEnv()?.projectId ?? null;
}

export async function getGoogleServiceAccessToken(): Promise<{
  accessToken: string;
  projectId: string;
}> {
  const creds = parseServiceAccountFromEnv();
  if (!creds) {
    throw new Error(
      "Firebase Service Account is not configured on the server. Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY) in environment variables."
    );
  }

  const nowMs = Date.now();
  if (cachedAccessToken && nowMs < cachedAccessToken.expiresAtMs - 60_000) {
    return {
      accessToken: cachedAccessToken.token,
      projectId: creds.projectId,
    };
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: creds.clientEmail,
      scope:
        "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    const errBody = await tokenRes.text();
    throw new Error(
      `Failed to obtain Google OAuth2 access token (${tokenRes.status}): ${errBody}`
    );
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenData.access_token) {
    throw new Error("Google OAuth2 response did not include an access_token.");
  }

  cachedAccessToken = {
    token: tokenData.access_token,
    expiresAtMs: nowMs + (tokenData.expires_in ?? 3600) * 1000,
  };

  return {
    accessToken: cachedAccessToken.token,
    projectId: creds.projectId,
  };
}

export async function verifyFirebaseUserAndAdmin(idToken: string): Promise<{
  uid: string;
  email: string | null;
  isAdmin: boolean;
}> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Firebase Web API key is not configured.");
  }

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    }
  );

  if (!lookupRes.ok) {
    throw new Error("Invalid or expired authentication session.");
  }

  const lookupJson = (await lookupRes.json()) as {
    users?: { localId?: string; email?: string }[];
  };
  const verifiedUser = lookupJson.users?.[0];
  if (!verifiedUser?.localId) {
    throw new Error("Unable to verify user identity.");
  }

  const { accessToken, projectId } = await getGoogleServiceAccessToken();
  const userDocRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/users/${encodeURIComponent(
      verifiedUser.localId
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!userDocRes.ok) {
    return {
      uid: verifiedUser.localId,
      email: verifiedUser.email ?? null,
      isAdmin: false,
    };
  }

  const userDoc = (await userDocRes.json()) as {
    fields?: { role?: { stringValue?: string } };
  };
  const role = userDoc.fields?.role?.stringValue;

  return {
    uid: verifiedUser.localId,
    email: verifiedUser.email ?? null,
    isAdmin: role === "admin",
  };
}

export function extractFcmTokensFromUserData(
  data: Record<string, unknown>
): string[] {
  const tokens = new Set<string>();
  const singleKeys = [
    "fcmToken",
    "fcm_token",
    "deviceToken",
    "pushToken",
    "notificationToken",
  ];
  const arrayKeys = ["fcmTokens", "fcm_tokens", "deviceTokens", "tokens"];

  for (const key of singleKeys) {
    const val = data[key];
    if (typeof val === "string" && val.trim().length > 10) {
      tokens.add(val.trim());
    }
  }

  for (const key of arrayKeys) {
    const arr = data[key];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (typeof item === "string" && item.trim().length > 10) {
          tokens.add(item.trim());
        }
      }
    }
  }

  return Array.from(tokens);
}
