import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getStoreAuth, getStoreDb } from "@/lib/firebase";
import { normalizeAppDoc } from "@/lib/firestore-rest";
import type {
  AppListing,
  PlatformType,
  StoreUserProfile,
} from "@/types/store";

export interface GradientPreset {
  label: string;
  cssClass: string;
  previewBg: string;
}

export const ICON_GRADIENTS: GradientPreset[] = [
  {
    label: "Emerald Teal",
    cssClass: "from-emerald-400 via-teal-500 to-cyan-600",
    previewBg: "linear-gradient(135deg, #34D399, #0891B2)",
  },
  {
    label: "Ocean Blue",
    cssClass: "from-sky-400 via-blue-500 to-indigo-600",
    previewBg: "linear-gradient(135deg, #38BDF8, #4F46E5)",
  },
  {
    label: "Fresh Green",
    cssClass: "from-emerald-500 via-green-500 to-lime-500",
    previewBg: "linear-gradient(135deg, #10B981, #84CC16)",
  },
  {
    label: "Royal Indigo",
    cssClass: "from-blue-500 via-indigo-500 to-violet-600",
    previewBg: "linear-gradient(135deg, #3B82F6, #7C3AED)",
  },
  {
    label: "Deep Forest",
    cssClass: "from-emerald-400 via-emerald-500 to-teal-700",
    previewBg: "linear-gradient(135deg, #34D399, #0F766E)",
  },
];

export const STORE_CATEGORIES = [
  "AI & Automation",
  "Business & CRM",
  "Productivity",
  "Logistics",
  "Healthcare",
  "Finance & Billing",
  "Utilities",
  "Education",
  "Retail & POS",
] as const;

export const STORE_PLATFORMS: PlatformType[] = ["android", "desktop", "ios"];

export interface AndroidAbiSpec {
  architecture: "arm64-v8a" | "armeabi-v7a" | "x86_64";
  abiLabel: "64" | "32" | "64X";
  shortTitle: string;
  osLabel: string;
  subtitle: string;
}

export const ANDROID_ABI_SPECS: AndroidAbiSpec[] = [
  {
    architecture: "arm64-v8a",
    abiLabel: "64",
    shortTitle: "64-bit APK (64)",
    osLabel: "Android 64-bit (arm64-v8a)",
    subtitle: "Modern 64-bit ARM phones & tablets",
  },
  {
    architecture: "armeabi-v7a",
    abiLabel: "32",
    shortTitle: "32-bit APK (32)",
    osLabel: "Android 32-bit (armeabi-v7a)",
    subtitle: "32-bit ARM Android devices",
  },
  {
    architecture: "x86_64",
    abiLabel: "64X",
    shortTitle: "64X APK (64X)",
    osLabel: "Android 64X (x86_64)",
    subtitle: "64-bit x86_64 tablets, Chromebooks & emulators",
  },
];

export interface InstallLedgerEntry {
  id: string;
  userId: string;
  userEmail: string | null;
  userName: string;
  userPhoto: string | null;
  appId: string;
  appName: string;
  appSlug: string;
  version: string;
  versionCode?: number;
  architecture?: string;
  platform: string;
  source: string;
  status: string;
  installCount: number;
  lastInstalledAt: string;
  installedAt?: string;
}

export interface DriveUploadResult {
  fileId: string;
  fileName: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  downloadUrl: string;
  imageUrl: string;
  videoUrl: string;
  webViewLink: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatByteSize(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function extractDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  const match =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? null;
}

export async function verifyAdminRole(uid: string): Promise<boolean> {
  const db = getStoreDb();
  if (!db) return false;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() && snap.data()?.role === "admin";
  } catch {
    return false;
  }
}

