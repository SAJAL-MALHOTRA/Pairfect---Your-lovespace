import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { PARTNER_INVITE_GUARD_SCRIPT } from "@/lib/partner-invite";
import localFont from "next/font/local";
import { PartnerPresenceProvider } from "@/components/providers/partner-presence";
import { AuthProvider } from "@/components/providers/auth-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { NotificationProvider } from "@/components/providers/notification-provider";
import AmbientHearts from "@/components/ambient-hearts";
import { DevAgentation } from "@/components/dev-agentation";
import { PairfectToaster } from "@/components/ui/toast";
import { CommandPalette } from "@/components/command-palette";
import { PrivacySafeAnalytics } from "@/components/privacy-safe-analytics";
import "./globals.css";

const GA_ID_PATTERN = /^G-[A-Z0-9]+$/;
const RAW_GA_ID = (process.env.NEXT_PUBLIC_GA_ID || "G-NPQ65ZKZ0T").trim();
const GA_MEASUREMENT_ID = GA_ID_PATTERN.test(RAW_GA_ID) ? RAW_GA_ID : "G-NPQ65ZKZ0T";

const SIDEBAR_PREF_HYDRATE_SCRIPT = `try{if(localStorage.getItem("pairfect_nav_collapsed")==="true"){document.documentElement.dataset.sidebarCollapsed="true";}}catch(e){}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF4F7",
  interactiveWidget: "resizes-content",
};

const roobertFallback = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-roobert-fallback",
  weight: "200 800",
  display: "swap",
});

const silkscreen = localFont({
  src: [
    { path: "../../node_modules/@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-pixel",
  preload: false,
  display: "swap",
});

const caveat = localFont({
  src: [
    { path: "../../node_modules/@fontsource/caveat/files/caveat-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/caveat/files/caveat-latin-500-normal.woff2", weight: "500" },
    { path: "../../node_modules/@fontsource/caveat/files/caveat-latin-600-normal.woff2", weight: "600" },
    { path: "../../node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-caveat",
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pairfect.site"),
  title: {
    default: "Pairfect — Private Relationship Sanctuary for Two",
    template: "%s | Pairfect",
  },
  description:
    "A private digital sanctuary & living keepsake archive for couples — handwritten love letters, gratitude jars, Side A/B mixtapes, bouquets, voice whispers, and shared rituals.",
  applicationName: "Pairfect",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Pairfect",
  },
  openGraph: {
    type: "website",
    siteName: "Pairfect",
    title: "Pairfect — Private Relationship Sanctuary for Two",
    description:
      "Handwritten love letters, gratitude jars, mixtapes, digital bouquets, and cozy rituals in one private space for two.",
    images: [
      {
        url: "/social/home.jpg",
        width: 1200,
        height: 630,
        alt: "Pairfect — Private Relationship Sanctuary for Two",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pairfect — Private Relationship Sanctuary for Two",
    description:
      "Handwritten love letters, gratitude jars, mixtapes, digital bouquets, and cozy rituals in one private space for two.",
    images: ["/social/home.jpg"],
  },
  icons: {
    icon: [
      { url: "/logo-mark.svg", type: "image/svg+xml" },
      { url: "/favicon.png", type: "image/png" },
    ],
    shortcut: ["/logo-mark.svg"],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      style={{ colorScheme: "light" }}
      className={`${roobertFallback.variable} ${silkscreen.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-[var(--bg)] text-[var(--text)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[var(--action)] focus:text-[#FFFDFB] focus:text-xs focus:font-heading focus:font-bold focus:shadow-lg"
        >
          Skip to main content
        </a>
        <Script id="partner-invite-fragment" strategy="beforeInteractive">
          {PARTNER_INVITE_GUARD_SCRIPT}
        </Script>
        <Script id="sidebar-pref-hydrate" strategy="beforeInteractive">
          {SIDEBAR_PREF_HYDRATE_SCRIPT}
        </Script>
        <ThemeProvider>
          <AmbientHearts />
          <AuthProvider>
            <PartnerPresenceProvider>
              <NotificationProvider>
                {children}
                <CommandPalette />
                <PairfectToaster />
                <DevAgentation />
              </NotificationProvider>
            </PartnerPresenceProvider>
          </AuthProvider>
        </ThemeProvider>
        {process.env.NODE_ENV === "production" && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-privacy-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} window.gtag = gtag; gtag('js', new Date()); gtag('config', '${GA_MEASUREMENT_ID}', { send_page_view: false, page_location: window.location.origin + window.location.pathname, page_referrer: '' });`}
            </Script>
            <PrivacySafeAnalytics gaId={GA_MEASUREMENT_ID} />
          </>
        )}
      </body>
    </html>
  );
}
