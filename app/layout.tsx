import type { Metadata, Viewport } from "next";
import {
  Caveat,
  Cormorant_Garamond,
  Mulish,
  Parisienne,
} from "next/font/google";
import { Analytics } from "@/components/analytics/analytics";
import { SiteChrome } from "@/components/layout/site-chrome";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { SITE } from "@/lib/content";
import "./globals.css";

const body = Mulish({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display-face",
  display: "swap",
});

const accent = Parisienne({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-accent-face",
  display: "swap",
});

// The handwritten caption used by the strip footer.
const caption = Caveat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-caption-face",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://snapbooth.example";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE.name} — the online photobooth for moments together`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.tagline,
  applicationName: SITE.name,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    title: SITE.name,
    statusBarStyle: "default",
  },
  keywords: [
    "online photobooth",
    "virtual photo booth",
    "long distance",
    "photo strip",
    "browser photobooth",
  ],
  openGraph: {
    title: `${SITE.name} — the online photobooth for moments together`,
    description: SITE.tagline,
    type: "website",
    siteName: SITE.name,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} — the online photobooth for moments together`,
    description: SITE.tagline,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} ${accent.variable} ${caption.variable}`}
    >
      <body className="grid-paper min-h-dvh antialiased" suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-soft"
        >
          Skip to content
        </a>
        <SiteChrome>{children}</SiteChrome>
        <Analytics />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