export async function fetchAllAdminApps(): Promise<AppListing[]> {
  const db = getStoreDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, "apps"), orderBy("downloadCount", "desc"))
  );
  return snap.docs.map((d) =>
    normalizeAppDoc(d.id, d.data() as Record<string, unknown>)
  );
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      out[k] = v.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? stripUndefined(item as Record<string, unknown>)
          : item
      );
    } else if (v && typeof v === "object") {
      out[k] = stripUndefined(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export async function saveAdminApp(app: AppListing): Promise<void> {
  const db = getStoreDb();
  if (!db) throw new Error("Firebase Firestore is not initialized.");
  const { id, ...rest } = app;
  const payload = stripUndefined({
    ...rest,
    platforms: rest.platforms.filter((p) => p !== "web"),
  });
  await setDoc(doc(db, "apps", id), payload, { merge: true });
}

export async function deleteAdminApp(appId: string): Promise<void> {
  const db = getStoreDb();
  if (!db) throw new Error("Firebase Firestore is not initialized.");
  await deleteDoc(doc(db, "apps", appId));
}

export async function setOfficialStoreApp(
  targetAppId: string | null,
  allApps: AppListing[]
): Promise<void> {
  const db = getStoreDb();
  if (!db) throw new Error("Firebase Firestore is not initialized.");

  const updates: Promise<void>[] = [];
  for (const app of allApps) {
    const shouldBeOfficial = Boolean(targetAppId && app.id === targetAppId);
    if (Boolean(app.isOfficialStoreApp) !== shouldBeOfficial) {
      updates.push(
        updateDoc(doc(db, "apps", app.id), {
          isOfficialStoreApp: shouldBeOfficial,
        })
      );
    }
  }
  await Promise.all(updates);
}

export async function fetchInstallLedger(): Promise<InstallLedgerEntry[]> {
  const db = getStoreDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, "installs"),
        orderBy("lastInstalledAt", "desc"),
        limit(200)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ""),
        userEmail: data.userEmail ? String(data.userEmail) : null,
        userName: String(data.userName || data.userEmail || "Store User"),
        userPhoto: data.userPhoto ? String(data.userPhoto) : null,
        appId: String(data.appId || ""),
        appName: String(data.appName || "App"),
        appSlug: String(data.appSlug || data.appId || ""),
        version: String(data.version || "1.0.0"),
        versionCode:
          typeof data.versionCode === "number" ? data.versionCode : undefined,
        architecture: data.architecture
          ? String(data.architecture)
          : undefined,
        platform: String(data.platform || "android"),
        source: String(data.source || "web"),
        status: String(data.status || "downloaded"),
        installCount: Number(data.installCount ?? 1),
        lastInstalledAt: String(data.lastInstalledAt || ""),
        installedAt: data.installedAt ? String(data.installedAt) : undefined,
      };
    });
  } catch {
    return [];
  }
}

export interface FcmLogEntry {
  id: string;
  adminUid: string;
  adminEmail: string;
  mode: "selected" | "all";
  title: string;
  body: string;
  appSlug?: string;
  targetUserCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
}

export interface SendFcmResponse {
  ok: boolean;
  error?: string;
  stats?: {
    totalTargetUsers: number;
    usersWithTokens: number;
    usersWithoutTokens: number;
    totalTokens: number;
    sentCount: number;
    failedCount: number;
  };
  sampleErrors?: string[];
}

function countUserFcmTokens(data: Record<string, unknown>): number {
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
  return tokens.size;
}

export async function fetchAllStoreUsers(): Promise<StoreUserProfile[]> {
  const db = getStoreDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(collection(db, "users"), orderBy("lastLoginAt", "desc"), limit(200))
    );
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const fcmTokenCount = countUserFcmTokens(data);
      return {
        uid: String(data.uid || d.id),
        email: data.email ? String(data.email) : null,
        displayName: data.displayName ? String(data.displayName) : null,
        photoURL: data.photoURL ? String(data.photoURL) : null,
        savedAppIds: Array.isArray(data.savedAppIds)
          ? data.savedAppIds.map(String)
          : [],
        recentDownloads: Array.isArray(data.recentDownloads)
          ? (data.recentDownloads as StoreUserProfile["recentDownloads"])
          : [],
        role: data.role === "admin" ? "admin" : "user",
        lastLoginAt: String(data.lastLoginAt || ""),
        hasFcmToken: fcmTokenCount > 0,
        fcmTokenCount,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchFcmLogs(): Promise<FcmLogEntry[]> {
  const db = getStoreDb();
  if (!db) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, "fcm_logs"),
        orderBy("createdAt", "desc"),
        limit(50)
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        adminUid: String(data.adminUid || ""),
        adminEmail: String(data.adminEmail || ""),
        mode: data.mode === "all" ? "all" : "selected",
        title: String(data.title || ""),
        body: String(data.body || ""),
        appSlug: data.appSlug ? String(data.appSlug) : undefined,
        targetUserCount: Number(data.targetUserCount ?? 0),
        sentCount: Number(data.sentCount ?? 0),
        failedCount: Number(data.failedCount ?? 0),
        createdAt: String(data.createdAt || ""),
      };
    });
  } catch {
    return [];
  }
}

