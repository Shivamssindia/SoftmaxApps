"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Laptop,
  LayoutDashboard,
  Lock,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Star,
  TabletSmartphone,
  Trash2,
  Users,
} from "lucide-react";
import { formatCompactCount } from "@/components/AppCard";
import { AuthModal } from "@/components/AuthModal";
import { useStoreAuth } from "@/components/AuthProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import {
  AdminDashboardSkeleton,
  AppCardSkeleton,
  ShimmerBox,
  ShimmerImage,
  ShimmerTableSkeleton,
} from "@/components/ShimmerSkeletons";
import { VerificationBadge } from "@/components/VerificationBadge";
import { AdminAppEditorModal } from "@/components/admin/AdminAppEditorModal";
import { AdminFcmPanel } from "@/components/admin/AdminFcmPanel";
import {
  authorizeGoogleDriveAccess,
  deleteAdminApp,
  fetchAllAdminApps,
  fetchAllStoreUsers,
  fetchFcmLogs,
  fetchInstallLedger,
  hasCachedDriveToken,
  type FcmLogEntry,
  type InstallLedgerEntry,
  saveAdminApp,
  setOfficialStoreApp,
  updateStoreUserRole,
  verifyAdminRole,
} from "@/lib/admin-service";
import { resolveDriveImageSrc } from "@/lib/drive-media";
import type { AppListing, PlatformType, StoreUserProfile } from "@/types/store";

type AdminTab =
  | "overview"
  | "apps"
  | "builds"
  | "installs"
  | "users"
  | "notifications";

function friendlyDeviceTypeLabel(
  platform: string,
  architecture?: string,
  abiLabel?: string,
  fileType?: string
): string {
  if (platform === "android") {
    const a = (architecture || "").toLowerCase();
    const t = (abiLabel || "").toLowerCase();
    if (a === "arm64-v8a" || t === "64") return "Modern Phones";
    if (a === "armeabi-v7a" || t === "32") return "Older Phones";
    if (a === "x86_64" || t === "64x") return "Tablets & Chromebooks";
    return "Android";
  }
  if (platform === "ios") return "iPhone & iPad";
  if (platform === "desktop") return fileType ? fileType.toUpperCase() : "Desktop";
  return "All Devices";
}

function friendlyStatusLabel(status: "published" | "beta" | "archived"): string {
  if (status === "published") return "Live";
  if (status === "beta") return "Early Access";
  return "Hidden";
}

