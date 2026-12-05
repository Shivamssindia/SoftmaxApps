"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CloudUpload,
  HardDrive,
  ImagePlus,
  Laptop,
  Link2,
  Loader2,
  Plus,
  ShieldCheck,
  Smartphone,
  TabletSmartphone,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  ANDROID_ABI_SPECS,
  type AndroidAbiSpec,
  authorizeGoogleDriveAccess,
  extractDriveFileId,
  hasCachedDriveToken,
  ICON_GRADIENTS,
  slugify,
  STORE_CATEGORIES,
  STORE_PLATFORMS,
  uploadFileToGoogleDrive,
} from "@/lib/admin-service";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type {
  AppArtifact,
  AppListing,
  AppScreenshot,
  ChangelogEntry,
  FileFormat,
  PlatformType,
  PublisherTier,
} from "@/types/store";

interface AdminAppEditorModalProps {
  initialApp: AppListing | null;
  onClose: () => void;
  onSave: (app: AppListing) => Promise<void>;
  onDriveAuthorized?: () => void;
}

const DEFAULT_PRIVACY = [
  "Zero third-party ad trackers",
  "Signed & verified by Softmax Engineering",
  "Encrypted cloud sync",
];

function defaultFileTypeFor(platform: PlatformType): FileFormat {
  if (platform === "android") return "apk";
  if (platform === "desktop") return "exe";
  if (platform === "ios") return "ipa";
  return "zip";
}

