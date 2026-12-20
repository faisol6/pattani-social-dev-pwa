import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "เตรียมสอบ นักพัฒนาสังคม · พมจ.ปัตตานี",
    short_name: "สอบ พมจ.ปัตตานี",
    description:
      "คู่มือเตรียมสอบพนักงานราชการ ตำแหน่งนักพัฒนาสังคม สนง.พมจ.ปัตตานี ครบทั้ง 11 หัวข้อสอบข้อเขียน คลังข้อสอบปรนัย-อัตนัย แฟลชการ์ด และเตรียมสัมภาษณ์ ใช้งานได้แม้ออฟไลน์",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f7f4ee",
    theme_color: "#0f5257",
    lang: "th",
    categories: ["education", "books", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
