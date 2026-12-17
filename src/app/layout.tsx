import type { Metadata } from "next";
import Script from "next/script";
import { PARTNER_INVITE_GUARD_SCRIPT } from "@/lib/partner-invite";
import { Plus_Jakarta_Sans, Silkscreen } from "next/font/google";
import { PartnerPresenceProvider } from "@/components/providers/partner-presence";
import { AuthProvider } from "@/components/providers/auth-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { NotificationProvider } from "@/components/providers/notification-provider";
import AmbientHearts from "@/components/ambient-hearts";
import { DevAgentation } from "@/components/dev-agentation";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";

const roobertFallback = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-roobert-fallback",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pixel",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pairfect - Private Relationship Sanctuary",
  description: "A private digital sanctuary & living archive for two.",
  icons: {
    icon: [
      { url: "/logo-mark.svg", type: "image/svg+xml" },
      { url: "/favicon.png", type: "image/png" },
    ],
    shortcut: ["/logo-mark.svg"],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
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
      style={{ colorScheme: "light" }}
      className={`${roobertFallback.variable} ${silkscreen.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.cdnfonts.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.cdnfonts.com/css/roobert" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[var(--bg)] text-[var(--text)]">
        <Script id="partner-invite-fragment" strategy="beforeInteractive">{PARTNER_INVITE_GUARD_SCRIPT}</Script>
        <ThemeProvider>
          <AmbientHearts />
          <AuthProvider>
            <PartnerPresenceProvider>
              <NotificationProvider>
                {children}
                <DevAgentation />
              </NotificationProvider>
            </PartnerPresenceProvider>
          </AuthProvider>
        </ThemeProvider>
        <GoogleAnalytics gaId="G-NPQ65ZKZ0T" />
      </body>
    </html>
  );
}
