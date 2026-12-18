import type { Metadata, Viewport } from "next";
import { LilyScrollBackground } from "@/components/LilyScrollBackground";
import "./globals.css";

export const metadata: Metadata = {
  title: "HnT — Ruang Kecil Kita Berdua",
  description:
    "Ruang pribadi khusus berdua & ruang lagu publik untuk menghitung hari, berbagi catatan, dan menyimpan galeri kenangan.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HnT",
  },
  icons: {
    icon: "/mascot/couple.png",
    apple: "/mascot/couple.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-[#F3C6D3] selection:text-[#111111]">
        <LilyScrollBackground />
        {children}
      </body>
    </html>
  );
}
