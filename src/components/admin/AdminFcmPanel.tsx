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
  const [onlyNotificationsEnabled, setOnlyNotificationsEnabled] = useState(false);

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

  const readyUsers = useMemo(
    () => users.filter((u) => u.hasFcmToken),
    [users]
  );

  const filteredPickerUsers = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (onlyNotificationsEnabled && !u.hasFcmToken) return false;
      if (!q) return true;
      const hay = `${u.displayName || ""} ${u.email || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [users, pickerQuery, onlyNotificationsEnabled]);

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
    onChangeSelectedUserIds(readyUsers.map((u) => u.uid));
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
      setFormError("Please enter both a notification title and message.");
      return;
    }

    if (targetMode === "selected" && selectedUserIds.length === 0) {
      setFormError(
        "Please select at least 1 user or choose the 'All Users' option."
      );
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
        err instanceof Error
          ? err.message
          : "Could not send notification right now."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {serverStatus.checked && !serverStatus.configured ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="text-sm font-bold">
                Notifications are not set up yet
              </p>
              <p className="leading-relaxed opacity-90">
                Please ask your technical administrator to finish notification
                setup before sending alerts.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Choose Recipients */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-white/10 dark:bg-[#111827]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Choose Recipients
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {readyUsers.length} of {users.length} users have alerts enabled
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Users className="h-3.5 w-3.5" />
              <span>
                {targetMode === "all"
                  ? `All (${users.length})`
                  : `${selectedUserIds.length} Selected`}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-black/30">
            <button
              type="button"
              onClick={() => onChangeTargetMode("selected")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                targetMode === "selected"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-emerald-500 dark:text-slate-950"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Selected Users
            </button>
            <button
              type="button"
              onClick={() => onChangeTargetMode("all")}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                targetMode === "all"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-emerald-500 dark:text-slate-950"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              All Users
            </button>
          </div>

          {targetMode === "all" ? (
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-slate-700 dark:border-emerald-500/25 dark:bg-emerald-500/[0.06] dark:text-slate-200">
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                Send to All Users
              </p>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                Every user who has installed the mobile app and enabled
                notifications will receive this alert.
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Users ready to receive alerts:{" "}
                <strong className="text-slate-900 dark:text-white">
                  {readyUsers.length}
                </strong>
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
                  placeholder="Search user name or email..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white dark:placeholder-slate-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={onlyNotificationsEnabled}
                    onChange={(e) =>
                      setOnlyNotificationsEnabled(e.target.checked)
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600 dark:border-white/20"
                  />
                  <span>Alerts enabled only</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAllReady}
                    className="rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                  >
                    Select Ready
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectFiltered}
                    className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    Select Shown
                  </button>
                  {selectedUserIds.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="rounded-lg bg-rose-50 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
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
                            ? "border-emerald-500/60 bg-emerald-50/70 dark:border-emerald-500/45 dark:bg-emerald-500/10"
                            : "border-slate-200 bg-slate-50/60 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUser(u.uid)}
                            className="h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-600 dark:border-white/20"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                              {u.displayName || "Store User"}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {u.email || "Member"}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            u.hasFcmToken
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-500"
                          }`}
                        >
                          {u.hasFcmToken ? "Ready" : "Off"}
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
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-white/10 dark:bg-[#111827]"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Send Notification
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notify{" "}
                {targetMode === "all"
                  ? "all store users"
                  : `${selectedUserIds.length} selected user${
                      selectedUserIds.length === 1 ? "" : "s"
                    }`}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Notification Title *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. New Update Available: Softmax CRM"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Message *
              </label>
              <textarea
                rows={4}
                required
                maxLength={500}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a clear message for users..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Link an App (Optional)
                </label>
                <select
                  value={selectedAppSlug}
                  onChange={(e) => handleAppChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white"
                >
                  <option value="">-- General Announcement --</option>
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
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Page Link (Optional)
                </label>
                <input
                  type="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://apps.softmax.in/apps/..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Banner Image Link (Optional)
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (optional image inside alert)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-black/30 dark:text-white dark:placeholder-slate-500"
              />
            </div>
          </div>

          {formError ? (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{formError}</span>
            </div>
          ) : null}

          {result?.stats ? (
            <div
              className={`space-y-2 rounded-2xl border p-4 text-xs ${
                result.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-100"
                  : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100"
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Delivery Summary: {result.stats.sentCount} Sent,{" "}
                  {result.stats.failedCount} Could Not Deliver
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-black/30">
                  <span className="text-slate-500 dark:text-slate-400">
                    Selected:{" "}
                  </span>
                  <strong>{result.stats.totalTargetUsers}</strong>
                </div>
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-black/30">
                  <span className="text-slate-500 dark:text-slate-400">
                    Alerts Active:{" "}
                  </span>
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {result.stats.usersWithTokens}
                  </strong>
                </div>
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-black/30">
                  <span className="text-slate-500 dark:text-slate-400">
                    Not Active:{" "}
                  </span>
                  <strong>{result.stats.usersWithoutTokens}</strong>
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {targetMode === "all"
                ? "Sending to all users"
                : `Sending to ${selectedUserIds.length} selected user${
                    selectedUserIds.length === 1 ? "" : "s"
                  }`}
            </span>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50 sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>
                {sending
                  ? "Sending..."
                  : targetMode === "all"
                  ? "Send to All Users"
                  : `Send to Selected (${selectedUserIds.length})`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Sent History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-white/10 dark:bg-[#111827]">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Recent Notifications Sent
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          History of announcements and update alerts sent to users
        </p>

        {logs.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-black/25">
            No notifications sent yet.
          </p>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="mt-4 space-y-2.5 md:hidden">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {log.title}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        log.mode === "all"
                          ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      }`}
                    >
                      {log.mode === "all"
                        ? `All (${log.targetUserCount})`
                        : `Selected (${log.targetUserCount})`}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {log.body}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {log.sentCount} delivered
                    </span>
                    <span>
                      {log.createdAt
                        ? log.createdAt.slice(0, 16).replace("T", " ")
                        : "—"}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Title &amp; Message</th>
                    <th className="px-3 py-2.5">Audience</th>
                    <th className="px-3 py-2.5">Delivery</th>
                    <th className="px-3 py-2.5">Sent By</th>
                    <th className="px-3 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                    >
                      <td className="max-w-xs px-3 py-2.5">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {log.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {log.body}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            log.mode === "all"
                              ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          }`}
                        >
                          {log.mode === "all"
                            ? `All (${log.targetUserCount})`
                            : `Selected (${log.targetUserCount})`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          {log.sentCount} sent
                        </span>
                        {log.failedCount > 0 ? (
                          <span className="ml-2 text-rose-600 dark:text-rose-300">
                            • {log.failedCount} failed
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {log.adminEmail || "Admin"}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {log.createdAt
                          ? log.createdAt.slice(0, 16).replace("T", " ")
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
  );
}
