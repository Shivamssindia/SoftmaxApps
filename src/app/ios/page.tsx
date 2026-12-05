import type { Metadata } from "next";
import { StorePageShell } from "@/components/StorePageShell";

export const metadata: Metadata = {
  title: "iPhone & iPad Apps",
  description:
    "Browse and download official and verified apps for iPhone and iPad from Softmax Apps.",
};

export default function IosAppsPage() {
  return (
    <StorePageShell
      platform="ios"
      loadingText="Loading iPhone & iPad Apps..."
    />
  );
}
