import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import RouteMotion from "@/components/ui/RouteMotion";
import MobileNavigation from "@/components/layout/MobileNavigation";
import { Geist, Geist_Mono } from "next/font/google";
import LocaleSync from "@/components/ui/LocaleSync";
import ToastViewport from "@/components/ui/ToastViewport";
import { siteName, siteTitle, siteDescription, siteUrl } from "@/lib/site";
import "./globals.css";
import "./rtl.css";
import "./mobile.css";
import "./motion.css";
import "./theme.css";
import ThemeSync from "@/components/ui/ThemeSync";
import { themeBootScript } from "@/lib/theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  applicationName: siteName,
  // Demo data must not be indexed. Review public and private routes before launch.
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName,
    title: siteTitle,
    description: siteDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      dir="ltr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <LocaleSync />
        </Suspense>
        <ThemeSync />
        {children}
        <Suspense fallback={null}>
          <MobileNavigation />
          <RouteMotion />
        </Suspense>
        <ToastViewport />
      </body>
    </html>
  );
}
