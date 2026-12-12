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

export const metadata: Metadata = {
  title: "LoreKeeper — Relational Worldbuilding CRM & AI Canon Linter",
  description:
    "Keep sprawling fictional worlds consistent. Built on AWS Amplify Gen 3 (PostgreSQL 17 + Row-Level Security) and Amazon Bedrock Converse Tool Calling.",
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
              Relational Worldbuilding CRM &amp; Hybrid Canon Linter
            </p>
            <p className="font-mono text-[11px] text-zinc-500">
              AWS Amplify Gen 3 · PostgreSQL 17 + RLS · Amazon Bedrock Converse
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
