import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LearningProvider } from "../context/LearningContext";
import { LanguageProvider } from "../context/LanguageContext";
import { PwaManager } from "../components/pwa/PwaManager";
import { FrictionReporter } from "../components/feedback/FrictionReporter";
import { CleanSlateReset } from "../components/debug/CleanSlateReset";

export const metadata: Metadata = {
  title: "TNPSC Wizard — High-Fantasy Educational RPG",
  description: "High-Fantasy Educational RPG for TNPSC civil service aspirants with Lalitha and Velan.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TNPSC Wizard",
  },
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#6A0DAD",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full"
    >
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="TNPSC Wizard" />
      </head>
      <body className="min-h-full flex flex-col font-sans antialiased text-[#FFF8DC] bg-[#0F0320] selection:bg-[#6A0DAD] selection:text-[#FFD700] overflow-x-hidden">
        <LanguageProvider>
          <LearningProvider>
            {children}
            <PwaManager />
            <FrictionReporter />
            <CleanSlateReset />
          </LearningProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
