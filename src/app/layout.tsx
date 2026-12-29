import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "@fontsource/sarabun/400.css";
import "@fontsource/sarabun/500.css";
import "@fontsource/sarabun/600.css";
import "@fontsource/sarabun/700.css";
import "@fontsource/prompt/500.css";
import "@fontsource/prompt/600.css";
import "@fontsource/prompt/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "เตรียมสอบ นักพัฒนาสังคม · พมจ.ปัตตานี (PWA ฉบับอันดับ 1)",
  description:
    "คู่มือเตรียมสอบพนักงานราชการ ตำแหน่งนักพัฒนาสังคม สนง.พมจ.ปัตตานี v10 ครบ 13 หัวข้อประกาศแก้ไข 25 ธ.ค. 69 + โบนัส (14 บท Tier S/A/B) ตำราเต็ม + โน้ตภาพ 1 หน้า (23 ผัง GoodNotes) + กฎสยองขวัญ + 790 ข้อสอบ (คิดวิเคราะห์ & อังกฤษระดับโหด + เก็บตกจุดออกสอบลึก) + อัตนัย 8 ข้อ + สัมภาษณ์ 100 คะแนน · สอบจริง เสาร์ 16 ม.ค. 2570",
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
    <html lang="th" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
