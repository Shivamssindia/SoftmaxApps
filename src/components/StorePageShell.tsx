import { Suspense } from "react";
import { StoreCatalogSkeleton } from "@/components/ShimmerSkeletons";
import {
  StoreHomeClient,
  type StorePlatformRoute,
} from "@/components/StoreHomeClient";
import { fetchStoreAppsFromServer } from "@/lib/firestore-rest";

async function LiveStoreLoader({
  platform,
}: {
  platform: StorePlatformRoute;
}) {
  const { apps } = await fetchStoreAppsFromServer();
  return <StoreHomeClient initialApps={apps} initialPlatform={platform} />;
}

export function StorePageShell({
  platform = "all",
}: {
  platform?: StorePlatformRoute;
  loadingText?: string;
}) {
  return (
    <Suspense fallback={<StoreCatalogSkeleton />}>
      <LiveStoreLoader platform={platform} />
    </Suspense>
  );
}