export async function checkFcmServerStatus(
  idToken: string
): Promise<{ configured: boolean; reason?: string }> {
  try {
    const res = await fetch("/api/admin/send-fcm", {
      method: "GET",
      headers: { Authorization: `Bearer ${idToken}` },
      cache: "no-store",
    });
    const json = (await res.json()) as {
      configured?: boolean;
      reason?: string;
    };
    return {
      configured: Boolean(json.configured),
      reason: json.reason,
    };
  } catch {
    return { configured: false };
  }
}

export async function sendAdminFcmNotification(
  idToken: string,
  payload: {
    mode: "selected" | "all";
    userIds?: string[];
    title: string;
    body: string;
    imageUrl?: string;
    link?: string;
    appSlug?: string;
  }
): Promise<SendFcmResponse> {
  const res = await fetch("/api/admin/send-fcm", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as SendFcmResponse;
  if (!res.ok && !json.error) {
    return { ok: false, error: `Request failed with HTTP ${res.status}` };
  }
  return json;
}

export async function updateStoreUserRole(
  uid: string,
  role: "admin" | "user"
): Promise<void> {
  const db = getStoreDb();
  if (!db) throw new Error("Firestore not available.");
  await updateDoc(doc(db, "users", uid), { role });
}

// ============================================================================
// Browser Google Drive Resumable Upload (Matches Flutter Admin App)
// ============================================================================

const DRIVE_TOKEN_STORAGE_KEY = "softmax_drive_oauth_token";
const DRIVE_TOKEN_EXP_STORAGE_KEY = "softmax_drive_oauth_token_exp";
const DRIVE_TOKEN_TTL_MS = 50 * 60 * 1000; // 50 minutes

let cachedDriveAccessToken: string | null = null;
let cachedDriveTokenExp = 0;
let cachedRootFolderId: string | null = null;
const appFolderCache = new Map<string, string>();

function getCachedDriveToken(): string | null {
  const now = Date.now();
  if (cachedDriveAccessToken && now < cachedDriveTokenExp) {
    return cachedDriveAccessToken;
  }
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(DRIVE_TOKEN_STORAGE_KEY);
      const expRaw = window.sessionStorage.getItem(DRIVE_TOKEN_EXP_STORAGE_KEY);
      const exp = expRaw ? Number(expRaw) : 0;
      if (stored && exp > now) {
        cachedDriveAccessToken = stored;
        cachedDriveTokenExp = exp;
        return stored;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  cachedDriveAccessToken = null;
  cachedDriveTokenExp = 0;
  return null;
}

function setCachedDriveToken(token: string): void {
  cachedDriveAccessToken = token;
  cachedDriveTokenExp = Date.now() + DRIVE_TOKEN_TTL_MS;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(DRIVE_TOKEN_STORAGE_KEY, token);
      window.sessionStorage.setItem(
        DRIVE_TOKEN_EXP_STORAGE_KEY,
        String(cachedDriveTokenExp)
      );
    } catch {
      // Ignore storage access errors
    }
  }
}

