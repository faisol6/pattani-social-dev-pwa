import type { Metadata, Viewport } from "next";
import { Prompt, Sarabun } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

const sarabunFont = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-body",
});

const promptFont = Prompt({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-heading",
});

export const metadata: Metadata = {
  title: "เตรียมสอบ นักพัฒนาสังคม · พมจ.ปัตตานี (PWA ฉบับอันดับ 1)",
  description:
    "คู่มือเตรียมสอบพนักงานราชการ ตำแหน่งนักพัฒนาสังคม สนง.พมจ.ปัตตานี ครบ 12 บท (Tier S/A/B) ตำราเต็ม + โน้ตภาพ 1 หน้า + กฎสยองขวัญ + 600 ข้อสอบ (พร้อมโหมดซ่อนช้อยส์ + เจาะสูตรจำ 5 หมวด) + 84 แฟลชการ์ด + อัตนัย 8 ข้อ (ติว 5 แนว) + สัมภาษณ์ 100 คะแนน",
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
    { media: "(prefers-color-scheme: light)", color: "#0f5c5e" },
    { media: "(prefers-color-scheme: dark)", color: "#0f171e" },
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
    <html lang="th" className={`${sarabunFont.variable} ${promptFont.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
