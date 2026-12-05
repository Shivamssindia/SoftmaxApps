import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Softmax Apps — Official & Verified Client Apps",
    template: "%s | Softmax Apps",
  },
  description:
    "Discover and download official and verified Mobile, Android, iPhone, and Desktop apps on Softmax Apps (apps.softmax.in).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#070B12] text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-200">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
