"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Terminal,
} from "lucide-react";
import { getBrowserBackend, isBackendConfigured } from "@/lib/amplify";
import { DEMO_WORLD_ID } from "@/lib/demo-scenarios";
import type { World } from "@/lib/types";
import { fetchWorldBundleById } from "@/lib/world-data";

interface SessionUser {
  id: string;
  email?: string;
  name?: string;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 42) +
    "-" +
    Math.random().toString(36).slice(2, 6)
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create World form
  const [newName, setNewName] = useState("");
  const [newTagline, setNewTagline] = useState("");
  const [newEra, setNewEra] = useState("Year");
  const [creatingWorld, setCreatingWorld] = useState(false);
  const [cloningTemplate, setCloningTemplate] = useState(false);

  const fetchSessionAndWorlds = useCallback(async () => {
    const backend = getBrowserBackend();
    const { data } = await backend.auth.getSession();
    const sessionUser = data?.session?.user ?? null;
    if (!sessionUser) {
      return { user: null as SessionUser | null, worlds: [] as World[] };
    }
    const nextUser: SessionUser = {
      id: String(sessionUser.id),
      email: sessionUser.email ? String(sessionUser.email) : undefined,
      name: sessionUser.name ? String(sessionUser.name) : undefined,
    };
    const { data: rows, error: worldErr } = await backend
      .from("worlds")
      .select("*")
      .eq("owner_id", nextUser.id)
      .eq("is_demo", false)
      .order("created_at", { ascending: false });

    return {
      user: nextUser,
      worlds: !worldErr && rows ? (rows as World[]) : [],
    };
  }, []);

  const loadSessionAndWorlds = useCallback(async () => {
    if (!isBackendConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await fetchSessionAndWorlds();
      setUser(result.user);
      setWorlds(result.worlds);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [fetchSessionAndWorlds]);

  useEffect(() => {
    let cancelled = false;
    if (!isBackendConfigured()) {
      return;
    }
    fetchSessionAndWorlds()
      .then((result) => {
        if (!cancelled) {
          setUser(result.user);
          setWorlds(result.worlds);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSessionAndWorlds]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const backend = getBrowserBackend();
      if (authMode === "signup") {
        const { error: signUpErr } = await backend.auth.signUp.email({
          email: email.trim(),
          password,
          name: name.trim() || email.split("@")[0],
        });
        if (signUpErr) throw new Error(signUpErr.message || "Sign up failed");
      } else {
        const { error: signInErr } = await backend.auth.signIn.email({
          email: email.trim(),
          password,
        });
        if (signInErr) throw new Error(signInErr.message || "Sign in failed");
      }
      await loadSessionAndWorlds();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    const backend = getBrowserBackend();
    await backend.auth.signOut();
    setUser(null);
    setWorlds([]);
  }

  async function handleCreateWorld(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !user) return;
    setCreatingWorld(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const { data: created, error: createErr } = await backend
        .from("worlds")
        .insert({
          name: newName.trim(),
          slug: slugify(newName.trim()),
          tagline: newTagline.trim(),
          summary: newTagline.trim() || `Living lore archive for ${newName.trim()}.`,
          era_label: newEra.trim() || "Year",
          is_published: false,
          is_demo: false,
        })
        .select()
        .single();

      if (createErr || !created) {
        throw new Error(createErr?.message || "Failed to create world");
      }

      setWorlds((prev) => [created as World, ...prev]);
      setNewName("");
      setNewTagline("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreatingWorld(false);
    }
  }

  async function handleCloneStarterWorld() {
    if (!user) return;
    setCloningTemplate(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const template = await fetchWorldBundleById(backend, DEMO_WORLD_ID);
      if (!template) {
        throw new Error("Could not load starter template world.");
      }

      const { data: newWorld, error: worldErr } = await backend
        .from("worlds")
        .insert({
          name: `${template.world.name} (My Copy)`,
          slug: slugify(`${template.world.name}-copy`),
          tagline: template.world.tagline,
          summary: template.world.summary,
          era_label: template.world.era_label,
          is_published: false,
          is_demo: false,
        })
        .select()
        .single();

      if (worldErr || !newWorld) {
        throw new Error(worldErr?.message || "Failed to clone starter world");
      }

      const factionIdMap = new Map<string, string>();
      for (const f of template.factions) {
        const { data: nf } = await backend
          .from("factions")
          .insert({
            world_id: newWorld.id,
            name: f.name,
            motto: f.motto,
            alignment: f.alignment,
            color: f.color,
            founded_year: f.founded_year,
            dissolved_year: f.dissolved_year,
            description: f.description,
            is_published: true,
          })
          .select("id")
          .single();
        if (nf?.id) factionIdMap.set(f.id, nf.id);
      }

      const locationIdMap = new Map<string, string>();
      for (const l of template.locations) {
        const { data: nl } = await backend
          .from("locations")
          .insert({
            world_id: newWorld.id,
            controlling_faction_id: l.controlling_faction_id
              ? factionIdMap.get(l.controlling_faction_id) ?? null
              : null,
            name: l.name,
            region: l.region,
            status: l.status,
            destroyed_year: l.destroyed_year,
            description: l.description,
            is_published: true,
          })
          .select("id")
          .single();
        if (nl?.id) locationIdMap.set(l.id, nl.id);
      }

      const charIdMap = new Map<string, string>();
      for (const c of template.characters) {
        const { data: nc } = await backend
          .from("characters")
          .insert({
            world_id: newWorld.id,
            faction_id: c.faction_id ? factionIdMap.get(c.faction_id) ?? null : null,
            name: c.name,
            title: c.title,
            status: c.status,
            birth_year: c.birth_year,
            death_year: c.death_year,
            traits: c.traits,
            bio: c.bio,
            is_published: true,
          })
          .select("id")
          .single();
        if (nc?.id) charIdMap.set(c.id, nc.id);
      }

      const relRows = template.relationships
        .map((r) => {
          const src = charIdMap.get(r.source_character_id);
          const dst = charIdMap.get(r.target_character_id);
          if (!src || !dst) return null;
          return {
            world_id: newWorld.id,
            source_character_id: src,
            target_character_id: dst,
            relation_type: r.relation_type,
            notes: r.notes,
            is_published: true,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

      if (relRows.length > 0) {
        await backend.from("character_relationships").insert(relRows);
      }

      // Clone only published canon events so the cloned studio starts clean
      const publishedEvents = template.events.filter((e) => e.is_published);
      for (const ev of publishedEvents) {
        const { data: nev } = await backend
          .from("events")
          .insert({
            world_id: newWorld.id,
            location_id: ev.location_id ? locationIdMap.get(ev.location_id) ?? null : null,
            title: ev.title,
            year: ev.year,
            category: ev.category,
            summary: ev.summary,
            is_flashback: ev.is_flashback,
            is_published: true,
          })
          .select("id")
          .single();

        if (nev?.id) {
          const evParts = template.participants
            .filter((p) => p.event_id === ev.id)
            .map((p) => {
              const cid = charIdMap.get(p.character_id);
              if (!cid) return null;
              return {
                world_id: newWorld.id,
                event_id: nev.id,
                character_id: cid,
                role: p.role,
              };
            })
            .filter((row): row is NonNullable<typeof row> => row !== null);
          if (evParts.length > 0) {
            await backend.from("event_participants").insert(evParts);
          }
        }
      }

      router.push(`/worlds/${newWorld.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCloningTemplate(false);
    }
  }

  if (!isBackendConfigured()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
          <p className="font-semibold text-amber-300">Amplify Gen 3 Backend Pending</p>
          <p className="mt-2">
            Start locally with <code className="text-zinc-200">aws amplifygen3 local run</code>{" "}
            or deploy with <code className="text-zinc-200">aws amplifygen3 deploy</code> to
            enable Creator Auth and RLS-protected worlds.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl items-center justify-center py-24 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading Creator Studio...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-7">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            Amplify Gen 3 Auth · PostgreSQL RLS
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold text-zinc-100">
            {authMode === "signin" ? "Sign in to Creator Studio" : "Create your Archivist Account"}
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Keep unpublished lore drafts private via Row-Level Security, or explore{" "}
            <Link href="/demo" className="text-amber-300 underline">
              the live /demo sandbox
            </Link>{" "}
            without signing up.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            {authMode === "signup" && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Archivist Name"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="author@realm.dev"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {authMode === "signin" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-zinc-400">
            {authMode === "signin" ? (
              <>
                New to LoreKeeper?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setError(null);
                  }}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signin");
                    setError(null);
                  }}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
            <Compass className="h-3.5 w-3.5" />
            Signed in as {user.email || user.name} · Postgres RLS Active
          </div>
          <h1 className="mt-1 font-serif text-4xl font-bold text-zinc-100">
            Your Fictional Worlds
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCloneStarterWorld}
            disabled={cloningTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition cursor-pointer"
          >
            {cloningTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Clone Starter Universe
          </button>
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            <Terminal className="h-3.5 w-3.5" />
            Open Demo World
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Create New World */}
      <form
        onSubmit={handleCreateWorld}
        className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 grid gap-4 md:grid-cols-[1fr_1fr_110px_auto] md:items-end"
      >
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            New World Name
          </label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g., The Obsidian Archipelago"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Tagline
          </label>
          <input
            type="text"
            value={newTagline}
            onChange={(e) => setNewTagline(e.target.value)}
            placeholder="A world of storm-forged islands..."
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Era Label
          </label>
          <input
            type="text"
            value={newEra}
            onChange={(e) => setNewEra(e.target.value)}
            placeholder="Year"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={creatingWorld}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
        >
          {creatingWorld ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Create World
        </button>
      </form>

      {/* World List */}
      {worlds.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 p-10 text-center space-y-4">
          <p className="text-sm text-zinc-400">
            You haven&apos;t created a personal world yet. Start blank above, or clone the
            pre-seeded <strong className="text-zinc-200">The Shattered Reach</strong> universe
            (3 factions, 5 locations, 8 characters, 7 relationships, 6 events) into your own
            private RLS-protected studio!
          </p>
          <button
            type="button"
            onClick={handleCloneStarterWorld}
            disabled={cloningTemplate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 transition cursor-pointer"
          >
            {cloningTemplate ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            Clone &ldquo;The Shattered Reach&rdquo; into My Private Studio
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {worlds.map((world) => (
            <div
              key={world.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-zinc-500">/{world.slug}</span>
                  {world.is_published ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Eye className="h-3 w-3" /> Published Wiki
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-purple-300">
                      <EyeOff className="h-3 w-3" /> Private Draft
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-2xl font-semibold text-zinc-100">
                  {world.name}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">{world.summary}</p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/worlds/${world.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  Open Studio
                </Link>
                {world.is_published && (
                  <Link
                    href={`/world/${world.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:text-zinc-100"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Public Wiki
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
