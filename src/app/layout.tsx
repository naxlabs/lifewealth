import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const SITE_URL = "https://lifewealth.naxlabs.org";
const DESCRIPTION = "Score your five kinds of wealth every day and see whether you lived a balanced, fulfilled day.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "LifeWealth", template: "%s · LifeWealth" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  authors: [{ name: "NAXLabs" }],
  creator: "NAXLabs",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "LifeWealth",
    title: "LifeWealth by NAXLabs",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "LifeWealth: five bars against the Avg line" }],
  },
  twitter: { card: "summary_large_image", title: "LifeWealth by NAXLabs", description: DESCRIPTION, images: ["/og.png"] },
  applicationName: "LifeWealth",
  appleWebApp: { capable: true, title: "LifeWealth", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1117" },
  ],
};

// Applies a saved light/dark choice before first paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem("lw-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
