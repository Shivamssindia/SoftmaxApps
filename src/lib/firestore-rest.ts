import type {
  AppArtifact,
  AppListing,
  AppReview,
  AppScreenshot,
  ChangelogEntry,
  PlatformType,
} from "@/types/store";

type FirestoreValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
};

interface FirestoreDoc {
  name: string;
  fields?: Record<string, FirestoreValue>;
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.integerValue !== undefined) return Number(val.integerValue);
  if (val.doubleValue !== undefined) return Number(val.doubleValue);
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.nullValue !== undefined) return null;
  if (val.timestampValue !== undefined) return val.timestampValue;
  if (val.arrayValue !== undefined) {
    return (val.arrayValue.values ?? []).map((v) => decodeValue(v));
  }
  if (val.mapValue !== undefined) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDoc(doc: FirestoreDoc): {
  id: string;
  data: Record<string, unknown>;
} {
  const id = doc.name.split("/").pop() || "";
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    data[k] = decodeValue(v);
  }
  return { id, data };
}

export function normalizeAppDoc(
  id: string,
  raw: Record<string, unknown>
): AppListing {
  const rawScreenshots = Array.isArray(raw.screenshots)
    ? (raw.screenshots as Record<string, unknown>[])
    : [];
  const screenshots: AppScreenshot[] = rawScreenshots.map((s) => ({
    title: String(s?.title || "App Preview"),
    subtitle: String(s?.subtitle || ""),
    gradient: String(
      s?.gradient || "from-emerald-950 via-teal-900 to-slate-950"
    ),
    imageUrl: s?.imageUrl ? String(s.imageUrl) : undefined,
    driveFileId: s?.driveFileId ? String(s.driveFileId) : undefined,
  }));

  const rawChangelog = Array.isArray(raw.changelog)
    ? (raw.changelog as Record<string, unknown>[])
    : [];
  const changelog: ChangelogEntry[] = rawChangelog.map((c) => ({
    version: String(c?.version || "1.0.0"),
    date: String(c?.date || ""),
    notes: Array.isArray(c?.notes) ? c.notes.map(String) : [],
  }));

  const rawArtifacts = Array.isArray(raw.artifacts)
    ? (raw.artifacts as Record<string, unknown>[])
    : [];
  const artifacts: AppArtifact[] = rawArtifacts
    .map((a) => ({
      id: String(a?.id || ""),
      platform: String(a?.platform || "android") as PlatformType,
      osLabel: String(a?.osLabel || "Android"),
      fileType: String(a?.fileType || "apk") as AppArtifact["fileType"],
      version: String(a?.version || "1.0.0"),
      versionCode: Number(a?.versionCode ?? 1),
      packageName: a?.packageName ? String(a.packageName) : undefined,
      sizeLabel: String(a?.sizeLabel || "Package"),
      sizeBytes:
        typeof a?.sizeBytes === "number" ? a.sizeBytes : undefined,
      sha256: String(a?.sha256 || ""),
      driveFileId: a?.driveFileId ? String(a.driveFileId) : undefined,
      downloadUrl: String(a?.downloadUrl || ""),
      minRequirements: String(a?.minRequirements || ""),
      architecture: a?.architecture ? String(a.architecture) : undefined,
      abiLabel: a?.abiLabel ? String(a.abiLabel) : undefined,
      updatedAt: String(a?.updatedAt || ""),
    }))
    .filter((a) => a.platform !== "web" && a.fileType !== "web");

  return {
    id,
    slug: String(raw.slug || id),
    name: String(raw.name || "Untitled App"),
    tagline: String(raw.tagline || ""),
    description: String(raw.description || ""),
    publisherTier: raw.publisherTier === "client" ? "client" : "softmax",
    publisherName: String(raw.publisherName || "Softmax"),
    developerCredit: String(
      raw.developerCredit ||
        (raw.publisherTier === "client"
          ? "Client App • Engineered by Softmax"
          : "Built & Verified by Softmax")
    ),
    category: String(raw.category || "Utilities"),
    platforms: Array.isArray(raw.platforms)
      ? (raw.platforms as PlatformType[]).filter((p) => p !== "web")
      : ["android"],
    iconGradient: String(
      raw.iconGradient || "from-emerald-400 via-teal-500 to-cyan-600"
    ),
    iconText: String(raw.iconText || "SX"),
    iconUrl: raw.iconUrl ? String(raw.iconUrl) : undefined,
    iconDriveFileId: raw.iconDriveFileId
      ? String(raw.iconDriveFileId)
      : undefined,
    videoUrl: raw.videoUrl ? String(raw.videoUrl) : undefined,
    videoDriveFileId: raw.videoDriveFileId
      ? String(raw.videoDriveFileId)
      : undefined,
    accentColor: String(raw.accentColor || "#10B981"),
    rating: Number(raw.rating ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    downloadCount: Number(raw.downloadCount ?? 0),
    featured: Boolean(raw.featured),
    trending: Boolean(raw.trending),
    isNew: Boolean(raw.isNew),
    isOfficialStoreApp: Boolean(raw.isOfficialStoreApp),
    permissions: Array.isArray(raw.permissions)
      ? raw.permissions.map(String)
      : [],
    privacyHighlights: Array.isArray(raw.privacyHighlights)
      ? raw.privacyHighlights.map(String)
      : [],
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    screenshots,
    changelog,
    artifacts,
    status:
      raw.status === "beta" || raw.status === "archived"
        ? raw.status
        : "published",
    updatedAt: String(raw.updatedAt || new Date().toISOString().slice(0, 10)),
    createdAt: String(raw.createdAt || new Date().toISOString().slice(0, 10)),
  };
}

function getProjectId(): string | null {
  const id = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  return id || null;
}

export async function fetchStoreAppsFromServer(): Promise<{
  apps: AppListing[];
  ok: boolean;
}> {
  const projectId = getProjectId();
  if (!projectId) return { apps: [], ok: false };

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/apps?pageSize=200`;
    const res = await fetch(endpoint, { cache: "no-store" });
    if (!res.ok) return { apps: [], ok: false };

    const json = (await res.json()) as { documents?: FirestoreDoc[] };
    const rawApps = (json.documents ?? [])
      .map((d) => {
        const { id, data } = decodeFirestoreDoc(d);
        return normalizeAppDoc(id, data);
      })
      .filter((app) => app.status !== "archived")
      .sort((a, b) => b.downloadCount - a.downloadCount);

    const apps = await Promise.all(
      rawApps.map(async (app) => {
        const reviews = await fetchAppReviewsFromServer(app.id);
        const reviewCount = reviews.length;
        const rating =
          reviewCount > 0
            ? Number(
                (
                  reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
                ).toFixed(1)
              )
            : 0;
        return {
          ...app,
          rating,
          reviewCount,
        };
      })
    );

    return { apps, ok: true };
  } catch {
    return { apps: [], ok: false };
  }
}

export async function fetchAppBySlugFromServer(slug: string): Promise<{
  app: AppListing | null;
  officialApp: AppListing | null;
  ok: boolean;
}> {
  const { apps, ok } = await fetchStoreAppsFromServer();
  if (!ok) return { app: null, officialApp: null, ok: false };
  const match =
    apps.find((item) => item.slug === slug || item.id === slug) ?? null;
  const officialApp =
    apps.find((a) => a.isOfficialStoreApp) ??
    apps.find(
      (a) => a.slug === "softmax-apps" || a.slug === "softmax-android-store"
    ) ??
    null;
  return { app: match, officialApp, ok: true };
}

export async function fetchAppByIdFromServer(
  appId: string
): Promise<AppListing | null> {
  const projectId = getProjectId();
  if (!projectId) return null;

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/apps/${encodeURIComponent(appId)}`;
    const res = await fetch(endpoint, { cache: "no-store" });
    if (!res.ok) return null;

    const doc = (await res.json()) as FirestoreDoc;
    const { id, data } = decodeFirestoreDoc(doc);
    return normalizeAppDoc(id, data);
  } catch {
    return null;
  }
}

export async function fetchAppReviewsFromServer(
  appId: string
): Promise<AppReview[]> {
  const projectId = getProjectId();
  if (!projectId) return [];

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/apps/${encodeURIComponent(
      appId
    )}/reviews?pageSize=100`;
    const res = await fetch(endpoint, { cache: "no-store" });
    if (!res.ok) return [];

    const json = (await res.json()) as { documents?: FirestoreDoc[] };
    return (json.documents ?? [])
      .map((d) => {
        const { id, data } = decodeFirestoreDoc(d);
        return {
          id,
          appId,
          userId: String(data.userId || ""),
          userName: String(data.userName || "Softmax User"),
          userPhoto: data.userPhoto ? String(data.userPhoto) : null,
          rating: Number(data.rating || 5),
          comment: String(data.comment || ""),
          platformUsed: (data.platformUsed as PlatformType) || "android",
          createdAt: String(data.createdAt || ""),
          updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}
