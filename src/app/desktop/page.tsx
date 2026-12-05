import type { Metadata } from "next";
import { StorePageShell } from "@/components/StorePageShell";

export const metadata: Metadata = {
  title: "Desktop Apps",
  description:
    "Browse and download official and verified Windows, Mac, and Linux desktop apps from Softmax Apps.",
};

export default function DesktopAppsPage() {
  return (
    <StorePageShell
      platform="desktop"
      loadingText="Loading Desktop Apps..."
    />
  );
}
