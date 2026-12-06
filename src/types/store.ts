export type PublisherTier = "softmax" | "client";

export type PlatformType = "android" | "desktop" | "ios" | "web" | "other";

export type FileFormat =
  | "apk"
  | "aab"
  | "exe"
  | "msi"
  | "dmg"
  | "appimage"
  | "deb"
  | "ipa"
  | "web"
  | "zip";

export interface AppArtifact {
  id: string;
  platform: PlatformType;
  osLabel: string;
  fileType: FileFormat;
  version: string;
  versionCode: number;
  packageName?: string;
  sizeLabel: string;
  sizeBytes?: number;
  sha256: string;
  driveFileId?: string;
  downloadUrl: string;
  minRequirements: string;
  architecture?: string;
  abiLabel?: string;
  updatedAt: string;
}

export interface AppScreenshot {
  title: string;
  subtitle: string;
  gradient: string;
  imageUrl?: string;
  driveFileId?: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  notes: string[];
}

export interface AppListing {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  publisherTier: PublisherTier;
  publisherName: string;
  developerCredit: string;
  category: string;
  platforms: PlatformType[];
  iconGradient: string;
  iconText: string;
  iconUrl?: string;
  iconDriveFileId?: string;
  videoUrl?: string;
  videoDriveFileId?: string;
  accentColor: string;
  rating: number;
  reviewCount: number;
  downloadCount: number;
  featured?: boolean;
  trending?: boolean;
  isNew?: boolean;
  isOfficialStoreApp?: boolean;
  permissions: string[];
  privacyHighlights: string[];
  tags: string[];
  screenshots: AppScreenshot[];
  changelog: ChangelogEntry[];
  artifacts: AppArtifact[];
  status: "published" | "beta" | "archived";
  updatedAt: string;
  createdAt: string;
}

export interface AppReview {
  id: string;
  appId: string;
  userId: string;
  userName: string;
  userPhoto?: string | null;
  rating: number;
  comment: string;
  platformUsed: PlatformType;
  createdAt: string;
  updatedAt?: string;
}

export interface StoreUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  savedAppIds: string[];
  recentDownloads: {
    appId: string;
    appName: string;
    platform: PlatformType;
    version: string;
    downloadedAt: string;
    action?: string;
  }[];
  role: "user" | "admin";
  lastLoginAt: string;
  hasFcmToken?: boolean;
  fcmTokenCount?: number;
}
