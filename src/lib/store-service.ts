import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getStoreDb } from "@/lib/firebase";
import { normalizeAppDoc } from "@/lib/firestore-rest";
import type {
  AppListing,
  AppReview,
  PlatformType,
  StoreUserProfile,
} from "@/types/store";

const APPS_COLLECTION = "apps";
const USERS_COLLECTION = "users";

export async function fetchStoreApps(): Promise<AppListing[]> {
  const db = getStoreDb();
  if (!db) {
    return [];
  }

  try {
    const q = query(
      collection(db, APPS_COLLECTION),
      orderBy("downloadCount", "desc")
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return [];
    }

    const baseApps = snap.docs
      .map((d) => normalizeAppDoc(d.id, d.data() as Record<string, unknown>))
      .filter((app) => app.status !== "archived");

    return await Promise.all(
      baseApps.map(async (app) => {
        const reviews = await fetchAppReviews(app.id);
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
  } catch {
    return [];
  }
}

export async function fetchAppBySlug(slug: string): Promise<AppListing | null> {
  const apps = await fetchStoreApps();
  return (
    apps.find((item) => item.slug === slug || item.id === slug) ?? null
  );
}

export async function syncUserProfile(
  user: User
): Promise<StoreUserProfile> {
  const now = new Date().toISOString();
  const baseProfile: StoreUserProfile = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    savedAppIds: [],
    recentDownloads: [],
    role: "user",
    lastLoginAt: now,
  };

  const db = getStoreDb();
  if (!db) return baseProfile;

  try {
    const userRef = doc(db, USERS_COLLECTION, user.uid);
    const existing = await getDoc(userRef);

    if (existing.exists()) {
      const data = existing.data();
      await updateDoc(userRef, {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        lastLoginAt: now,
      });
      return {
        ...baseProfile,
        savedAppIds: Array.isArray(data.savedAppIds) ? data.savedAppIds : [],
        recentDownloads: Array.isArray(data.recentDownloads)
          ? data.recentDownloads
          : [],
        role: data.role === "admin" ? "admin" : "user",
      };
    }

    await setDoc(userRef, baseProfile);
    return baseProfile;
  } catch {
    return baseProfile;
  }
}

export async function toggleSavedApp(
  uid: string,
  appId: string,
  shouldSave: boolean
): Promise<void> {
  const db = getStoreDb();
  if (!db) return;

  try {
    const userRef = doc(db, USERS_COLLECTION, uid);
    await updateDoc(userRef, {
      savedAppIds: shouldSave ? arrayUnion(appId) : arrayRemove(appId),
    });
  } catch {
    // Graceful no-op when offline or restricted
  }
}

export async function recordAppDownload(
  app: AppListing,
  platform: PlatformType,
  version: string,
  user?: Pick<User, "uid" | "email" | "displayName" | "photoURL"> | null
): Promise<void> {
  const db = getStoreDb();
  if (!db) return;

  const now = new Date().toISOString();

  try {
    const appRef = doc(db, APPS_COLLECTION, app.id);
    const appSnap = await getDoc(appRef);
    if (appSnap.exists()) {
      await updateDoc(appRef, {
        downloadCount: increment(1),
      });
    }

    if (user?.uid) {
      const uid = user.uid;
      const userRef = doc(db, USERS_COLLECTION, uid);
      const userSnap = await getDoc(userRef);
      const entry = {
        appId: app.id,
        appName: app.name,
        platform,
        version,
        downloadedAt: now,
        action: "downloaded",
      };

      if (userSnap.exists()) {
        const rawPrev = Array.isArray(userSnap.data().recentDownloads)
          ? userSnap.data().recentDownloads
          : [];
        const dedupedPrev = rawPrev.filter(
          (item: { appId?: string }) => item?.appId !== app.id
        );
        await updateDoc(userRef, {
          recentDownloads: [entry, ...dedupedPrev].slice(0, 15),
          installedAppIds: arrayUnion(app.id),
        });
      }

      const installPayload = {
        userId: uid,
        userEmail: user.email ?? null,
        userName: user.displayName ?? user.email ?? "Store User",
        userPhoto: user.photoURL ?? null,
        appId: app.id,
        appName: app.name,
        appSlug: app.slug,
        version,
        platform,
        source: "web",
        status: "downloaded",
        lastInstalledAt: now,
        installCount: increment(1),
      };

      // Per-app install record (apps/{appId}/installs/{uid})
      await setDoc(
        doc(db, APPS_COLLECTION, app.id, "installs", uid),
        installPayload,
        { merge: true }
      );

      // Top-level installs ledger (installs/{uid}_{appId}) for admin queries
      await setDoc(
        doc(db, "installs", `${uid}_${app.id}`),
        installPayload,
        { merge: true }
      );
    }
  } catch {
    // Graceful no-op
  }
}

export async function fetchAppReviews(appId: string): Promise<AppReview[]> {
  const db = getStoreDb();
  if (!db) return [];

  try {
    const reviewsRef = collection(db, APPS_COLLECTION, appId, "reviews");
    const q = query(reviewsRef, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        appId,
        userId: String(data.userId || ""),
        userName: String(data.userName || "Softmax User"),
        userPhoto: data.userPhoto ? String(data.userPhoto) : null,
        rating: Number(data.rating || 5),
        comment: String(data.comment || ""),
        platformUsed: (data.platformUsed as PlatformType) || "android",
        createdAt: String(
          data.createdAt || new Date().toISOString().slice(0, 10)
        ),
        updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
      };
    });
  } catch {
    return [];
  }
}