export function AdminAppEditorModal({
  initialApp,
  onClose,
  onSave,
  onDriveAuthorized,
}: AdminAppEditorModalProps) {
  const isEditing = Boolean(initialApp);
  const initialAndroid = initialApp?.artifacts.find(
    (a) => a.platform === "android"
  );

  const [name, setName] = useState(initialApp?.name ?? "");
  const [slug, setSlug] = useState(initialApp?.slug ?? "");
  const [slugManual, setSlugManual] = useState(Boolean(initialApp));
  const [tagline, setTagline] = useState(initialApp?.tagline ?? "");
  const [description, setDescription] = useState(initialApp?.description ?? "");
  const [publisherTier, setPublisherTier] = useState<PublisherTier>(
    initialApp?.publisherTier ?? "softmax"
  );
  const [publisherName, setPublisherName] = useState(
    initialApp?.publisherName ?? "Softmax"
  );
  const [category, setCategory] = useState<string>(
    initialApp?.category ?? STORE_CATEGORIES[0]
  );
  const [iconGradient, setIconGradient] = useState(
    initialApp?.iconGradient ?? ICON_GRADIENTS[0].cssClass
  );
  const [iconText, setIconText] = useState(initialApp?.iconText ?? "SX");
  const [iconUrl, setIconUrl] = useState(initialApp?.iconUrl ?? "");
  const [iconDriveFileId, setIconDriveFileId] = useState<string | undefined>(
    initialApp?.iconDriveFileId
  );

  const [videoUrl, setVideoUrl] = useState(initialApp?.videoUrl ?? "");
  const [videoDriveFileId, setVideoDriveFileId] = useState<string | undefined>(
    initialApp?.videoDriveFileId
  );

  const [platforms, setPlatforms] = useState<PlatformType[]>(
    initialApp?.platforms.length
      ? initialApp.platforms.filter((p) => p !== "web")
      : ["android"]
  );
  const [status, setStatus] = useState<"published" | "beta" | "archived">(
    initialApp?.status ?? "published"
  );
  const [featured, setFeatured] = useState(initialApp?.featured ?? false);
  const [trending, setTrending] = useState(initialApp?.trending ?? false);
  const [isNew, setIsNew] = useState(initialApp?.isNew ?? false);
  const [isOfficialStoreApp, setIsOfficialStoreApp] = useState(
    initialApp?.isOfficialStoreApp ?? false
  );

  const [androidPkg, setAndroidPkg] = useState(
    initialAndroid?.packageName ?? ""
  );
  const [androidVersion, setAndroidVersion] = useState(
    initialAndroid?.version ?? "1.0.0"
  );
  const [androidVersionCode, setAndroidVersionCode] = useState(
    String(initialAndroid?.versionCode ?? 10000)
  );
  const [androidMinReq, setAndroidMinReq] = useState(
    initialAndroid?.minRequirements ?? "Android 8.0 or newer"
  );

  const [artifacts, setArtifacts] = useState<AppArtifact[]>(
    initialApp?.artifacts ?? []
  );
  const [screenshots, setScreenshots] = useState<AppScreenshot[]>(
    initialApp?.screenshots ?? []
  );

  const [whatsNewText, setWhatsNewText] = useState(
    initialApp?.changelog[0]?.notes.join("\n") ?? ""
  );
  const [permissionsText, setPermissionsText] = useState(
    initialApp?.permissions.join("\n") ?? ""
  );
  const [privacyText, setPrivacyText] = useState(
    (initialApp?.privacyHighlights.length
      ? initialApp.privacyHighlights
      : DEFAULT_PRIVACY
    ).join("\n")
  );
  const [tagsText, setTagsText] = useState(initialApp?.tags.join(", ") ?? "");

  // Upload & form feedback state
  const [driveReady, setDriveReady] = useState(() => hasCachedDriveToken());
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const [activeUploadKey, setActiveUploadKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [apkErrorMsg, setApkErrorMsg] = useState<string | null>(null);

  // Manual Drive link toggles
  const [manualApkSlot, setManualApkSlot] = useState<string | null>(null);
  const [manualApkUrl, setManualApkUrl] = useState("");
  const [manualApkSize, setManualApkSize] = useState("25 MB");
  const [manualShotUrl, setManualShotUrl] = useState("");
  const [showShotUrlBox, setShowShotUrlBox] = useState(false);

  // Other build sub-form (Desktop / iOS)
  const [showOtherForm, setShowOtherForm] = useState(false);
  const [editingOtherIdx, setEditingOtherIdx] = useState<number | null>(null);
  const [otherPlatform, setOtherPlatform] = useState<"desktop" | "ios">(
    "desktop"
  );
  const [otherOsLabel, setOtherOsLabel] = useState("Windows 10 / 11");
  const [otherFileType, setOtherFileType] = useState<FileFormat>("exe");
  const [otherVersion, setOtherVersion] = useState("1.0.0");
  const [otherSize, setOtherSize] = useState("45 MB");
  const [otherUrl, setOtherUrl] = useState("");
  const [otherDriveId, setOtherDriveId] = useState<string | undefined>();
  const [otherMinReq, setOtherMinReq] = useState("Windows 10 or newer");

  const iconInputRef = useRef<HTMLInputElement>(null);
  const shotsInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const otherBuildInputRef = useRef<HTMLInputElement>(null);
  const apkInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [fallbackSlug] = useState(() => `app-${Date.now()}`);
  const effectiveSlug = useMemo(() => {
    const clean = slugify(slug || name);
    return clean || fallbackSlug;
  }, [slug, name, fallbackSlug]);

  const activeGradient = useMemo(
    () =>
      ICON_GRADIENTS.find((g) => g.cssClass === iconGradient) ??
      ICON_GRADIENTS[0],
    [iconGradient]
  );

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugManual && !isEditing) {
      setSlug(slugify(val));
    }
    if (!isEditing && val.trim().length >= 2 && iconText === "SX") {
      const words = val.trim().split(/\s+/);
      const initials =
        words.length >= 2
          ? `${words[0][0]}${words[1][0]}`.toUpperCase()
          : val.trim().slice(0, 2).toUpperCase();
      setIconText(initials);
    }
  };

  const findAndroidArtifact = (arch: string) =>
    artifacts.find((a) => {
      if (a.platform !== "android") return false;
      const aArch = (a.architecture || "").toLowerCase();
      if (aArch === arch.toLowerCase()) return true;
      return (
        arch === "arm64-v8a" &&
        a.abiLabel === "64"
      );
    });

  const handleConnectDrive = async (nextActionLabel?: string) => {
    setErrorMsg(null);
    setApkErrorMsg(null);
    setDriveNotice(null);
    setConnectingDrive(true);
    try {
      await authorizeGoogleDriveAccess();
      setDriveReady(true);
      onDriveAuthorized?.();
      setDriveNotice(
        nextActionLabel
          ? `Google Drive connected! Now click "${nextActionLabel}" to select your file.`
          : "Google Drive connected! You can now select and upload APKs or media."
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Google Drive authorization failed.";
      setErrorMsg(msg);
      if (nextActionLabel?.toLowerCase().includes("apk")) {
        setApkErrorMsg(msg);
      }
    } finally {
      setConnectingDrive(false);
    }
  };

  const openPickerWithDriveAuth = (
    inputEl: HTMLInputElement | null,
    buttonLabel: string
  ) => {
    setErrorMsg(null);
    setApkErrorMsg(null);
    setDriveNotice(null);

    if (!hasCachedDriveToken()) {
      setDriveReady(false);
      void handleConnectDrive(buttonLabel);
      return;
    }

    if (!inputEl) return;
    inputEl.value = "";
    inputEl.click();
  };

  const handleUploadIcon = async (file: File) => {
    setErrorMsg(null);
    setDriveNotice(null);
    setActiveUploadKey("icon");
    setUploadProgress(0.05);
    setUploadStatus("Uploading icon...");
    try {
      const res = await uploadFileToGoogleDrive({
        file,
        appSlug: effectiveSlug,
        targetFileName: `${effectiveSlug}_icon_${file.name}`,
        onProgress: (p, lbl) => {
          setUploadProgress(p);
          setUploadStatus(lbl);
        },
      });
      setIconUrl(res.imageUrl);
      setIconDriveFileId(res.fileId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Icon upload failed.");
    } finally {
      setActiveUploadKey(null);
      setDriveReady(hasCachedDriveToken());
    }
  };

  const handleUploadScreenshots = async (files: FileList) => {
    setErrorMsg(null);
    setDriveNotice(null);
    setActiveUploadKey("screenshots");
    try {
      const uploaded: AppScreenshot[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgress(0.05);
        setUploadStatus(`Uploading image ${i + 1}/${files.length}...`);
        const res = await uploadFileToGoogleDrive({
          file,
          appSlug: effectiveSlug,
          targetFileName: `${effectiveSlug}_screen_${screenshots.length + i + 1}_${file.name}`,
          onProgress: (p, lbl) => {
            setUploadProgress(p);
            setUploadStatus(`Image ${i + 1}/${files.length}: ${lbl}`);
          },
        });
        uploaded.push({
          title: `Screen ${screenshots.length + uploaded.length + 1}`,
          subtitle: name.trim() || "App Preview",
          gradient: "from-emerald-950 via-teal-900 to-slate-950",
          imageUrl: res.imageUrl,
          driveFileId: res.fileId,
        });
      }
      setScreenshots((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Screenshot upload failed."
      );
    } finally {
      setActiveUploadKey(null);
      setDriveReady(hasCachedDriveToken());
    }
  };

  const handleUploadVideo = async (file: File) => {
    setErrorMsg(null);
    setDriveNotice(null);
    setActiveUploadKey("video");
    setUploadProgress(0.05);
    setUploadStatus("Uploading demo video...");
    try {
      const res = await uploadFileToGoogleDrive({
        file,
        appSlug: effectiveSlug,
        targetFileName: `${effectiveSlug}_promo_${file.name}`,
        onProgress: (p, lbl) => {
          setUploadProgress(p);
          setUploadStatus(lbl);
        },
      });
      setVideoUrl(res.videoUrl);
      setVideoDriveFileId(res.fileId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setActiveUploadKey(null);
      setDriveReady(hasCachedDriveToken());
    }
  };

  const handleUploadApk = async (spec: AndroidAbiSpec, file: File) => {
    const isApkName = file.name.toLowerCase().endsWith(".apk");
    const isApkMime = file.type === "application/vnd.android.package-archive";
    if (!isApkName && !isApkMime) {
      const msg = `Please select a valid .apk file (selected: ${file.name})`;
      setErrorMsg(msg);
      setApkErrorMsg(msg);
      return;
    }
    setErrorMsg(null);
    setApkErrorMsg(null);
    setDriveNotice(null);
    setActiveUploadKey(spec.architecture);
    setUploadProgress(0.05);
    setUploadStatus(`Starting ${spec.shortTitle} upload...`);
    try {
      const ver = androidVersion.trim() || "1.0.0";
      const res = await uploadFileToGoogleDrive({
        file,
        appSlug: effectiveSlug,
        targetFileName: `${effectiveSlug}_v${ver}_${spec.abiLabel}_${spec.architecture}.apk`,
        computeSha256: true,
        onProgress: (p, lbl) => {
          setUploadProgress(p);
          setUploadStatus(`${spec.abiLabel}: ${lbl}`);
        },
      });

      const today = new Date().toISOString().slice(0, 10);
      const artifact: AppArtifact = {
        id: `${effectiveSlug}-android-${spec.architecture}`,
        platform: "android",
        osLabel: spec.osLabel,
        fileType: "apk",
        version: ver,
        versionCode: Number.parseInt(androidVersionCode, 10) || 10000,
        packageName: androidPkg.trim() || undefined,
        sizeLabel: res.sizeLabel,
        sizeBytes: res.sizeBytes,
        sha256: res.sha256,
        driveFileId: res.fileId,
        downloadUrl: res.downloadUrl,
        minRequirements: androidMinReq.trim() || "Android 8.0 or newer",
        architecture: spec.architecture,
        abiLabel: spec.abiLabel,
        updatedAt: today,
      };

      setArtifacts((prev) => [
        ...prev.filter(
          (a) =>
            !(
              a.platform === "android" &&
              (a.architecture === spec.architecture ||
                a.abiLabel === spec.abiLabel)
            )
        ),
        artifact,
      ]);
      if (!platforms.includes("android")) {
        setPlatforms((prev) => [...prev, "android"]);
      }
      setDriveNotice(`${spec.shortTitle} uploaded to Google Drive (${res.sizeLabel}).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "APK upload failed.";
      setErrorMsg(msg);
      setApkErrorMsg(msg);
    } finally {
      setActiveUploadKey(null);
      setDriveReady(hasCachedDriveToken());
      const inputEl = apkInputRefs.current[spec.architecture];
      if (inputEl) inputEl.value = "";
    }
  };

  const handleAttachManualApkLink = (spec: AndroidAbiSpec) => {
    const raw = manualApkUrl.trim();
    if (!raw) return;
    const driveId = extractDriveFileId(raw) ?? undefined;
    const today = new Date().toISOString().slice(0, 10);
    const ver = androidVersion.trim() || "1.0.0";
    const artifact: AppArtifact = {
      id: `${effectiveSlug}-android-${spec.architecture}`,
      platform: "android",
      osLabel: spec.osLabel,
      fileType: "apk",
      version: ver,
      versionCode: Number.parseInt(androidVersionCode, 10) || 10000,
      packageName: androidPkg.trim() || undefined,
      sizeLabel: manualApkSize.trim() || "Package",
      sha256: "verified-by-softmax",
      driveFileId: driveId,
      downloadUrl: driveId
        ? `https://drive.google.com/uc?export=download&id=${driveId}`
        : raw,
      minRequirements: androidMinReq.trim() || "Android 8.0 or newer",
      architecture: spec.architecture,
      abiLabel: spec.abiLabel,
      updatedAt: today,
    };
    setArtifacts((prev) => [
      ...prev.filter(
        (a) =>
          !(
            a.platform === "android" &&
            (a.architecture === spec.architecture ||
              a.abiLabel === spec.abiLabel)
          )
      ),
      artifact,
    ]);
    if (!platforms.includes("android")) {
      setPlatforms((prev) => [...prev, "android"]);
    }
    setManualApkSlot(null);
    setManualApkUrl("");
  };

  const openOtherBuildForm = (idx?: number) => {
    if (typeof idx === "number") {
      const art = artifacts[idx];
      setEditingOtherIdx(idx);
      setOtherPlatform(art.platform === "ios" ? "ios" : "desktop");
      setOtherOsLabel(art.osLabel);
      setOtherFileType(art.fileType);
      setOtherVersion(art.version);
      setOtherSize(art.sizeLabel);
      setOtherUrl(art.downloadUrl);
      setOtherDriveId(art.driveFileId);
      setOtherMinReq(art.minRequirements);
    } else {
      setEditingOtherIdx(null);
      setOtherPlatform("desktop");
      setOtherOsLabel("Windows 10 / 11");
      setOtherFileType("exe");
      setOtherVersion("1.0.0");
      setOtherSize("45 MB");
      setOtherUrl("");
      setOtherDriveId(undefined);
      setOtherMinReq("Windows 10 or newer");
    }
    setShowOtherForm(true);
  };

  const handleUploadOtherBuild = async (file: File) => {
    setErrorMsg(null);
    setActiveUploadKey("other-build");
    setUploadProgress(0.05);
    setUploadStatus(`Uploading ${file.name}...`);
    try {
      const res = await uploadFileToGoogleDrive({
        file,
        appSlug: effectiveSlug,
        targetFileName: `${effectiveSlug}_${otherPlatform}_${file.name}`,
        computeSha256: true,
        onProgress: (p, lbl) => {
          setUploadProgress(p);
          setUploadStatus(lbl);
        },
      });
      setOtherUrl(res.downloadUrl);
      setOtherDriveId(res.fileId);
      setOtherSize(res.sizeLabel);
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (
        ext === "exe" ||
        ext === "msi" ||
        ext === "dmg" ||
        ext === "appimage" ||
        ext === "deb" ||
        ext === "ipa" ||
        ext === "zip"
      ) {
        setOtherFileType(ext);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Build upload failed.");
    } finally {
      setActiveUploadKey(null);
      setDriveReady(hasCachedDriveToken());
      if (otherBuildInputRef.current) otherBuildInputRef.current.value = "";
    }
  };

  const saveOtherBuild = () => {
    if (!otherUrl.trim()) {
      setErrorMsg("Enter a Google Drive link or upload a build file.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const driveId = otherDriveId || extractDriveFileId(otherUrl) || undefined;
    const artifact: AppArtifact = {
      id:
        editingOtherIdx !== null
          ? artifacts[editingOtherIdx].id
          : `${effectiveSlug}-${otherPlatform}-${Date.now()}`,
      platform: otherPlatform,
      osLabel:
        otherOsLabel.trim() ||
        (otherPlatform === "ios" ? "iPhone & iPad" : "Windows 10 / 11"),
      fileType: otherFileType || defaultFileTypeFor(otherPlatform),
      version: otherVersion.trim() || "1.0.0",
      versionCode: 10000,
      sizeLabel: otherSize.trim() || "Package",
      sha256: "verified-by-softmax",
      driveFileId: driveId,
      downloadUrl: driveId
        ? `https://drive.google.com/uc?export=download&id=${driveId}`
        : otherUrl.trim(),
      minRequirements: otherMinReq.trim() || "Latest OS",
      updatedAt: today,
    };

    setArtifacts((prev) => {
      if (editingOtherIdx !== null) {
        return prev.map((a, i) => (i === editingOtherIdx ? artifact : a));
      }
      return [...prev, artifact];
    });
    if (!platforms.includes(otherPlatform)) {
      setPlatforms((prev) => [...prev, otherPlatform]);
    }
    setShowOtherForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeUploadKey) {
      setErrorMsg("Please wait for the active Google Drive upload to finish.");
      return;
    }
    if (!name.trim() || !tagline.trim() || !description.trim()) {
      setErrorMsg("App name, short tagline, and full description are required.");
      return;
    }
    if (platforms.length === 0) {
      setErrorMsg("Select at least one supported device platform.");
      return;
    }
    if (artifacts.length === 0) {
      setErrorMsg(
        "Upload or attach at least one build (Android 64/32/64X APK or Desktop/iOS build)."
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const ver = androidVersion.trim() || "1.0.0";
    const verCode = Number.parseInt(androidVersionCode, 10) || 10000;
    const syncedArtifacts = artifacts.map((art) =>
      art.platform === "android"
        ? {
            ...art,
            version: ver,
            versionCode: verCode,
            packageName: androidPkg.trim() || art.packageName,
            minRequirements:
              androidMinReq.trim() || art.minRequirements || "Android 8.0+",
          }
        : art
    );

    const notes = whatsNewText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const changelog: ChangelogEntry[] = [
      ...(notes.length > 0
        ? [{ version: syncedArtifacts[0].version, date: today, notes }]
        : []),
      ...(initialApp && initialApp.changelog.length > 1
        ? initialApp.changelog.slice(1)
        : []),
    ];

    const model: AppListing = {
      id: initialApp?.id ?? effectiveSlug,
      slug: effectiveSlug,
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      publisherTier,
      publisherName: publisherName.trim() || "Softmax",
      developerCredit:
        publisherTier === "softmax"
          ? "Built & Verified by Softmax"
          : "Client App • Engineered by Softmax",
      category,
      platforms,
      iconGradient,
      iconText: (iconText.trim() || "SX").toUpperCase().slice(0, 3),
      iconUrl: iconUrl.trim() || undefined,
      iconDriveFileId: iconDriveFileId || extractDriveFileId(iconUrl) || undefined,
      videoUrl: videoUrl.trim() || undefined,
      videoDriveFileId:
        videoDriveFileId || extractDriveFileId(videoUrl) || undefined,
      accentColor: publisherTier === "softmax" ? "#10B981" : "#3B82F6",
      rating: initialApp?.rating ?? 0,
      reviewCount: initialApp?.reviewCount ?? 0,
      downloadCount: initialApp?.downloadCount ?? 0,
      featured,
      trending,
      isNew,
      isOfficialStoreApp,
      permissions: permissionsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      privacyHighlights: privacyText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      tags: tagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      screenshots,
      changelog,
      artifacts: syncedArtifacts,
      status,
      updatedAt: today,
      createdAt: initialApp?.createdAt ?? today,
    };

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(model);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save app.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0D131F] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {isEditing ? `Edit ${initialApp?.name}` : "Upload New App"}
            </h2>
            <p className="text-xs text-slate-400">
              Upload APKs (64/32/64X), icons, screenshots &amp; videos directly
              to Google Drive &amp; Firestore
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-app-editor-form"
              disabled={saving || Boolean(activeUploadKey)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <span>Publish to Store</span>
              )}
            </button>
          </div>
        </div>

        {/* Pinned Google Drive, Upload Progress & Error Bar (Always Visible) */}
        <div className="space-y-2.5 border-b border-white/10 bg-[#0A0F1A] px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <HardDrive
                className={`h-3.5 w-3.5 ${
                  driveReady ? "text-emerald-400" : "text-amber-400"
                }`}
              />
              <span
                className={
                  driveReady
                    ? "font-medium text-emerald-300"
                    : "font-medium text-amber-200"
                }
              >
                {driveReady
                  ? "Google Drive connected — ready for APK & media uploads"
                  : "Connect Google Drive first to upload APKs, icons & media"}
              </span>
            </div>
            {!driveReady ? (
              <button
                type="button"
                disabled={connectingDrive || Boolean(activeUploadKey)}
                onClick={() => void handleConnectDrive()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
              >
                {connectingDrive ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <HardDrive className="h-3.5 w-3.5" />
                )}
                <span>
                  {connectingDrive ? "Connecting..." : "Connect Google Drive"}
                </span>
              </button>
            ) : null}
          </div>

          {driveNotice ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
              <span>{driveNotice}</span>
              <button type="button" onClick={() => setDriveNotice(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {activeUploadKey ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {uploadStatus}
                </span>
                <span>{Math.round(uploadProgress * 100)}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${Math.round(uploadProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </span>
              <button type="button" onClick={() => setErrorMsg(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Body */}
        <form
          id="admin-app-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-6 overflow-y-auto p-6"
        >

          {/* 1. Basic Details */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Basic Details</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  App Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Softmax CRM Pro"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManual(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="softmax-crm-pro"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Short Tagline *
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Fast, verified enterprise tool for teams"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Full Description *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe features, capabilities, and release notes..."
                className="w-full rounded-xl border border-white/10 bg-black/30 p-3.5 text-sm text-white outline-none focus:border-emerald-400/60"
              />
            </div>
          </section>

          {/* 2. Verification & Category */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Verification Badge &amp; Category
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Publisher Tier
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPublisherTier("softmax");
                      if (!publisherName.trim()) setPublisherName("Softmax");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      publisherTier === "softmax"
                        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                        : "border-white/10 bg-black/30 text-slate-400"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Softmax</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublisherTier("client")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      publisherTier === "client"
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                        : "border-white/10 bg-black/30 text-slate-400"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Client</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Publisher / Company Name
                </label>
                <input
                  type="text"
                  value={publisherName}
                  onChange={(e) => setPublisherName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-400/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B101B] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-400/60"
                >
                  {STORE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 3. App Icon */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                App Icon (Google Drive)
              </h3>
              <input
                ref={iconInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadIcon(f);
                }}
              />
              <button
                type="button"
                disabled={Boolean(activeUploadKey) || connectingDrive}
                onClick={() =>
                  openPickerWithDriveAuth(iconInputRef.current, "Upload Icon")
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
              >
                <CloudUpload className="h-3.5 w-3.5 text-emerald-400" />
                <span>{driveReady ? "Upload Icon" : "Connect & Upload Icon"}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {resolveDriveImageSrc(iconUrl, iconDriveFileId, "w400") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveDriveImageSrc(iconUrl, iconDriveFileId, "w400")}
                  alt="App icon"
                  className="h-16 w-16 rounded-2xl object-cover ring-1 ring-white/15"
                />
              ) : (
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-black text-white shadow-lg"
                  style={{ background: activeGradient.previewBg }}
                >
                  {(iconText || "SX").toUpperCase()}
                </div>
              )}
              <div className="grid flex-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Fallback Initials
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={iconText}
                    onChange={(e) => setIconText(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white uppercase outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Icon URL or Google Drive Link
                  </label>
                  <input
                    type="text"
                    value={iconUrl}
                    onChange={(e) => setIconUrl(e.target.value)}
                    placeholder="Uploaded Drive thumbnail URL or paste image link"
                    className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Fallback Color:</span>
              {ICON_GRADIENTS.map((g) => (
                <button
                  key={g.cssClass}
                  type="button"
                  onClick={() => setIconGradient(g.cssClass)}
                  title={g.label}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition ${
                    iconGradient === g.cssClass
                      ? "border-white scale-105"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                  style={{ background: g.previewBg }}
                >
                  {iconGradient === g.cssClass ? (
                    <Check className="h-4 w-4 text-white" />
                  ) : null}
                </button>
              ))}
            </div>
          </section>

          {/* 4. Screenshots & Video */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Screenshots &amp; Promo Video (Google Drive)
              </h3>
              <div className="flex items-center gap-2">
                <input
                  ref={shotsInputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void handleUploadScreenshots(e.target.files);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowShotUrlBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Add Image URL</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(activeUploadKey) || connectingDrive}
                  onClick={() =>
                    openPickerWithDriveAuth(
                      shotsInputRef.current,
                      "Upload Images"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    {driveReady ? "Upload Images" : "Connect & Upload"}
                  </span>
                </button>
              </div>
            </div>

            {showShotUrlBox ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualShotUrl}
                  onChange={(e) => setManualShotUrl(e.target.value)}
                  placeholder="Paste Google Drive image link or direct image URL..."
                  className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const raw = manualShotUrl.trim();
                    if (!raw) return;
                    const driveId = extractDriveFileId(raw) ?? undefined;
                    setScreenshots((prev) => [
                      ...prev,
                      {
                        title: `Screen ${prev.length + 1}`,
                        subtitle: name.trim() || "App Preview",
                        gradient: "from-emerald-950 via-teal-900 to-slate-950",
                        imageUrl: driveId
                          ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`
                          : raw,
                        driveFileId: driveId,
                      },
                    ]);
                    setManualShotUrl("");
                    setShowShotUrlBox(false);
                  }}
                  className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950"
                >
                  Add
                </button>
              </div>
            ) : null}

            {screenshots.length > 0 ? (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {screenshots.map((shot, idx) => {
                  const shotSrc = resolveDriveImageSrc(
                    shot.imageUrl,
                    shot.driveFileId,
                    "w1200"
                  );
                  return (
                    <div
                      key={`${shot.title}-${idx}`}
                      className="relative h-28 w-44 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40"
                    >
                      {shotSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={shotSrc}
                          alt={shot.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-2 text-xs text-slate-400">
                          {shot.title}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setScreenshots((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/80 p-1 text-rose-400 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No screenshots added yet. Upload images to Google Drive or add
                an image link.
              </p>
            )}

            {/* Promo Video */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Video
                  className={`h-5 w-5 shrink-0 ${
                    videoUrl ? "text-emerald-400" : "text-slate-400"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white">
                    App Demo / Promo Video
                  </p>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setVideoDriveFileId(
                        extractDriveFileId(e.target.value) ?? undefined
                      );
                    }}
                    placeholder="Upload MP4/WebM or paste Google Drive video link..."
                    className="mt-1 w-full bg-transparent text-xs text-slate-300 placeholder-slate-500 outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadVideo(f);
                  }}
                />
                {videoUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoUrl("");
                      setVideoDriveFileId(undefined);
                    }}
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={Boolean(activeUploadKey) || connectingDrive}
                  onClick={() =>
                    openPickerWithDriveAuth(
                      videoInputRef.current,
                      videoUrl ? "Replace Video" : "Upload Video"
                    )
                  }
                  className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
                >
                  {driveReady
                    ? videoUrl
                      ? "Replace Video"
                      : "Upload Video"
                    : "Connect & Upload"}
                </button>
              </div>
            </div>
          </section>

          {/* 5. Android APK Builds (64 / 32 / 64X) */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Android APKs — 64, 32 &amp; 64X (Google Drive)
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-300">
                  Android Package Name
                </label>
                <input
                  type="text"
                  value={androidPkg}
                  onChange={(e) => setAndroidPkg(e.target.value)}
                  placeholder="in.softmax.example"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Version Name
                </label>
                <input
                  type="text"
                  value={androidVersion}
                  onChange={(e) => setAndroidVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Version Code
                </label>
                <input
                  type="number"
                  value={androidVersionCode}
                  onChange={(e) => setAndroidVersionCode(e.target.value)}
                  placeholder="10000"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Minimum Android Requirement
              </label>
              <input
                type="text"
                value={androidMinReq}
                onChange={(e) => setAndroidMinReq(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            {apkErrorMsg ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{apkErrorMsg}</span>
                </span>
                <button type="button" onClick={() => setApkErrorMsg(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            <div className="space-y-2.5">
              {ANDROID_ABI_SPECS.map((spec) => {
                const existing = findAndroidArtifact(spec.architecture);
                const isManualOpen = manualApkSlot === spec.architecture;
                const isThisUploading = activeUploadKey === spec.architecture;
                const uploadBtnLabel = driveReady
                  ? existing
                    ? "Replace"
                    : "Upload APK"
                  : "Connect Drive & Upload";
                return (
                  <div
                    key={spec.architecture}
                    className={`rounded-xl border p-3.5 ${
                      isThisUploading
                        ? "border-emerald-400/60 bg-emerald-500/10"
                        : existing
                        ? "border-emerald-500/40 bg-emerald-500/[0.06]"
                        : "border-white/10 bg-black/25"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-black ${
                            existing
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-white/10 text-slate-200"
                          }`}
                        >
                          {spec.abiLabel}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            {spec.shortTitle}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {existing
                              ? `${existing.sizeLabel} • Drive ID: ${
                                  existing.driveFileId ?? "Linked"
                                }`
                              : spec.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          ref={(el) => {
                            apkInputRefs.current[spec.architecture] = el;
                          }}
                          type="file"
                          accept=".apk,application/vnd.android.package-archive"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadApk(spec, f);
                          }}
                        />
                        {existing ? (
                          <button
                            type="button"
                            onClick={() =>
                              setArtifacts((prev) =>
                                prev.filter((a) => a.id !== existing.id)
                              )
                            }
                            className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                            title="Remove APK"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            setManualApkSlot(
                              isManualOpen ? null : spec.architecture
                            )
                          }
                          className="rounded-xl border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-white/5"
                        >
                          Paste Link
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(activeUploadKey) || connectingDrive}
                          onClick={() =>
                            openPickerWithDriveAuth(
                              apkInputRefs.current[spec.architecture],
                              existing ? "Replace" : "Upload APK"
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
                        >
                          {isThisUploading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                          ) : (
                            <CloudUpload className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                          <span>
                            {isThisUploading ? "Uploading..." : uploadBtnLabel}
                          </span>
                        </button>
                      </div>
                    </div>

                    {isThisUploading ? (
                      <div className="mt-3 border-t border-emerald-500/20 pt-2.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-300">
                          <span className="truncate">{uploadStatus}</span>
                          <span>{Math.round(uploadProgress * 100)}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{
                              width: `${Math.round(uploadProgress * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {isManualOpen ? (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                        <input
                          type="text"
                          value={manualApkUrl}
                          onChange={(e) => setManualApkUrl(e.target.value)}
                          placeholder="Paste Google Drive APK share link or file ID..."
                          className="min-w-[200px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <input
                          type="text"
                          value={manualApkSize}
                          onChange={(e) => setManualApkSize(e.target.value)}
                          placeholder="Size (e.g. 24 MB)"
                          className="w-28 rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAttachManualApkLink(spec)}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                        >
                          Save Link
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6. Desktop / iPhone Builds */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Desktop / iPhone Builds (Optional)
              </h3>
              <button
                type="button"
                onClick={() => openOtherBuildForm()}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Build</span>
              </button>
            </div>

            {artifacts
              .map((art, idx) => ({ art, idx }))
              .filter(({ art }) => art.platform !== "android")
              .map(({ art, idx }) => (
                <div
                  key={art.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      {art.platform.toUpperCase()} • {art.osLabel} (v
                      {art.version})
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {art.sizeLabel} • {art.downloadUrl}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openOtherBuildForm(idx)}
                      className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setArtifacts((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

            {showOtherForm ? (
              <div className="rounded-xl border border-sky-500/30 bg-black/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    {(["desktop", "ios"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setOtherPlatform(p);
                          if (p === "desktop") {
                            setOtherOsLabel("Windows 10 / 11");
                            setOtherFileType("exe");
                            setOtherMinReq("Windows 10 or newer");
                          } else {
                            setOtherOsLabel("iPhone & iPad");
                            setOtherFileType("ipa");
                            setOtherMinReq("iOS 15.0 or newer");
                          }
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          otherPlatform === p
                            ? "bg-sky-500 text-slate-950"
                            : "bg-white/5 text-slate-300"
                        }`}
                      >
                        {p === "desktop" ? "Desktop" : "iPhone & iPad"}
                      </button>
                    ))}
                  </div>
                  <input
                    ref={otherBuildInputRef}
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadOtherBuild(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={Boolean(activeUploadKey) || connectingDrive}
                    onClick={() =>
                      openPickerWithDriveAuth(
                        otherBuildInputRef.current,
                        "Upload Installer to Drive"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
                  >
                    <CloudUpload className="h-3.5 w-3.5 text-sky-400" />
                    <span>
                      {driveReady
                        ? "Upload Installer to Drive"
                        : "Connect & Upload Installer"}
                    </span>
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={otherOsLabel}
                    onChange={(e) => setOtherOsLabel(e.target.value)}
                    placeholder="Device Label"
                    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={otherVersion}
                    onChange={(e) => setOtherVersion(e.target.value)}
                    placeholder="Version"
                    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={otherSize}
                    onChange={(e) => setOtherSize(e.target.value)}
                    placeholder="Size (e.g. 45 MB)"
                    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={otherUrl}
                    onChange={(e) => setOtherUrl(e.target.value)}
                    placeholder="Google Drive share link or download URL"
                    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={otherMinReq}
                    onChange={(e) => setOtherMinReq(e.target.value)}
                    placeholder="Minimum requirement"
                    className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOtherForm(false)}
                    className="rounded-xl px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveOtherBuild}
                    className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950"
                  >
                    Save Build
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* 7. Platforms & Visibility */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Supported Devices &amp; Visibility
            </h3>
            <div className="flex flex-wrap gap-2">
              {STORE_PLATFORMS.map((p) => {
                const active = platforms.includes(p);
                const Icon =
                  p === "android"
                    ? Smartphone
                    : p === "desktop"
                    ? Laptop
                    : TabletSmartphone;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() =>
                      setPlatforms((prev) => {
                        if (prev.includes(p)) {
                          return prev.length > 1
                            ? prev.filter((item) => item !== p)
                            : prev;
                        }
                        return [...prev, p];
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-white/10 bg-black/30 text-slate-400"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="capitalize">
                      {p === "ios" ? "iPhone & iPad" : p}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Store Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(
                      e.target.value as "published" | "beta" | "archived"
                    )
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B101B] px-3.5 py-2 text-sm text-white outline-none"
                >
                  <option value="published">
                    Published (Visible to Everyone)
                  </option>
                  <option value="beta">Beta Testing</option>
                  <option value="archived">Archived (Hidden from Store)</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-4">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Featured Spotlight
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trending}
                    onChange={(e) => setTrending(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Trending
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNew}
                    onChange={(e) => setIsNew(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  New
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-emerald-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isOfficialStoreApp}
                    onChange={(e) => setIsOfficialStoreApp(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Official Softmax Apps Mobile App
                </label>
              </div>
            </div>
          </section>

          {/* 8. What's New, Permissions, Safety, Tags */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              What&apos;s New, Permissions &amp; Tags
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  What&apos;s New (one point per line)
                </label>
                <textarea
                  rows={3}
                  value={whatsNewText}
                  onChange={(e) => setWhatsNewText(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  App Permissions (one per line)
                </label>
                <textarea
                  rows={3}
                  value={permissionsText}
                  onChange={(e) => setPermissionsText(e.target.value)}
                  placeholder="Camera & Storage&#10;Internet access"
                  className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Safety Highlights (one per line)
                </label>
                <textarea
                  rows={3}
                  value={privacyText}
                  onChange={(e) => setPrivacyText(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Search Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="CRM, Sales, Billing"
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs text-white outline-none"
                />
              </div>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
