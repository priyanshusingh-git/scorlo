import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { PerformanceReporter } from "@/components/performance-reporter";
import { NavigationLoader } from "@/components/navigation-loader";
import localFont from "next/font/local";
import { PwaRegister } from "@/components/pwa-register";
import { ToastProvider } from "@/components/toast-provider";
import "./globals.css";

const instrumentSerif = localFont({
  src: "./fonts/instrument-serif-latin.woff2",
  variable: "--font-display",
  weight: "400",
  display: "swap",
  preload: false
});

export const metadata: Metadata = {
  title: "Scorlo",
  description: "A mobile-first academic companion for AKTU students.",
  applicationName: "Scorlo",
  appleWebApp: {
    capable: true,
    title: "Scorlo",
    statusBarStyle: "default"
  },
  formatDetection: {
    telephone: false
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32" },
      { url: "/favicon-48x48.png", sizes: "48x48" },
      { url: "/favicon-64x64.png", sizes: "64x64" }
    ],
    apple: "/icons/apple-touch-icon.png"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f2ede5"
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={instrumentSerif.variable}>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var isLogin = window.location.pathname === "/login";
                  var loggedOut = sessionStorage.getItem("scorlo:logged_out") === "1";
                  if (!isLogin && loggedOut) {
                    document.documentElement.setAttribute("data-protected-pending", "1");
                  }
                } catch (e) {}
              })();
            `
          }}
        />
        <Suspense fallback={null}><NavigationLoader /></Suspense>
        <PerformanceReporter />
        <PwaRegister />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