export function clearCachedDriveToken(): void {
  cachedDriveAccessToken = null;
  cachedDriveTokenExp = 0;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(DRIVE_TOKEN_EXP_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

export function hasCachedDriveToken(): boolean {
  return Boolean(getCachedDriveToken());
}

export async function authorizeGoogleDriveAccess(): Promise<string> {
  const existing = getCachedDriveToken();
  if (existing) return existing;

  const auth = getStoreAuth();
  if (!auth) {
    throw new Error("Google authentication is not configured.");
  }

  const provider = new GoogleAuthProvider();
  provider.addScope("https://www.googleapis.com/auth/drive.file");
  const customParams: Record<string, string> = { prompt: "consent" };
  if (auth.currentUser?.email) {
    customParams.login_hint = auth.currentUser.email;
  }
  provider.setCustomParameters(customParams);

  let result;
  try {
    result = await signInWithPopup(auth, provider);
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "auth/popup-blocked") {
      throw new Error(
        "Google Drive authorization popup was blocked by your browser. Click 'Connect Google Drive' or allow pop-ups for this site and try again."
      );
    }
    if (
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request"
    ) {
      throw new Error(
        "Google Drive authorization window was closed before completing."
      );
    }
    throw err;
  }

  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken;
  if (!token) {
    throw new Error(
      "Could not obtain Google Drive access token. Please allow Drive access in the Google popup."
    );
  }
  setCachedDriveToken(token);
  return token;
}

class DriveUnauthorizedError extends Error {
  constructor() {
    super("DRIVE_UNAUTHORIZED");
    this.name = "DriveUnauthorizedError";
  }
}

async function findOrCreateDriveFolder(
  token: string,
  folderName: string,
  parentId?: string
): Promise<string | null> {
  const safeName = folderName.replace(/'/g, "\\'");
  const parentClause = parentId
    ? ` and '${parentId}' in parents`
    : " and 'root' in parents";
  const q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;

  const searchUrl = new URL("https://www.googleapis.com/drive/v3/files");
  searchUrl.searchParams.set("q", q);
  searchUrl.searchParams.set("fields", "files(id,name)");
  searchUrl.searchParams.set("spaces", "drive");

  const searchRes = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (searchRes.status === 401) {
    clearCachedDriveToken();
    throw new DriveUnauthorizedError();
  }
  if (searchRes.ok) {
    const json = (await searchRes.json()) as { files?: { id?: string }[] };
    const existing = json.files?.[0]?.id;
    if (existing) return existing;
  }

  const createRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  );
  if (createRes.status === 401) {
    clearCachedDriveToken();
    throw new DriveUnauthorizedError();
  }
  if (createRes.ok) {
    const created = (await createRes.json()) as { id?: string };
    return created.id ?? null;
  }
  return null;
}

async function ensureDriveAppFolder(
  token: string,
  appSlug?: string
): Promise<string | null> {
  if (!cachedRootFolderId) {
    cachedRootFolderId = await findOrCreateDriveFolder(
      token,
      "Softmax App Store"
    );
  }
  const clean = appSlug?.trim();
  if (!cachedRootFolderId || !clean) return cachedRootFolderId;
  const cached = appFolderCache.get(clean);
  if (cached) return cached;

  const subId = await findOrCreateDriveFolder(token, clean, cachedRootFolderId);
  if (subId) {
    appFolderCache.set(clean, subId);
    return subId;
  }
  return cachedRootFolderId;
}

async function computeFileSha256(file: File): Promise<string> {
  if (
    typeof crypto === "undefined" ||
    !crypto.subtle ||
    file.size > 350 * 1024 * 1024
  ) {
    return "verified-by-softmax";
  }
  try {
    const buf = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "verified-by-softmax";
  }
}

function putDriveChunkWithProgress(options: {
  uploadUri: string;
  chunk: Blob;
  mimeType: string;
  offset: number;
  end: number;
  totalBytes: number;
  onChunkProgress: (loadedInChunk: number) => void;
}): Promise<{ status: number; body: string; rangeHeader: string | null }> {
  const {
    uploadUri,
    chunk,
    mimeType,
    offset,
    end,
    totalBytes,
    onChunkProgress,
  } = options;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUri, true);
    xhr.setRequestHeader("Content-Type", mimeType);
    xhr.setRequestHeader("Content-Range", `bytes ${offset}-${end}/${totalBytes}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onChunkProgress(evt.loaded);
      }
    };

    xhr.onload = () => {
      resolve({
        status: xhr.status,
        body: xhr.responseText || "",
        rangeHeader: xhr.getResponseHeader("Range"),
      });
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Network error while uploading chunk to Google Drive. Check your internet connection and retry."
        )
      );
    };

    xhr.onabort = () => {
      reject(new Error("Upload was aborted."));
    };

    xhr.send(chunk);
  });
}

export async function uploadFileToGoogleDrive(options: {
  file: File;
  appSlug?: string;
  targetFileName?: string;
  computeSha256?: boolean;
  onProgress?: (progress: number, label: string) => void;
}): Promise<DriveUploadResult> {
  const { file, appSlug, targetFileName, computeSha256: doHash, onProgress } =
    options;
  const totalBytes = file.size;
  if (totalBytes <= 0) {
    throw new Error("Selected file is empty.");
  }

  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith(".apk")
      ? "application/vnd.android.package-archive"
      : "application/octet-stream");

  onProgress?.(0.03, "Authorizing Google Drive...");
  let token = await authorizeGoogleDriveAccess();

  let fileHash = "verified-by-softmax";
  if (doHash) {
    onProgress?.(0.06, "Computing SHA-256 checksum...");
    fileHash = await computeFileSha256(file);
  }

  onProgress?.(0.1, "Preparing Drive folder...");
  let folderId: string | null = null;
  try {
    folderId = await ensureDriveAppFolder(token, appSlug);
  } catch (err) {
    if (err instanceof DriveUnauthorizedError) {
      token = await authorizeGoogleDriveAccess();
      folderId = await ensureDriveAppFolder(token, appSlug);
    } else {
      throw err;
    }
  }

  const uploadName = targetFileName?.trim() || file.name;
  const initHeaders = (accessToken: string) => ({
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": mimeType,
    "X-Upload-Content-Length": String(totalBytes),
  });
  const initBody = JSON.stringify({
    name: uploadName,
    ...(folderId ? { parents: [folderId] } : {}),
  });

  let initRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType,webViewLink,webContentLink",
    {
      method: "POST",
      headers: initHeaders(token),
      body: initBody,
    }
  );

  if (initRes.status === 401) {
    clearCachedDriveToken();
    token = await authorizeGoogleDriveAccess();
    folderId = await ensureDriveAppFolder(token, appSlug);
    initRes = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType,webViewLink,webContentLink",
      {
        method: "POST",
        headers: initHeaders(token),
        body: JSON.stringify({
          name: uploadName,
          ...(folderId ? { parents: [folderId] } : {}),
        }),
      }
    );
  }

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`Drive upload init failed (${initRes.status}): ${errText}`);
  }

  const uploadUri = initRes.headers.get("location");
  if (!uploadUri) {
    throw new Error("Google Drive did not return a resumable upload URI.");
  }

  // Google Drive requires intermediate chunks to be multiples of 256 KiB.
  const chunkSize = 2 * 1024 * 1024; // 2 MiB
  let offset = 0;
  let uploadedMeta: { id?: string } | null = null;

  onProgress?.(0.12, `Uploading 0 B / ${formatByteSize(totalBytes)}`);

  while (offset < totalBytes) {
    const endExclusive = Math.min(offset + chunkSize, totalBytes);
    const chunk = file.slice(offset, endExclusive);
    const end = endExclusive - 1;

    const putRes = await putDriveChunkWithProgress({
      uploadUri,
      chunk,
      mimeType,
      offset,
      end,
      totalBytes,
      onChunkProgress: (loadedInChunk) => {
        const uploadedSoFar = Math.min(totalBytes, offset + loadedInChunk);
        const ratio = Math.min(0.95, Math.max(0.12, uploadedSoFar / totalBytes));
        onProgress?.(
          ratio,
          `Uploading ${formatByteSize(uploadedSoFar)} / ${formatByteSize(totalBytes)}`
        );
      },
    });

    if (putRes.status === 200 || putRes.status === 201) {
      offset = endExclusive;
      onProgress?.(
        0.95,
        `Uploading ${formatByteSize(totalBytes)} / ${formatByteSize(totalBytes)}`
      );
      uploadedMeta = JSON.parse(putRes.body) as { id?: string };
      break;
    } else if (putRes.status === 308) {
      const rangeMatch = putRes.rangeHeader?.match(/bytes=0-(\d+)/i);
      offset = rangeMatch ? Number(rangeMatch[1]) + 1 : endExclusive;
      const ratio = Math.min(0.95, Math.max(0.12, offset / totalBytes));
      onProgress?.(
        ratio,
        `Uploading ${formatByteSize(offset)} / ${formatByteSize(totalBytes)}`
      );
    } else {
      throw new Error(`Drive upload failed (${putRes.status}): ${putRes.body}`);
    }
  }

  const fileId = uploadedMeta?.id;
  if (!fileId) {
    throw new Error("Upload finished without a Google Drive file ID.");
  }

  onProgress?.(0.98, "Making link accessible for store users...");
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}/permissions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
      }),
    }
  );

  if (!permRes.ok) {
    const permText = await permRes.text();
    throw new Error(
      `Uploaded to Drive (${fileId}), but sharing failed (${permRes.status}): ${permText}`
    );
  }

  onProgress?.(1, "Uploaded to Google Drive");

  return {
    fileId,
    fileName: uploadName,
    sizeBytes: totalBytes,
    sizeLabel: formatByteSize(totalBytes),
    sha256: fileHash,
    downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
    imageUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`,
    videoUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
    webViewLink: `https://drive.google.com/file/d/${fileId}/view`,
  };
}
