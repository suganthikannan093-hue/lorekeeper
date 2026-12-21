"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Compass, ShieldCheck, Sparkles } from "lucide-react";

const NAV_ITEMS = [
  { href: "/demo", label: "Live Demo", icon: Sparkles },
  { href: "/world/shattered-reach", label: "Public Wiki (SSR)", icon: BookOpen },
  { href: "/dashboard", label: "Creator Studio", icon: Compass },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#0a0c10]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 transition group-hover:bg-amber-500/20">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-serif text-xl font-semibold tracking-tight text-zinc-100 leading-none">
              LoreKeeper
            </div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400/80 mt-0.5">
              Continuity Compiler · Gen 3
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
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
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