export function AdminDashboardClient() {
  const {
    user,
    profile,
    loading: authLoading,
    setAuthModalOpen,
    refreshProfile,
  } = useStoreAuth();

  const [adminCheck, setAdminCheck] = useState<{
    uid: string;
    ok: boolean;
  } | null>(null);
  const [recheckNonce, setRecheckNonce] = useState(0);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [apps, setApps] = useState<AppListing[]>([]);
  const [installs, setInstalls] = useState<InstallLedgerEntry[]>([]);
  const [usersList, setUsersList] = useState<StoreUserProfile[]>([]);
  const [fcmLogs, setFcmLogs] = useState<FcmLogEntry[]>([]);
  const [selectedFcmUserIds, setSelectedFcmUserIds] = useState<string[]>([]);
  const [fcmTargetMode, setFcmTargetMode] = useState<"selected" | "all">(
    "selected"
  );
  const [loadingData, setLoadingData] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [appQuery, setAppQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"all" | PlatformType>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "published" | "beta" | "archived"
  >("all");
  const [installQuery, setInstallQuery] = useState("");
  const [userQuery, setUserQuery] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<AppListing | null>(null);
  const [storageConnected, setStorageConnected] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [savingOfficialApp, setSavingOfficialApp] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    verifyAdminRole(user.uid)
      .then((ok) => {
        if (active) setAdminCheck({ uid: user.uid, ok });
      })
      .catch(() => {
        if (active) setAdminCheck({ uid: user.uid, ok: false });
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, recheckNonce]);

  const checkingRole =
    authLoading || (Boolean(user) && adminCheck?.uid !== user?.uid);
  const isAdmin = Boolean(
    user &&
      (profile?.role === "admin" ||
        (adminCheck?.uid === user.uid && adminCheck.ok))
  );

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [allApps, ledger, allUsers, logs] = await Promise.all([
        fetchAllAdminApps(),
        fetchInstallLedger(),
        fetchAllStoreUsers(),
        fetchFcmLogs(),
      ]);
      setApps(allApps);
      setInstalls(ledger);
      setUsersList(allUsers);
      setFcmLogs(logs);
      setStorageConnected(hasCachedDriveToken());
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load dashboard data."
      );
    } finally {
      setLoadingData(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!isAdmin || !user) return;
    let active = true;
    Promise.all([
      fetchAllAdminApps(),
      fetchInstallLedger(),
      fetchAllStoreUsers(),
      fetchFcmLogs(),
    ])
      .then(([allApps, ledger, allUsers, logs]) => {
        if (!active) return;
        setApps(allApps);
        setInstalls(ledger);
        setUsersList(allUsers);
        setFcmLogs(logs);
        setStorageConnected(hasCachedDriveToken());
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Could not load dashboard data."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isAdmin, user]);

  const filteredApps = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    return apps.filter((app) => {
      if (platformFilter !== "all" && !app.platforms.includes(platformFilter)) {
        return false;
      }
      if (statusFilter !== "all" && app.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${app.name} ${app.publisherName} ${app.category} ${app.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, appQuery, platformFilter, statusFilter]);

  const filteredInstalls = useMemo(() => {
    const q = installQuery.trim().toLowerCase();
    if (!q) return installs;
    return installs.filter((item) => {
      const hay =
        `${item.userName} ${item.userEmail || ""} ${item.appName} ${item.version} ${item.platform}`.toLowerCase();
      return hay.includes(q);
    });
  }, [installs, installQuery]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter((u) => {
      const hay = `${u.displayName || ""} ${u.email || ""} ${u.role}`.toLowerCase();
      return hay.includes(q);
    });
  }, [usersList, userQuery]);

  const metrics = useMemo(() => {
    const totalDownloads = apps.reduce((acc, a) => acc + a.downloadCount, 0);
    const softmaxCount = apps.filter((a) => a.publisherTier === "softmax").length;
    const clientCount = apps.filter((a) => a.publisherTier === "client").length;
    const androidCount = apps.filter((a) => a.platforms.includes("android")).length;
    const desktopCount = apps.filter((a) => a.platforms.includes("desktop")).length;
    const iosCount = apps.filter((a) => a.platforms.includes("ios")).length;
    const publishedCount = apps.filter((a) => a.status === "published").length;
    return {
      totalDownloads,
      softmaxCount,
      clientCount,
      androidCount,
      desktopCount,
      iosCount,
      publishedCount,
    };
  }, [apps]);

  const androidEligibleApps = useMemo(
    () =>
      apps.filter(
        (a) =>
          a.status !== "archived" &&
          (a.platforms.includes("android") ||
            a.artifacts.some((art) => art.platform === "android"))
      ),
    [apps]
  );

  const selectedOfficialApp = useMemo(
    () => apps.find((a) => a.isOfficialStoreApp) ?? null,
    [apps]
  );

  const handleSelectOfficialApp = async (targetAppId: string | null) => {
    setSavingOfficialApp(true);
    setErrorMsg(null);
    try {
      await setOfficialStoreApp(targetAppId, apps);
      setApps((prev) =>
        prev.map((a) => ({
          ...a,
          isOfficialStoreApp: Boolean(targetAppId && a.id === targetAppId),
        }))
      );
      const chosen = apps.find((a) => a.id === targetAppId);
      setBannerMsg(
        chosen
          ? `"${chosen.name}" is now set as the Store Mobile App.`
          : "Cleared Store Mobile App selection."
      );
      setTimeout(() => setBannerMsg(null), 4000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not update Store Mobile App."
      );
    } finally {
      setSavingOfficialApp(false);
    }
  };

  const handleSaveApp = async (model: AppListing) => {
    await saveAdminApp(model);
    let nextApps = apps.some((a) => a.id === model.id)
      ? apps.map((a) => (a.id === model.id ? model : a))
      : [model, ...apps];
    if (model.isOfficialStoreApp) {
      await setOfficialStoreApp(model.id, nextApps);
      nextApps = nextApps.map((a) => ({
        ...a,
        isOfficialStoreApp: a.id === model.id,
      }));
    }
    setApps(nextApps);
    setBannerMsg(`"${model.name}" saved to Store.`);
    setTimeout(() => setBannerMsg(null), 4000);
  };

  const handleDeleteApp = async (app: AppListing) => {
    if (
      !window.confirm(
        `Delete "${app.name}" permanently from the store? You can mark it as Hidden instead if you want to keep its history.`
      )
    ) {
      return;
    }
    try {
      await deleteAdminApp(app.id);
      setApps((prev) => prev.filter((a) => a.id !== app.id));
      setBannerMsg(`"${app.name}" removed from Store.`);
      setTimeout(() => setBannerMsg(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const handleQuickStatus = async (
    app: AppListing,
    nextStatus: "published" | "beta" | "archived"
  ) => {
    const nowIso = new Date().toISOString();
    await handleSaveApp({ ...app, status: nextStatus, updatedAt: nowIso });
  };

  const handleToggleFeatured = async (app: AppListing) => {
    const nowIso = new Date().toISOString();
    await handleSaveApp({ ...app, featured: !app.featured, updatedAt: nowIso });
  };

  const handleToggleUserRole = async (target: StoreUserProfile) => {
    if (target.uid === user?.uid) {
      setErrorMsg("You cannot remove your own admin access from here.");
      return;
    }
    const nextRole = target.role === "admin" ? "user" : "admin";
    try {
      await updateStoreUserRole(target.uid, nextRole);
      setUsersList((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u))
      );
      setBannerMsg(
        `Updated ${target.email || "user"} role to ${
          nextRole === "admin" ? "Admin" : "Member"
        }.`
      );
      setTimeout(() => setBannerMsg(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update user role."
      );
    }
  };

  const handleConnectStorage = async () => {
    setErrorMsg(null);
    try {
      await authorizeGoogleDriveAccess();
      setStorageConnected(true);
      setBannerMsg("Cloud Storage connected and ready for file uploads.");
      setTimeout(() => setBannerMsg(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not connect Cloud Storage."
      );
    }
  };

  if (authLoading || checkingRole) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
        <Navbar />
        <AdminDashboardSkeleton embedded />
        <Footer />
        <AuthModal />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
        <Navbar />
        <main className="mx-auto max-w-lg px-4 py-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#111827]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Lock className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
              Admin Sign-In
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Sign in with an authorized administrator account to manage apps
              and users.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
            >
              <span>Continue with Google</span>
            </button>
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Store</span>
            </Link>
          </div>
        </main>
        <Footer />
        <AuthModal />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
        <Navbar />
        <main className="mx-auto max-w-xl px-4 py-16">
          <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-rose-500/30 dark:bg-[#111827]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
              Admin Access Required
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Signed in as{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                {user.email}
              </span>
              , which does not have administrator permission yet.
            </p>
            <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs dark:border-white/10 dark:bg-black/30">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  Account Reference
                </p>
                <p className="truncate font-mono text-slate-800 dark:text-slate-200">
                  {user.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(user.uid);
                  setCopiedUid(true);
                  setTimeout(() => setCopiedUid(false), 1800);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedUid ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void refreshProfile().then(() =>
                    setRecheckNonce((n) => n + 1)
                  );
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Check Again</span>
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Store</span>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
        <AuthModal />
      </div>
    );
  }

  const allBuilds = apps.flatMap((app) =>
    app.artifacts.map((art) => ({ app, art }))
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* Top Admin Header */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6 dark:border-white/10 dark:bg-[#111827]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin Dashboard</span>
              </span>
              <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                {user.email}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Manage Softmax Apps
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Publish apps, release updates, send notifications, and view
              download activity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleConnectStorage()}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                storageConnected
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>
                {storageConnected ? "Storage Ready" : "Connect Storage"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingApp(null);
                setEditorOpen(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              <span>Add New App</span>
            </button>
          </div>
        </div>

        {/* Notices */}
        {bannerMsg ? (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{bannerMsg}</span>
          </div>
        ) : null}
        {errorMsg ? (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Tab Bar */}
        <div className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              {
                id: "apps",
                label: `Apps (${apps.length})`,
                icon: Smartphone,
              },
              {
                id: "builds",
                label: `App Files (${allBuilds.length})`,
                icon: Package,
              },
              {
                id: "installs",
                label: `Downloads (${installs.length})`,
                icon: Activity,
              },
              {
                id: "users",
                label: `Users (${usersList.length})`,
                icon: Users,
              },
              {
                id: "notifications",
                label: "Notifications",
                icon: Bell,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-950"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* Tab 1: Overview */}
        {/* ================================================================ */}
        {tab === "overview" ? (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Total Apps"
                value={String(apps.length)}
                subtitle={`${metrics.softmaxCount} Official • ${metrics.clientCount} Partner (${metrics.publishedCount} live)`}
                icon={Smartphone}
                accent="text-emerald-600 dark:text-emerald-400"
              />
              <MetricCard
                title="Total Downloads"
                value={formatCompactCount(metrics.totalDownloads)}
                subtitle="Across all devices"
                icon={Download}
                accent="text-sky-600 dark:text-sky-400"
              />
              <MetricCard
                title="Android / Desktop / iPhone"
                value={`${metrics.androidCount} / ${metrics.desktopCount} / ${metrics.iosCount}`}
                subtitle="Available on platforms"
                icon={Laptop}
                accent="text-indigo-600 dark:text-indigo-400"
              />
              <MetricCard
                title="User Downloads"
                value={String(installs.length)}
                subtitle="Recent user activity"
                icon={Activity}
                accent="text-amber-600 dark:text-amber-400"
              />
            </div>

            {/* Official Softmax Apps Android App Selector */}
            <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/60 p-5 shadow-xs sm:p-6 dark:border-emerald-500/25 dark:from-emerald-950/35 dark:via-[#111827] dark:to-sky-950/25">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/70 px-3 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Featured Mobile Store App</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Official Softmax Apps Mobile App
                  </h2>
                  <p className="max-w-2xl text-xs text-slate-600 dark:text-slate-300">
                    Choose which Android app appears in the mobile download bar
                    and website footer for Android visitors.
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <select
                    value={selectedOfficialApp?.id ?? ""}
                    disabled={savingOfficialApp}
                    onChange={(e) =>
                      void handleSelectOfficialApp(e.target.value || null)
                    }
                    aria-label="Select Official Softmax Apps Android App"
                    className="min-w-[220px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-[#0B0F17] dark:text-white"
                  >
                    <option value="">-- Select Android app --</option>
                    {androidEligibleApps.map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name} (
                        {app.artifacts.find((a) => a.platform === "android")
                          ?.version
                          ? `v${
                              app.artifacts.find(
                                (a) => a.platform === "android"
                              )?.version
                            }`
                          : "Android"}
                        )
                      </option>
                    ))}
                  </select>
                  {selectedOfficialApp ? (
                    <button
                      type="button"
                      disabled={savingOfficialApp}
                      onClick={() => void handleSelectOfficialApp(null)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              {selectedOfficialApp ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-black/30">
                  <div className="flex min-w-0 items-center gap-3">
                    {resolveDriveImageSrc(
                      selectedOfficialApp.iconUrl,
                      selectedOfficialApp.iconDriveFileId,
                      "w400"
                    ) ? (
                      <ShimmerImage
                        src={resolveDriveImageSrc(
                          selectedOfficialApp.iconUrl,
                          selectedOfficialApp.iconDriveFileId,
                          "w400"
                        )}
                        alt={selectedOfficialApp.name}
                        wrapperClassName="h-11 w-11 shrink-0 rounded-xl"
                        className="h-11 w-11 object-cover"
                        fallback={
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${selectedOfficialApp.iconGradient} text-xs font-bold text-white`}
                          >
                            {selectedOfficialApp.iconText}
                          </div>
                        }
                      />
                    ) : (
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${selectedOfficialApp.iconGradient} text-xs font-bold text-white`}
                      >
                        {selectedOfficialApp.iconText}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {selectedOfficialApp.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {selectedOfficialApp.tagline}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active on Store
                    </span>
                    <Link
                      href={`/apps/${selectedOfficialApp.slug}`}
                      target="_blank"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      View Page
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-white/10 dark:bg-[#111827]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Top Apps
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click Edit to update app details or upload a new version
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("apps")}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  View all →
                </button>
              </div>
              {loadingData && apps.length === 0 ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-white/[0.02]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <ShimmerBox className="h-11 w-11 shrink-0 rounded-xl" />
                        <div className="flex-1 space-y-2">
                          <ShimmerBox className="h-4 w-44 rounded-lg" />
                          <ShimmerBox className="h-3 w-56 rounded-lg" />
                        </div>
                      </div>
                      <ShimmerBox className="h-8 w-16 rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : apps.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-white/10 dark:bg-black/25">
                  <CloudUpload className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-500" />
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    No apps added yet
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingApp(null);
                      setEditorOpen(true);
                    }}
                    className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white dark:bg-emerald-500 dark:text-slate-950"
                  >
                    Add First App
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {apps.slice(0, 6).map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:bg-slate-100/70 dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {resolveDriveImageSrc(
                          app.iconUrl,
                          app.iconDriveFileId,
                          "w400"
                        ) ? (
                          <ShimmerImage
                            src={resolveDriveImageSrc(
                              app.iconUrl,
                              app.iconDriveFileId,
                              "w400"
                            )}
                            alt={app.name}
                            wrapperClassName="h-11 w-11 shrink-0 rounded-xl"
                            className="h-11 w-11 object-cover"
                            fallback={
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${app.iconGradient} text-xs font-bold text-white`}
                              >
                                {app.iconText}
                              </div>
                            }
                          />
                        ) : (
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${app.iconGradient} text-xs font-bold text-white`}
                          >
                            {app.iconText}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {app.name}
                            </span>
                            <VerificationBadge
                              tier={app.publisherTier}
                              publisherName={app.publisherName}
                            />
                            <StatusPill status={app.status} />
                          </div>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {app.publisherName} • {app.platforms.join(", ")} •{" "}
                            {app.artifacts.length} file
                            {app.artifacts.length === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="hidden text-right sm:block">
                          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            {formatCompactCount(app.downloadCount)} DLs
                          </p>
                          <p className="text-[11px] text-amber-600 dark:text-amber-300">
                            {app.rating.toFixed(1)} ★
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApp(app);
                            setEditorOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* Tab 2: Apps Catalog Manager */}
        {/* ================================================================ */}
        {tab === "apps" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={appQuery}
                  onChange={(e) => setAppQuery(e.target.value)}
                  placeholder="Search apps, publishers, categories..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#111827] dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["all", "android", "desktop", "ios"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatformFilter(p)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      platformFilter === p
                        ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-white/5"
                    }`}
                  >
                    {p === "all"
                      ? "All Devices"
                      : p === "ios"
                      ? "iPhone & iPad"
                      : p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "all" | "published" | "beta" | "archived"
                    )
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none dark:border-white/10 dark:bg-[#111827] dark:text-white"
                >
                  <option value="all">All Status</option>
                  <option value="published">Live</option>
                  <option value="beta">Early Access</option>
                  <option value="archived">Hidden</option>
                </select>
              </div>
            </div>

            {loadingData && apps.length === 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <AppCardSkeleton key={i} />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredApps.map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-[#111827]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {resolveDriveImageSrc(
                            app.iconUrl,
                            app.iconDriveFileId,
                            "w400"
                          ) ? (
                            <ShimmerImage
                              src={resolveDriveImageSrc(
                                app.iconUrl,
                                app.iconDriveFileId,
                                "w400"
                              )}
                              alt={app.name}
                              wrapperClassName="h-12 w-12 shrink-0 rounded-2xl"
                              className="h-12 w-12 object-cover"
                              fallback={
                                <div
                                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-sm font-bold text-white`}
                                >
                                  {app.iconText}
                                </div>
                              }
                            />
                          ) : (
                            <div
                              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${app.iconGradient} text-sm font-bold text-white`}
                            >
                              {app.iconText}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                                {app.name}
                              </h3>
                              <VerificationBadge
                                tier={app.publisherTier}
                                publisherName={app.publisherName}
                              />
                            </div>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {app.publisherName} • {app.category}
                            </p>
                          </div>
                        </div>
                        <StatusPill status={app.status} />
                      </div>

                      <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                        {app.tagline}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {app.platforms.map((p) => (
                          <span
                            key={p}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                          >
                            {p === "ios" ? "iPhone & iPad" : p}
                          </span>
                        ))}
                        {app.featured ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            <Star className="h-3 w-3 fill-amber-500 dark:fill-amber-300" />
                            Featured
                          </span>
                        ) : null}
                        {app.isOfficialStoreApp ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <Smartphone className="h-3 w-3" />
                            Store Mobile App
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatCompactCount(app.downloadCount)} downloads •{" "}
                        {app.artifacts.length} file
                        {app.artifacts.length === 1 ? "" : "s"}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {app.platforms.includes("android") &&
                        app.status !== "archived" ? (
                          <button
                            type="button"
                            disabled={savingOfficialApp}
                            onClick={() =>
                              void handleSelectOfficialApp(
                                app.isOfficialStoreApp ? null : app.id
                              )
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              app.isOfficialStoreApp
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 hover:text-emerald-700 dark:bg-white/5 dark:text-slate-400 dark:hover:text-emerald-300"
                            }`}
                          >
                            {app.isOfficialStoreApp
                              ? "Store App ✓"
                              : "Set Store App"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void handleToggleFeatured(app)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            app.featured
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                              : "bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-white/5 dark:text-slate-400 dark:hover:text-white"
                          }`}
                        >
                          {app.featured ? "Unfeature" : "Feature"}
                        </button>
                        <select
                          value={app.status}
                          onChange={(e) =>
                            void handleQuickStatus(
                              app,
                              e.target.value as "published" | "beta" | "archived"
                            )
                          }
                          aria-label={`Change status for ${app.name}`}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 outline-none dark:border-white/10 dark:bg-black/30 dark:text-slate-200"
                        >
                          <option value="published">Live</option>
                          <option value="beta">Early Access</option>
                          <option value="archived">Hidden</option>
                        </select>
                        <Link
                          href={`/apps/${app.slug}`}
                          target="_blank"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                          title="View store page"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApp(app);
                            setEditorOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteApp(app)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                          title="Delete app"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* Tab 3: App Files & Versions */}
        {/* ================================================================ */}
        {tab === "builds" ? (
          <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-white/10 dark:bg-[#111827]">
            {loadingData && allBuilds.length === 0 ? (
              <ShimmerTableSkeleton rows={5} />
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="divide-y divide-slate-100 md:hidden dark:divide-white/10">
                  {allBuilds.map(({ app, art }) => (
                    <div
                      key={`${app.id}-${art.id}`}
                      className="flex items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-bold text-slate-900 dark:text-white">
                          {app.name}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {friendlyDeviceTypeLabel(
                            art.platform,
                            art.architecture,
                            art.abiLabel,
                            art.fileType
                          )}{" "}
                          • v{art.version} • {art.sizeLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingApp(app);
                          setEditorOpen(true);
                        }}
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      >
                        Manage
                      </button>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">App</th>
                        <th className="px-4 py-3.5">Platform</th>
                        <th className="px-4 py-3.5">Device Type</th>
                        <th className="px-4 py-3.5">Version</th>
                        <th className="px-4 py-3.5">Size</th>
                        <th className="px-4 py-3.5">File Status</th>
                        <th className="px-4 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {allBuilds.map(({ app, art }) => (
                        <tr
                          key={`${app.id}-${art.id}`}
                          className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {app.name}
                          </td>
                          <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1.5">
                              {art.platform === "android" ? (
                                <Smartphone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : art.platform === "desktop" ? (
                                <Laptop className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                              ) : (
                                <TabletSmartphone className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                              )}
                              {art.platform === "ios"
                                ? "iPhone & iPad"
                                : art.platform}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-emerald-700 dark:text-emerald-300">
                            {friendlyDeviceTypeLabel(
                              art.platform,
                              art.architecture,
                              art.abiLabel,
                              art.fileType
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                            v{art.version}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {art.sizeLabel}
                          </td>
                          <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                            {art.driveFileId
                              ? "Stored Safely"
                              : "External Link"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingApp(app);
                                setEditorOpen(true);
                              }}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* Tab 4: User Downloads */}
        {/* ================================================================ */}
        {tab === "installs" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={installQuery}
                  onChange={(e) => setInstallQuery(e.target.value)}
                  placeholder="Search by user name, email, or app..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#111827] dark:text-white"
                />
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Showing {filteredInstalls.length} download record
                {filteredInstalls.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-white/10 dark:bg-[#111827]">
              {loadingData && installs.length === 0 ? (
                <ShimmerTableSkeleton rows={5} />
              ) : filteredInstalls.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No download records yet. When users sign in and download or
                  install apps, their activity appears here.
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="divide-y divide-slate-100 md:hidden dark:divide-white/10">
                    {filteredInstalls.map((row) => (
                      <div key={row.id} className="space-y-1.5 p-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900 dark:text-white">
                              {row.userName}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {row.userEmail || "Member"}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                              row.status === "installed"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : row.status === "uninstalled"
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                            }`}
                          >
                            {row.status} ({row.installCount}x)
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                          <span className="font-semibold">
                            {row.appName} • v{row.version}
                          </span>
                          <span className="text-slate-400">
                            {row.lastInstalledAt
                              ? row.lastInstalledAt.slice(0, 10)
                              : "—"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                        <tr>
                          <th className="px-4 py-3.5">User</th>
                          <th className="px-4 py-3.5">App</th>
                          <th className="px-4 py-3.5">Version</th>
                          <th className="px-4 py-3.5">Platform</th>
                          <th className="px-4 py-3.5">Status</th>
                          <th className="px-4 py-3.5">Last Activity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {filteredInstalls.map((row) => (
                          <tr
                            key={row.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                          >
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {row.userName}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {row.userEmail || "—"}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                              {row.appName}
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              v{row.version}
                            </td>
                            <td className="px-4 py-3">
                              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] capitalize text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                                {row.source === "android_store"
                                  ? "Mobile App"
                                  : "Website"}{" "}
                                • {row.platform}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                                  row.status === "installed"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    : row.status === "uninstalled"
                                    ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                                    : "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                                }`}
                              >
                                {row.status} ({row.installCount}x)
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                              {row.lastInstalledAt
                                ? row.lastInstalledAt
                                    .slice(0, 16)
                                    .replace("T", " ")
                                : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* Tab 5: Users & Roles */}
        {/* ================================================================ */}
        {tab === "users" ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search users by name or email..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-[#111827] dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedFcmUserIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFcmTargetMode("selected");
                      setTab("notifications");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      Notify Selected ({selectedFcmUserIds.length})
                    </span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setFcmTargetMode("all");
                    setTab("notifications");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Notify All Users</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-white/10 dark:bg-[#111827]">
              {loadingData && usersList.length === 0 ? (
                <ShimmerTableSkeleton rows={5} />
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="divide-y divide-slate-100 md:hidden dark:divide-white/10">
                    {filteredUsers.map((u) => {
                      const isChecked = selectedFcmUserIds.includes(u.uid);
                      return (
                        <div key={u.uid} className="space-y-2.5 p-4 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex min-w-0 items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  setSelectedFcmUserIds((prev) =>
                                    prev.includes(u.uid)
                                      ? prev.filter((id) => id !== u.uid)
                                      : [...prev, u.uid]
                                  );
                                }}
                                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-600"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-bold text-slate-900 dark:text-white">
                                  {u.displayName || "Store User"}
                                </p>
                                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  {u.email || "Member"}
                                </p>
                              </div>
                            </label>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                u.role === "admin"
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                              }`}
                            >
                              {u.role === "admin" ? "Admin" : "Member"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">
                              {u.savedAppIds.length} saved •{" "}
                              {u.recentDownloads.length} DLs •{" "}
                              {u.hasFcmToken ? "Alerts On" : "Alerts Off"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFcmUserIds([u.uid]);
                                  setFcmTargetMode("selected");
                                  setTab("notifications");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                              >
                                <Send className="h-3 w-3" />
                                <span>Notify</span>
                              </button>
                              {u.uid !== user.uid ? (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleUserRole(u)}
                                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                                >
                                  {u.role === "admin"
                                    ? "Remove Admin"
                                    : "Make Admin"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                        <tr>
                          <th className="w-10 px-4 py-3.5">
                            <input
                              type="checkbox"
                              aria-label="Select all users"
                              checked={
                                filteredUsers.length > 0 &&
                                filteredUsers.every((u) =>
                                  selectedFcmUserIds.includes(u.uid)
                                )
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  const next = new Set(selectedFcmUserIds);
                                  for (const u of filteredUsers) next.add(u.uid);
                                  setSelectedFcmUserIds(Array.from(next));
                                } else {
                                  const filteredSet = new Set(
                                    filteredUsers.map((u) => u.uid)
                                  );
                                  setSelectedFcmUserIds(
                                    selectedFcmUserIds.filter(
                                      (id) => !filteredSet.has(id)
                                    )
                                  );
                                }
                              }}
                              className="h-4 w-4 rounded border-slate-300 accent-emerald-600 dark:border-white/20"
                            />
                          </th>
                          <th className="px-4 py-3.5">User</th>
                          <th className="px-4 py-3.5">Activity</th>
                          <th className="px-4 py-3.5">Notifications</th>
                          <th className="px-4 py-3.5">Access</th>
                          <th className="px-4 py-3.5">Last Visit</th>
                          <th className="px-4 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {filteredUsers.map((u) => {
                          const isChecked = selectedFcmUserIds.includes(u.uid);
                          return (
                            <tr
                              key={u.uid}
                              className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                            >
                              <td className="px-4 py-3">
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${u.email || u.uid}`}
                                  checked={isChecked}
                                  onChange={() => {
                                    setSelectedFcmUserIds((prev) =>
                                      prev.includes(u.uid)
                                        ? prev.filter((id) => id !== u.uid)
                                        : [...prev, u.uid]
                                    );
                                  }}
                                  className="h-4 w-4 rounded border-slate-300 accent-emerald-600 dark:border-white/20"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {u.displayName || "Store User"}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {u.email || "—"}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                {u.savedAppIds.length} saved •{" "}
                                {u.recentDownloads.length} DLs
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    u.hasFcmToken
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-500"
                                  }`}
                                >
                                  {u.hasFcmToken ? "Enabled" : "Not Enabled"}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    u.role === "admin"
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                                  }`}
                                >
                                  {u.role === "admin" ? "Admin" : "Member"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                                {u.lastLoginAt
                                  ? u.lastLoginAt.slice(0, 16).replace("T", " ")
                                  : "—"}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedFcmUserIds([u.uid]);
                                      setFcmTargetMode("selected");
                                      setTab("notifications");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                                  >
                                    <Send className="h-3 w-3" />
                                    <span>Notify</span>
                                  </button>
                                  {u.uid === user.uid ? (
                                    <span className="px-1 text-[11px] text-slate-400 dark:text-slate-500">
                                      You
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleUserRole(u)}
                                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                    >
                                      {u.role === "admin"
                                        ? "Remove Admin"
                                        : "Make Admin"}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}

        {/* ================================================================ */}
        {/* Tab 6: Notifications */}
        {/* ================================================================ */}
        {tab === "notifications" ? (
          <AdminFcmPanel
            users={usersList}
            apps={apps}
            logs={fcmLogs}
            selectedUserIds={selectedFcmUserIds}
            onChangeSelectedUserIds={setSelectedFcmUserIds}
            targetMode={fcmTargetMode}
            onChangeTargetMode={setFcmTargetMode}
            getIdToken={() => user.getIdToken()}
            onSentSuccess={async () => {
              const latestLogs = await fetchFcmLogs();
              setFcmLogs(latestLogs);
            }}
          />
        ) : null}
      </main>

      {editorOpen ? (
        <AdminAppEditorModal
          initialApp={editingApp}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveApp}
          onDriveAuthorized={() => setStorageConnected(true)}
        />
      ) : null}

      <Footer />
      <AuthModal />
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-[#111827]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <Icon className={`h-4 w-4 ${accent}`} />
      </div>
      <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
        {value}
      </div>
      <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
        {subtitle}
      </p>
    </div>
  );
}

function StatusPill({ status }: { status: "published" | "beta" | "archived" }) {
  const cls =
    status === "published"
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
      : status === "beta"
      ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400";
  return (
    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${cls}`}>
      {friendlyStatusLabel(status)}
    </span>
  );
}
