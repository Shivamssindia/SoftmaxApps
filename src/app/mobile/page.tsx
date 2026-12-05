import type { Metadata } from "next";
import { StorePageShell } from "@/components/StorePageShell";

export const metadata: Metadata = {
  title: "Mobile Apps",
  description:
    "Browse and download official and verified mobile apps for Android and iPhone from Softmax Apps.",
};

export default function MobileAppsPage() {
  return (
    <StorePageShell
      platform="mobile"
      loadingText="Loading Mobile Apps..."
    />
  );
}
