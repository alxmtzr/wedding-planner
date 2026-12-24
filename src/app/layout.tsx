import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { DynamicAppIcon } from "@/components/dynamic-app-icon";
import { MotionProvider } from "@/components/motion-provider";
import { PullToRefresh } from "@/components/pull-to-refresh";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wedding Planner",
  description: "Self-hosted wedding budget, vendor comparison, guest list & checklist.",
  icons: {
    icon: [
      {
        url: "/favicon-light-32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-dark-32.png",
        sizes: "32x32",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/favicon-light-64.png",
        sizes: "64x64",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/favicon-dark-64.png",
        sizes: "64x64",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon-light-192.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-192.png",
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: [
      {
        url: "/apple-touch-icon-light.png",
        sizes: "180x180",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/apple-touch-icon-dark.png",
        sizes: "180x180",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <MotionProvider>
          <DynamicAppIcon />
          <PullToRefresh />
          {children}
          <Toaster
            position="top-center"
            toastOptions={{
              className:
                "!rounded-full !bg-[var(--cta-bg)] !text-[var(--cta-fg)] !border-none !shadow-lg !text-xs !font-medium !px-4 !py-2.5",
            }}
          />
        </MotionProvider>
      </body>
    </html>
  );
}
