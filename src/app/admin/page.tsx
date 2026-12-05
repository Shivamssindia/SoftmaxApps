import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { AdminDashboardSkeleton } from "@/components/ShimmerSkeletons";

export const metadata: Metadata = {
  title: "Admin Console — Softmax Apps",
  description:
    "Authorized Softmax administrator console for app publishing, Google Drive APK uploads, and user install tracking.",
};

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardClient />
    </Suspense>
  );
}
