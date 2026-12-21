import type { Metadata } from "next";
import { Crimson_Pro, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const crimsonPro = Crimson_Pro({
  variable: "--font-crimson-pro",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const SITE_URL = "https://lorekeeper-un9njv.amplify.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LoreKeeper — Continuity Compiler & Spoiler-Proof Wiki for Worldbuilders",
    template: "%s · LoreKeeper",
  },
  description:
    "Catch timeline paradoxes and character hypocrisy before you publish. Built on AWS Amplify Gen 3 with $0 PostgreSQL 17 SQL RPCs, Row-Level Security spoiler protection, and Amazon Nova tool calling.",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "LoreKeeper",
    title: "LoreKeeper — Continuity Compiler & Spoiler-Proof Wiki for Worldbuilders",
    description:
      "A continuity compiler and spoiler-proof wiki for novelists, tabletop GMs, and indie game writers. Powered by AWS Amplify Gen 3 (PostgreSQL 17 RLS + Amazon Nova).",
  },
  twitter: {
    card: "summary_large_image",
    title: "LoreKeeper — Continuity Compiler & Spoiler-Proof Wiki",
    description:
      "$0 PostgreSQL 17 SQL RPCs for timeline math, Amazon Nova tool calling for narrative oaths, and PostgreSQL RLS so private drafts never leak to readers.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${crimsonPro.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0a0c10] text-zinc-100 selection:bg-amber-500/30 selection:text-amber-100">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-zinc-800/80 bg-[#080a0e] py-6 text-xs text-zinc-500">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
            <p>
              <span className="font-serif text-sm text-zinc-300">LoreKeeper</span> ·
              Continuity Compiler &amp; Spoiler-Proof Wiki for Worldbuilders
            </p>
            <p className="font-mono text-[11px] text-zinc-500">
              AWS Amplify Gen 3 · PostgreSQL 17 + RLS · Amazon Nova Tool Calling
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
