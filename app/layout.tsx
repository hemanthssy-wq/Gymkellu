import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Toaster } from "sonner";
import { ClientSetup } from "@/components/layout/client-setup";
import { APP_NAME } from "@/lib/constants";
import { SPLASH_SCREENS } from "@/lib/splash";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "A private workout planner and tracker for our group.",
  applicationName: APP_NAME,
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
    startupImage: SPLASH_SCREENS.map(({ width, height, ratio }) => ({
      url: `/splash/${width * ratio}x${height * ratio}.png`,
      media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0d0c",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-dvh antialiased">
        {children}
        <ClientSetup />
        <Toaster
          theme="dark" position="top-center" offset={{ top: "calc(var(--safe-top) + 16px)" }}
          mobileOffset={{ top: "calc(var(--safe-top) + 12px)" }}
          toastOptions={{ style: { background: "var(--color-raised)", border: "1px solid var(--color-line)", color: "var(--color-ink)", borderRadius: 14, fontFamily: "inherit" } }}
        />
      </body>
    </html>
  );
}
