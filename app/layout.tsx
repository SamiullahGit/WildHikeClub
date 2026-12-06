import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ContentTranslationProvider } from "@/components/ContentTranslation";
import { DISPLAY_INIT_SCRIPT, DisplayPrefsProvider } from "@/components/DisplayPrefs";
import { LocaleProvider } from "@/components/LocaleProvider";
import { ToastProvider } from "@/components/Toast";
import { WaitProvider } from "@/components/WaitOverlay";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/opendyslexic/400.css";
import "@fontsource/opendyslexic/700.css";
import "./globals.css";
import "./a11y-tools.css";
import "./assistant.css";
import "./contrast.css";

export const metadata: Metadata = {
  title: { default: "WILD Hike Club", template: "%s · WILD Hike Club" },
  description:
    "Guided weekend day hikes in Margalla & Galiyat and small-group expeditions across Hunza, Skardu, and Nanga Parbat. Islamabad · Lahore · Faisalabad.",
  icons: { icon: [{ url: "/logo-64.png", sizes: "64x64", type: "image/png" }, { url: "/logo-192.png", sizes: "192x192", type: "image/png" }], apple: "/logo-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#0D1110" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Display preferences are applied to <html> by the inline script before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,800;125,800&family=DM+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <DisplayPrefsProvider>
          <LocaleProvider>
            <ContentTranslationProvider>
              <ToastProvider>
                <WaitProvider>{children}</WaitProvider>
              </ToastProvider>
            </ContentTranslationProvider>
          </LocaleProvider>
        </DisplayPrefsProvider>
      </body>
    </html>
  );
}
