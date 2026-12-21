"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Compass, ShieldCheck, Terminal } from "lucide-react";

const NAV_ITEMS = [
  { href: "/demo", label: "Live Demo", icon: Terminal },
  { href: "/world/shattered-reach", label: "Public Wiki", icon: BookOpen },
  { href: "/dashboard", label: "Creator Studio", icon: Compass },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0a0c10]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-500/35 bg-amber-500/[0.08] text-amber-400 transition group-hover:border-amber-400/60 group-hover:bg-amber-500/15">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-xl font-semibold tracking-tight text-stone-100 leading-none">
              LoreKeeper
            </span>
            <span className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400">
              Continuity Compiler
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/" && pathname?.startsWith(href + "/"));
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-amber-500/12 text-amber-200 border border-amber-500/30"
                    : "text-stone-400 hover:text-stone-100 hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
