import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppDetailClient } from "@/components/AppDetailClient";
import { AppDetailSkeleton } from "@/components/ShimmerSkeletons";
import {
  fetchAppBySlugFromServer,
  fetchAppReviewsFromServer,
} from "@/lib/firestore-rest";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { app } = await fetchAppBySlugFromServer(slug);
  if (!app) {
    return {
      title: "App Details",
    };
  }
  return {
    title: `${app.name} — ${app.publisherName}`,
    description: app.tagline,
  };
}

async function AppDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { app, officialApp, ok } = await fetchAppBySlugFromServer(slug);

  if (ok && !app) {
    notFound();
  }

  const reviews = app ? await fetchAppReviewsFromServer(app.id) : [];
  return (
    <AppDetailClient
      slug={slug}
      initialApp={app}
      initialOfficialApp={officialApp}
      initialReviews={reviews}
    />
  );
}

export default function AppDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<AppDetailSkeleton />}>
      <AppDetailLoader params={params} />
    </Suspense>
  );
}
