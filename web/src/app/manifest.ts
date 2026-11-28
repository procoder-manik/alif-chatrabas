import type { MetadataRoute } from "next";

/** Makes the site installable as an app on phones and computers. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "আলিফ ছাত্রাবাস",
    short_name: "আলিফ ছাত্রাবাস",
    description: "আলিফ ছাত্রাবাসের মিল, বাজার, দায়িত্ব ও মাসিক হিসাব — এক জায়গায়।",
    lang: "bn",
    dir: "ltr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef3fb",
    theme_color: "#1d4ed8",
    categories: ["productivity", "finance", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "আমার হিসাব", url: "/dashboard/me", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "মিল", url: "/dashboard/meals", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "বাজার", url: "/dashboard/market", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
