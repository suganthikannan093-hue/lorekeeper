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
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const SITE_URL = "https://lorekeeper-un9njv.amplify.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LoreKeeper — Continuity Compiler & Spoiler-Safe Wiki for Serialized Fiction",
    template: "%s · LoreKeeper",
  },
  description:
    "Other tools remember your world; LoreKeeper checks whether it still makes sense. PostgreSQL 17 catches dead characters, destroyed locations, broken vows, and custom rules before publication, while Row-Level Security keeps private drafts out of the reader wiki.",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "LoreKeeper",
    title: "LoreKeeper — Continuity Compiler & Spoiler-Safe Wiki for Serialized Fiction",
    description:
      "Continuity compiler and spoiler-safe wiki for serialized-fiction authors and campaign GMs on AWS Amplify Gen 3 (PostgreSQL 17 + Row-Level Security).",
  },
  twitter: {
    card: "summary_large_image",
    title: "LoreKeeper — Continuity Compiler & Spoiler-Safe Wiki",
    description:
      "PostgreSQL 17 catches dead characters, razed locations, broken vows, and custom canon rules at $0 LLM tokens, while Row-Level Security keeps unpublished plot twists out of your reader wiki.",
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
      <body className="min-h-full flex flex-col bg-[#0a0c10] text-stone-100">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/[0.07] bg-[#080a0e] py-7 text-xs text-stone-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
            <p>
              <span className="font-serif text-base text-stone-200">LoreKeeper</span>
              <span className="mx-2 text-stone-700">·</span>
              Continuity Compiler &amp; Spoiler-Safe Wiki for Serialized Fiction
            </p>
            <p className="font-mono text-[11px] tabular-nums text-stone-500">
              AWS Amplify Gen 3 · PostgreSQL 17 SQL Compiler + Row-Level Security
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
