import type { Metadata, Viewport } from "next";
import { PullToRefresh } from "@/components/pull-to-refresh";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wedding Planner",
  description: "Self-hosted wedding budget, vendor comparison, guest list & checklist.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Hochzeit",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <PullToRefresh />
        {children}
      </body>
    </html>
  );
}
