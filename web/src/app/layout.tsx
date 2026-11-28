import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Inter, Manrope } from "next/font/google";
import { LoaderPrefs } from "@/components/loading";
import { NavProgress } from "@/components/nav-progress";
import { PwaSetup } from "@/components/pwa";
import "./globals.css";

// Inter / Manrope carry Latin text and numbers; Hind Siliguri renders all Bangla.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const bangla = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bangla",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "আলিফ ছাত্রাবাস — মির্জাপুর, দিনাজপুর", template: "%s | আলিফ ছাত্রাবাস" },
  description: "আলিফ ছাত্রাবাসের মিল, বাজার, দায়িত্ব ও মাসিক হিসাব — এক জায়গায়।",
  applicationName: "আলিফ ছাত্রাবাস",
  appleWebApp: { capable: true, title: "আলিফ ছাত্রাবাস", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#1d4ed8", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn" className={`${inter.variable} ${manrope.variable} ${bangla.variable}`}>
      <body className="min-h-dvh">
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <LoaderPrefs />
        <PwaSetup />
        {children}
      </body>
    </html>
  );
}
