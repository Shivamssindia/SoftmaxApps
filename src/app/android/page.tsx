import type { Metadata } from "next";
import { StorePageShell } from "@/components/StorePageShell";

export const metadata: Metadata = {
  title: "Android Apps",
  description:
    "Browse and download official and verified Android apps from Softmax Apps.",
};

export default function AndroidAppsPage() {
  return (
    <StorePageShell
      platform="android"
      loadingText="Loading Android Apps..."
    />
  );
}
