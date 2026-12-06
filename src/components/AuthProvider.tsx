"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Script from "next/script";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import {
  createGoogleProvider,
  formatAuthError,
  getStoreAuth,
  googleOneTapClientId,
  isCloudConfigured,
} from "@/lib/firebase";
import {
  recordAppDownload,
  syncUserProfile,
  toggleSavedApp,
} from "@/lib/store-service";
import type { AppListing, PlatformType, StoreUserProfile } from "@/types/store";

export interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export interface GisTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: string;
    hint?: string;
  }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: "signin" | "signup" | "use";
            itp_support?: boolean;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: (
            momentListener?: (notification: {
              isNotDisplayed: () => boolean;
              isSkippedMoment: () => boolean;
              isDismissedMoment?: () => boolean;
            }) => void
          ) => void;
          disableAutoSelect: () => void;
          cancel: () => void;
        };
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            prompt?: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

interface AuthContextValue {
  user: User | null;
  profile: StoreUserProfile | null;
  loading: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (forceAccountSelect?: boolean) => Promise<void>;
  triggerOneTap: () => void;
  signOut: () => Promise<void>;
  savedAppIds: string[];
  toggleSave: (appId: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  trackDownload: (
    app: AppListing,
    platform: PlatformType,
    version: string
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_SAVED_KEY = "softmax_store_saved_apps";
const ONETAP_COOLDOWN_KEY = "softmax_onetap_dismissed_at";
const ONETAP_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const EMPTY_SAVED_IDS: string[] = [];
const savedListeners = new Set<() => void>();
let cachedSavedRaw: string | null = null;
let cachedSavedParsed: string[] = EMPTY_SAVED_IDS;

function subscribeSavedApps(listener: () => void) {
  savedListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_SAVED_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    savedListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSavedAppsSnapshot(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SAVED_KEY);
    if (raw === cachedSavedRaw) return cachedSavedParsed;
    cachedSavedRaw = raw;
    if (!raw) {
      cachedSavedParsed = EMPTY_SAVED_IDS;
      return cachedSavedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedSavedParsed = Array.isArray(parsed)
      ? parsed.map(String)
      : EMPTY_SAVED_IDS;
    return cachedSavedParsed;
  } catch {
    return EMPTY_SAVED_IDS;
  }
}

function getSavedAppsServerSnapshot(): string[] {
  return EMPTY_SAVED_IDS;
}

function isOneTapOnCooldown(): boolean {
  try {
    const raw = window.localStorage.getItem(ONETAP_COOLDOWN_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < ONETAP_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function recordOneTapCooldown() {
  try {
    window.localStorage.setItem(ONETAP_COOLDOWN_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StoreUserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => isCloudConfigured());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gsiReady, setGsiReady] = useState(false);
  const oneTapPromptedRef = useRef(false);

  const localSavedIds = useSyncExternalStore(
    subscribeSavedApps,
    getSavedAppsSnapshot,
    getSavedAppsServerSnapshot
  );

  useEffect(() => {
    const auth = getStoreAuth();
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const synced = await syncUserProfile(nextUser);
        setProfile(synced);
        setAuthModalOpen(false);
        setAuthError(null);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleOneTapCredential = useCallback(
    async (response: { credential?: string }) => {
      if (!response.credential) return;
      const auth = getStoreAuth();
      if (!auth) return;

      try {
        setAuthError(null);
        const credential = GoogleAuthProvider.credential(response.credential);
        const result = await signInWithCredential(auth, credential);
        const synced = await syncUserProfile(result.user);
        setProfile(synced);
        setAuthModalOpen(false);
      } catch (err) {
        setAuthError(formatAuthError(err));
      }
    },
    []
  );

  const initializeAndPromptOneTap = useCallback(
    (forcePrompt = false) => {
      if (typeof window === "undefined") return;
      if (!window.google?.accounts?.id) return;
      if (!googleOneTapClientId || !isCloudConfigured()) return;
      if (user) return;
      if (!forcePrompt && (oneTapPromptedRef.current || isOneTapOnCooldown())) {
        return;
      }

      oneTapPromptedRef.current = true;
      try {
        window.google.accounts.id.initialize({
          client_id: googleOneTapClientId,
          callback: handleOneTapCredential,
          auto_select: true,
          cancel_on_tap_outside: true,
          context: "signin",
          itp_support: true,
          use_fedcm_for_prompt: true,
        });
        window.google.accounts.id.prompt((notification) => {
          if (
            notification.isSkippedMoment() ||
            notification.isDismissedMoment?.()
          ) {
            recordOneTapCooldown();
          }
        });
      } catch {
        // Silent fallback if browser suppresses One Tap
      }
    },
    [handleOneTapCredential, user]
  );

  useEffect(() => {
    if (gsiReady && !loading && !user) {
      initializeAndPromptOneTap(false);
    }
  }, [gsiReady, loading, user, initializeAndPromptOneTap]);

  const signInWithGoogle = useCallback(
    async (forceAccountSelect = false) => {
      setAuthError(null);
      const auth = getStoreAuth();
      if (!auth) {
        setAuthError(
          "Sign-in is not configured on this instance yet. Please contact support."
        );
        return;
      }

      try {
        const provider = createGoogleProvider({
          forceAccountSelect,
          loginHint: !forceAccountSelect ? auth.currentUser?.email : null,
        });
        const result = await signInWithPopup(auth, provider);
        const synced = await syncUserProfile(result.user);
        setProfile(synced);
        setAuthModalOpen(false);
      } catch (err) {
        setAuthError(formatAuthError(err));
      }
    },
    []
  );

  const triggerOneTap = useCallback(() => {
    setAuthError(null);
    if (!googleOneTapClientId || !isCloudConfigured()) {
      void signInWithGoogle(false);
      return;
    }
    initializeAndPromptOneTap(true);
  }, [initializeAndPromptOneTap, signInWithGoogle]);

  const signOut = useCallback(async () => {
    const auth = getStoreAuth();
    if (auth) {
      await firebaseSignOut(auth);
    }
    try {
      window.google?.accounts?.id?.disableAutoSelect();
      window.localStorage.removeItem("softmax_storage_oauth_token");
      window.localStorage.removeItem("softmax_storage_oauth_token_exp");
      window.localStorage.removeItem("softmax_storage_oauth_uid");
    } catch {
      // Ignore
    }
    setUser(null);
    setProfile(null);
    oneTapPromptedRef.current = false;
  }, []);

  const savedAppIds = user
    ? profile?.savedAppIds ?? localSavedIds
    : localSavedIds;

  const toggleSave = useCallback(
    async (appId: string) => {
      const currentlySaved = savedAppIds.includes(appId);
      const nextIds = currentlySaved
        ? savedAppIds.filter((id) => id !== appId)
        : [...savedAppIds, appId];

      try {
        window.localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(nextIds));
        savedListeners.forEach((listener) => listener());
      } catch {
        // Ignore
      }

      if (user) {
        setProfile((prev) =>
          prev ? { ...prev, savedAppIds: nextIds } : prev
        );
        await toggleSavedApp(user.uid, appId, !currentlySaved);
      }
    },
    [savedAppIds, user]
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const synced = await syncUserProfile(user);
    setProfile(synced);
  }, [user]);

  const trackDownload = useCallback(
    async (app: AppListing, platform: PlatformType, version: string) => {
      await recordAppDownload(app, platform, version, user);
      if (user) {
        setProfile((prev) => {
          if (!prev) return prev;
          const nextEntry = {
            appId: app.id,
            appName: app.name,
            platform,
            version,
            downloadedAt: new Date().toISOString(),
            action: "downloaded",
          };
          const dedupedPrev = prev.recentDownloads.filter(
            (item) => item.appId !== app.id
          );
          return {
            ...prev,
            recentDownloads: [nextEntry, ...dedupedPrev].slice(0, 15),
          };
        });
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authModalOpen,
        setAuthModalOpen,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        triggerOneTap,
        signOut,
        savedAppIds,
        toggleSave,
        refreshProfile,
        trackDownload,
      }}
    >
      {googleOneTapClientId ? (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={() => setGsiReady(true)}
        />
      ) : null}
      {children}
    </AuthContext.Provider>
  );
}

export function useStoreAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useStoreAuth must be used inside AuthProvider");
  }
  return ctx;
}
