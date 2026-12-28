import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PersistentPlayer from "@/components/PersistentPlayer";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import Providers from "@/components/Providers";
import { getSiteUrl } from "@/lib/utils";

const display = localFont({ src: "./fonts/spacegrotesk.woff2", variable: "--font-display", weight: "300 700" });
const body = localFont({ src: "./fonts/inter.woff2", variable: "--font-body", weight: "100 900" });
const mono = localFont({ src: "./fonts/jetbrainsmono.woff2", variable: "--font-mono", weight: "100 800" });

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CDVRS — Beats for artists building their own world",
    template: "%s · CDVRS",
  },
  description:
    "Lofi hip hop, amapiano, and miami bass beats produced by CDVRS. License instantly, download immediately, own your sound.",
  openGraph: {
    type: "website",
    siteName: "CDVRS",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-void font-body text-hi antialiased">
        <GoogleAnalytics />
        <Providers>
          <Header />
          <main className="pb-24">{children}</main>
          <Footer />
          <PersistentPlayer />
        </Providers>
      </body>
    </html>
  );
}
