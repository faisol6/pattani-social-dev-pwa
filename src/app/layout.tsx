import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

const thaiFont = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-thai",
});

export const metadata: Metadata = {
  title: "เตรียมสอบ นักพัฒนาสังคม · พมจ.ปัตตานี (PWA)",
  description:
    "คู่มือเตรียมสอบพนักงานราชการ ตำแหน่งนักพัฒนาสังคม สนง.พมจ.ปัตตานี ครบทั้ง 11 หัวข้อสอบข้อเขียน คลังข้อสอบ 110 ข้อ อัตนัย แฟลชการ์ด และเตรียมสัมภาษณ์ ใช้งานได้แม้ออฟไลน์",
  applicationName: "สอบ พมจ.ปัตตานี",
  appleWebApp: {
    capable: true,
    title: "สอบ พมจ.ปัตตานี",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f5257" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1418" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="th" className={thaiFont.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