async function syncAppRatingSummary(appId: string): Promise<void> {
  const db = getStoreDb();
  if (!db) return;
  try {
    const reviews = await fetchAppReviews(appId);
    const reviewCount = reviews.length;
    const rating =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
            ).toFixed(1)
          )
        : 0;
    await updateDoc(doc(db, APPS_COLLECTION, appId), {
      rating,
      reviewCount,
    });
  } catch {
    // Non-admin users may not have write access to apps/{appId}; UI computes live
  }
}

export async function submitAppReview(
  review: Omit<AppReview, "id" | "createdAt" | "updatedAt">
): Promise<AppReview> {
  const createdAt = new Date().toISOString().slice(0, 10);
  const newReview: AppReview = {
    ...review,
    id: review.userId,
    createdAt,
  };

  const db = getStoreDb();
  if (!db) return newReview;

  try {
    const reviewsRef = collection(db, APPS_COLLECTION, review.appId, "reviews");
    const existingSnap = await getDocs(
      query(reviewsRef, where("userId", "==", review.userId))
    );

    if (!existingSnap.empty) {
      const existingDoc = existingSnap.docs[0];
      const existingData = existingDoc.data();
      const updatedAt = createdAt;
      await updateDoc(existingDoc.ref, {
        rating: review.rating,
        comment: review.comment,
        userName: review.userName,
        userPhoto: review.userPhoto ?? null,
        platformUsed: review.platformUsed,
        updatedAt,
      });
      void syncAppRatingSummary(review.appId);
      return {
        ...review,
        id: existingDoc.id,
        createdAt: String(existingData.createdAt || createdAt),
        updatedAt,
      };
    }

    const deterministicRef = doc(reviewsRef, review.userId);
    await setDoc(deterministicRef, {
      ...review,
      createdAt,
    });
    void syncAppRatingSummary(review.appId);
    return { ...newReview, id: deterministicRef.id };
  } catch {
    return newReview;
  }
}

export async function updateAppReview(
  appId: string,
  reviewId: string,
  updates: { rating: number; comment: string; userName?: string; userPhoto?: string | null }
): Promise<string> {
  const updatedAt = new Date().toISOString().slice(0, 10);
  const db = getStoreDb();
  if (!db) return updatedAt;

  await updateDoc(doc(db, APPS_COLLECTION, appId, "reviews", reviewId), {
    rating: updates.rating,
    comment: updates.comment,
    ...(updates.userName ? { userName: updates.userName } : {}),
    ...(updates.userPhoto !== undefined ? { userPhoto: updates.userPhoto } : {}),
    updatedAt,
  });
  void syncAppRatingSummary(appId);
  return updatedAt;
}

export async function deleteAppReview(
  appId: string,
  reviewId: string,
  userId?: string
): Promise<void> {
  const db = getStoreDb();
  if (!db) return;

  const reviewsRef = collection(db, APPS_COLLECTION, appId, "reviews");
  await deleteDoc(doc(reviewsRef, reviewId));

  if (userId) {
    const legacy = await getDocs(query(reviewsRef, where("userId", "==", userId)));
    await Promise.all(legacy.docs.map((d) => deleteDoc(d.ref)));
  }
  void syncAppRatingSummary(appId);
}
