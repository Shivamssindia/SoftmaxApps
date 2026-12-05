"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Loader2,
  Search,
  Send,
  Users,
  XCircle,
} from "lucide-react";
import {
  checkFcmServerStatus,
  sendAdminFcmNotification,
  type FcmLogEntry,
  type SendFcmResponse,
} from "@/lib/admin-service";
import type { AppListing, StoreUserProfile } from "@/types/store";

interface AdminFcmPanelProps {
  users: StoreUserProfile[];
  apps: AppListing[];
  logs: FcmLogEntry[];
  selectedUserIds: string[];
  onChangeSelectedUserIds: (ids: string[]) => void;
  targetMode: "selected" | "all";
  onChangeTargetMode: (mode: "selected" | "all") => void;
  getIdToken: () => Promise<string>;
  onSentSuccess: () => Promise<void> | void;
}

export function AdminFcmPanel({
  users,
  apps,
  logs,
  selectedUserIds,
  onChangeSelectedUserIds,
  targetMode,
  onChangeTargetMode,
  getIdToken,
  onSentSuccess,
}: AdminFcmPanelProps) {
  const [serverStatus, setServerStatus] = useState<{
    checked: boolean;
    configured: boolean;
    reason?: string;
  }>({ checked: false, configured: true });

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedAppSlug, setSelectedAppSlug] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [link, setLink] = useState("");
  const [pickerQuery, setPickerQuery] = useState("");
  const [onlyFcmReady, setOnlyFcmReady] = useState(false);

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SendFcmResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getIdToken()
      .then((token) => checkFcmServerStatus(token))
      .then((status) => {
        if (!active) return;
        setServerStatus({
          checked: true,
          configured: status.configured,
          reason: status.reason,
        });
      })
      .catch(() => {
        if (active) {
          setServerStatus({ checked: true, configured: true });
        }
      });
    return () => {
      active = false;
    };
  }, [getIdToken]);

  const fcmReadyUsers = useMemo(
    () => users.filter((u) => u.hasFcmToken),
    [users]
  );

  const filteredPickerUsers = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (onlyFcmReady && !u.hasFcmToken) return false;
      if (!q) return true;
      const hay = `${u.displayName || ""} ${u.email || ""} ${u.uid}`.toLowerCase();
      return hay.includes(q);
    });
  }, [users, pickerQuery, onlyFcmReady]);

  const selectedSet = useMemo(
    () => new Set(selectedUserIds),
    [selectedUserIds]
  );

  const toggleUser = (uid: string) => {
    if (selectedSet.has(uid)) {
      onChangeSelectedUserIds(selectedUserIds.filter((id) => id !== uid));
    } else {
      onChangeSelectedUserIds([...selectedUserIds, uid]);
    }
  };

  const handleSelectAllReady = () => {
    onChangeSelectedUserIds(fcmReadyUsers.map((u) => u.uid));
  };

  const handleSelectFiltered = () => {
    const next = new Set(selectedUserIds);
    for (const u of filteredPickerUsers) {
      next.add(u.uid);
    }
    onChangeSelectedUserIds(Array.from(next));
  };

  const handleClearSelection = () => {
    onChangeSelectedUserIds([]);
  };

  const handleAppChange = (slug: string) => {
    setSelectedAppSlug(slug);
    if (slug && !link.trim() && typeof window !== "undefined") {
      setLink(`${window.location.origin}/apps/${slug}`);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setResult(null);

    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) {
      setFormError("Notification title aur message body dono zaroori hain.");
      return;
    }

    if (targetMode === "selected" && selectedUserIds.length === 0) {
      setFormError("Kam se kam 1 user select karein ya 'All Users' mode chunein.");
      return;
    }

    setSending(true);
    try {
      const idToken = await getIdToken();
      const response = await sendAdminFcmNotification(idToken, {
        mode: targetMode,
        userIds: targetMode === "selected" ? selectedUserIds : undefined,
        title: cleanTitle,
        body: cleanBody,
        imageUrl: imageUrl.trim() || undefined,
        link: link.trim() || undefined,
        appSlug: selectedAppSlug || undefined,
      });
      setResult(response);
      if (response.error && !response.ok) {
        setFormError(response.error);
      } else {
        setTitle("");
        setBody("");
        await onSentSuccess();
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to send FCM notification."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Server Configuration Alert */}
      {serverStatus.checked && !serverStatus.configured ? (
        <div className="rounded-3xl border border-amber-500/35 bg-amber-500/10 p-5 text-xs text-amber-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-amber-200">
                Server FCM Credentials Not Configured Yet
              </p>
              <p className="leading-relaxed text-amber-100/90">
                Push notifications bhejne ke liye Vercel /{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5">.env.local</code>{" "}
                me Firebase Service Account credentials add karein:{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5">
                  FIREBASE_SERVICE_ACCOUNT_JSON
                </code>{" "}
                (ya{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5">
                  FIREBASE_CLIENT_EMAIL
                </code>{" "}
                +{" "}
                <code className="rounded bg-black/40 px-1.5 py-0.5">
                  FIREBASE_PRIVATE_KEY
                </code>
                ).
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Target Audience Picker */}
        <div className="lg:col-span-5 space-y-4 rounded-3xl border border-white/10 bg-[#0D131F] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Target Audience</h2>
              <p className="text-xs text-slate-400">
                {fcmReadyUsers.length} / {users.length} users have FCM tokens
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <Users className="h-3.5 w-3.5" />
              <span>
                {targetMode === "all"
                  ? `All (${users.length})`
                  : `${selectedUserIds.length} Selected`}
              </span>
            </span>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/30 p-1">
            <button
              type="button"
              onClick={() => onChangeTargetMode("selected")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                targetMode === "selected"
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Selected Users
            </button>
            <button
              type="button"
              onClick={() => onChangeTargetMode("all")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                targetMode === "all"
                  ? "bg-emerald-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              All Users
            </button>
          </div>

          {targetMode === "all" ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-xs text-slate-200 space-y-2">
              <p className="font-semibold text-emerald-300">
                Broadcast to All Registered Users
              </p>
              <p className="leading-relaxed text-slate-300">
                Server Firestore ki{" "}
                <code className="rounded bg-black/40 px-1">users</code>{" "}
                collection me jitne bhi users ke paas valid{" "}
                <code className="rounded bg-black/40 px-1">fcmToken</code> /{" "}
                <code className="rounded bg-black/40 px-1">fcmTokens</code>{" "}
                hai, sabhi ko ek saath notification bhejega.
              </p>
              <p className="text-[11px] text-slate-400">
                Currently loaded users with FCM token:{" "}
                <strong className="text-white">{fcmReadyUsers.length}</strong>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Search user name, email, or UID..."
                  className="w-full rounded-xl border border-white/10 bg-black/30 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={onlyFcmReady}
                    onChange={(e) => setOnlyFcmReady(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-white/20 accent-emerald-500"
                  />
                  <span>FCM Ready only</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAllReady}
                    className="rounded-lg bg-emerald-500/15 px-2 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    All FCM Ready
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectFiltered}
                    className="rounded-lg bg-white/5 px-2 py-1 font-semibold text-slate-300 hover:bg-white/10"
                  >
                    Select Filtered
                  </button>
                  {selectedUserIds.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="rounded-lg bg-rose-500/15 px-2 py-1 font-semibold text-rose-300 hover:bg-rose-500/25"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {filteredPickerUsers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No matching users found.
                  </p>
                ) : (
                  filteredPickerUsers.map((u) => {
                    const checked = selectedSet.has(u.uid);
                    return (
                      <label
                        key={u.uid}
                        className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                          checked
                            ? "border-emerald-500/45 bg-emerald-500/10"
                            : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUser(u.uid)}
                            className="h-4 w-4 shrink-0 rounded border-white/20 accent-emerald-500"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-white">
                              {u.displayName || "Store User"}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {u.email || u.uid}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            u.hasFcmToken
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-white/5 text-slate-500"
                          }`}
                        >
                          {u.hasFcmToken
                            ? `FCM (${u.fcmTokenCount})`
                            : "No Token"}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Notification Composer */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-7 space-y-4 rounded-3xl border border-white/10 bg-[#0D131F] p-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">
                Compose Push Notification (FCM)
              </h2>
              <p className="text-xs text-slate-400">
                Send instant push alerts to{" "}
                {targetMode === "all"
                  ? "all store users"
                  : `${selectedUserIds.length} selected user(s)`}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Notification Title *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. New Update Available: Softmax CRM v2.4"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Message Body *
              </label>
              <textarea
                rows={4}
                required
                maxLength={500}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the push notification message..."
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/60"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Promote / Link App (Optional)
                </label>
                <select
                  value={selectedAppSlug}
                  onChange={(e) => handleAppChange(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-400/60"
                >
                  <option value="">-- General Store Announcement --</option>
                  {apps
                    .filter((a) => a.status !== "archived")
                    .map((app) => (
                      <option key={app.id} value={app.slug}>
                        {app.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Deep Link / Click URL (Optional)
                </label>
                <input
                  type="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://apps.softmax.in/apps/..."
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400/60"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Notification Image URL (Optional)
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (banner image shown inside notification)"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400/60"
              />
            </div>
          </div>

          {formError ? (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          ) : null}

          {result?.stats ? (
            <div
              className={`rounded-2xl border p-4 text-xs space-y-2 ${
                result.ok
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-100"
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>
                  FCM Dispatch Summary: {result.stats.sentCount} Sent,{" "}
                  {result.stats.failedCount} Failed
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div className="rounded-lg bg-black/30 px-2.5 py-1.5">
                  <span className="text-slate-400">Target Users: </span>
                  <strong className="text-white">
                    {result.stats.totalTargetUsers}
                  </strong>
                </div>
                <div className="rounded-lg bg-black/30 px-2.5 py-1.5">
                  <span className="text-slate-400">With Token: </span>
                  <strong className="text-emerald-300">
                    {result.stats.usersWithTokens}
                  </strong>
                </div>
                <div className="rounded-lg bg-black/30 px-2.5 py-1.5">
                  <span className="text-slate-400">Total Tokens: </span>
                  <strong className="text-white">
                    {result.stats.totalTokens}
                  </strong>
                </div>
                <div className="rounded-lg bg-black/30 px-2.5 py-1.5">
                  <span className="text-slate-400">No Token: </span>
                  <strong className="text-slate-300">
                    {result.stats.usersWithoutTokens}
                  </strong>
                </div>
              </div>
              {result.sampleErrors && result.sampleErrors.length > 0 ? (
                <p className="text-[11px] text-rose-200">
                  Sample error: {result.sampleErrors[0]}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-400">
              {targetMode === "all"
                ? "Mode: Broadcast to All Users"
                : `Mode: Selected (${selectedUserIds.length} user${
                    selectedUserIds.length === 1 ? "" : "s"
                  })`}
            </span>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>
                {sending
                  ? "Sending FCM..."
                  : targetMode === "all"
                  ? "Send FCM to All Users"
                  : `Send FCM to Selected (${selectedUserIds.length})`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Sent History */}
      <div className="rounded-3xl border border-white/10 bg-[#0D131F] p-5">
        <h3 className="text-sm font-bold text-white">
          Recent FCM Broadcast History
        </h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Logged in Firestore <code className="text-slate-300">fcm_logs</code>
        </p>

        {logs.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-6 text-center text-xs text-slate-500">
            No push notifications sent yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Title &amp; Message</th>
                  <th className="px-3 py-2.5">Audience</th>
                  <th className="px-3 py-2.5">Delivered / Failed</th>
                  <th className="px-3 py-2.5">Sent By</th>
                  <th className="px-3 py-2.5">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2.5 max-w-xs">
                      <p className="truncate font-semibold text-white">
                        {log.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {log.body}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          log.mode === "all"
                            ? "bg-sky-500/15 text-sky-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {log.mode === "all"
                          ? `All (${log.targetUserCount})`
                          : `Selected (${log.targetUserCount})`}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-emerald-300">
                        {log.sentCount} sent
                      </span>
                      {log.failedCount > 0 ? (
                        <span className="ml-2 text-rose-300">
                          • {log.failedCount} failed
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-400">
                      {log.adminEmail || log.adminUid}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-400">
                      {log.createdAt
                        ? log.createdAt.slice(0, 16).replace("T", " ")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
