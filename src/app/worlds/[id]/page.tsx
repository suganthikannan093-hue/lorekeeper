"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  GitBranch,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import { getBrowserBackend } from "@/lib/amplify";
import { fetchWorldBundleById } from "@/lib/world-data";
import type { WorldBundle } from "@/lib/types";
import { WorldWorkspace } from "@/components/WorldWorkspace";

type QuickAddTab = "character" | "location" | "faction" | "relationship";

export default function CreatorWorldPage() {
  const params = useParams<{ id: string }>();
  const worldId = params?.id;

  const [bundle, setBundle] = useState<WorldBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickTab, setQuickTab] = useState<QuickAddTab>("character");
  const [savingEntity, setSavingEntity] = useState(false);

  // Character form
  const [charName, setCharName] = useState("");
  const [charTitle, setCharTitle] = useState("");
  const [charFactionId, setCharFactionId] = useState("");
  const [charBirth, setCharBirth] = useState("350");
  const [charDeath, setCharDeath] = useState("");
  const [charTraits, setCharTraits] = useState("");

  // Location form
  const [locName, setLocName] = useState("");
  const [locRegion, setLocRegion] = useState("");
  const [locFactionId, setLocFactionId] = useState("");
  const [locDestroyed, setLocDestroyed] = useState("");
  const [locDesc, setLocDesc] = useState("");

  // Faction form
  const [facName, setFacName] = useState("");
  const [facMotto, setFacMotto] = useState("");
  const [facColor, setFacColor] = useState("#f59e0b");
  const [facFounded, setFacFounded] = useState("300");
  const [facDesc, setFacDesc] = useState("");

  // Relationship form
  const [relSourceId, setRelSourceId] = useState("");
  const [relTargetId, setRelTargetId] = useState("");
  const [relType, setRelType] = useState("Sworn Ally");
  const [relNotes, setRelNotes] = useState("");

  const loadWorld = useCallback(async () => {
    if (!worldId) return;
    setLoading(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const loaded = await fetchWorldBundleById(backend, worldId);
      if (!loaded) {
        setError("World not found or you do not have access under RLS.");
      } else {
        setBundle(loaded);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [worldId]);

  useEffect(() => {
    if (!worldId) return;
    let cancelled = false;
    const backend = getBrowserBackend();
    fetchWorldBundleById(backend, worldId)
      .then((loaded) => {
        if (cancelled) return;
        if (!loaded) {
          setError("World not found or you do not have access under RLS.");
        } else {
          setBundle(loaded);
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
  }, [worldId]);

  async function handleToggleWorldPublish() {
    if (!bundle) return;
    const backend = getBrowserBackend();
    const { error: updErr } = await backend
      .from("worlds")
      .update({ is_published: !bundle.world.is_published })
      .eq("id", bundle.world.id);
    if (!updErr) {
      await loadWorld();
    }
  }

  async function handleAddCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!bundle || !charName.trim()) return;
    setSavingEntity(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const { error: insErr } = await backend.from("characters").insert({
        world_id: bundle.world.id,
        faction_id: charFactionId || null,
        name: charName.trim(),
        title: charTitle.trim(),
        birth_year: charBirth ? Number.parseInt(charBirth, 10) : null,
        death_year: charDeath ? Number.parseInt(charDeath, 10) : null,
        status: charDeath ? "Deceased" : "Alive",
        traits: charTraits.trim(),
        bio: charTraits.trim(),
        is_published: true,
      });
      if (insErr) throw new Error(insErr.message);
      setCharName("");
      setCharTitle("");
      setCharDeath("");
      setCharTraits("");
      await loadWorld();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingEntity(false);
    }
  }

  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!bundle || !locName.trim()) return;
    setSavingEntity(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const destroyedNum = locDestroyed ? Number.parseInt(locDestroyed, 10) : null;
      const { error: insErr } = await backend.from("locations").insert({
        world_id: bundle.world.id,
        controlling_faction_id: locFactionId || null,
        name: locName.trim(),
        region: locRegion.trim() || "Frontier",
        status: destroyedNum ? "Ruined" : "Active",
        destroyed_year: destroyedNum,
        description: locDesc.trim(),
        is_published: true,
      });
      if (insErr) throw new Error(insErr.message);
      setLocName("");
      setLocRegion("");
      setLocDestroyed("");
      setLocDesc("");
      await loadWorld();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingEntity(false);
    }
  }

  async function handleAddFaction(e: React.FormEvent) {
    e.preventDefault();
    if (!bundle || !facName.trim()) return;
    setSavingEntity(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const { error: insErr } = await backend.from("factions").insert({
        world_id: bundle.world.id,
        name: facName.trim(),
        motto: facMotto.trim(),
        color: facColor || "#f59e0b",
        founded_year: facFounded ? Number.parseInt(facFounded, 10) : null,
        description: facDesc.trim(),
        is_published: true,
      });
      if (insErr) throw new Error(insErr.message);
      setFacName("");
      setFacMotto("");
      setFacDesc("");
      await loadWorld();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingEntity(false);
    }
  }

  async function handleAddRelationship(e: React.FormEvent) {
    e.preventDefault();
    if (!bundle || !relSourceId || !relTargetId) return;
    if (relSourceId === relTargetId) {
      setError("Choose two different characters for a relationship.");
      return;
    }
    setSavingEntity(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const { error: insErr } = await backend
        .from("character_relationships")
        .insert({
          world_id: bundle.world.id,
          source_character_id: relSourceId,
          target_character_id: relTargetId,
          relation_type: relType.trim() || "Ally",
          notes: relNotes.trim(),
          is_published: true,
        });
      if (insErr) throw new Error(insErr.message);
      setRelNotes("");
      await loadWorld();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingEntity(false);
    }
  }

  async function handleTogglePublishEvent(
    eventId: string,
    nextPublished: boolean
  ) {
    const backend = getBrowserBackend();
    await backend
      .from("events")
      .update({ is_published: nextPublished })
      .eq("id", eventId);
    await loadWorld();
  }

  async function handleCreateCreatorEvent(payload: {
    title: string;
    year: number;
    category: string;
    location_id: string | null;
    summary: string;
    is_flashback: boolean;
    is_published: boolean;
    participant_ids: string[];
  }): Promise<WorldBundle | null> {
    if (!bundle) return null;
    const backend = getBrowserBackend();
    const { data: created, error: insErr } = await backend
      .from("events")
      .insert({
        world_id: bundle.world.id,
        location_id: payload.location_id,
        title: payload.title,
        year: payload.year,
        category: payload.category,
        summary: payload.summary,
        is_flashback: payload.is_flashback,
        is_published: payload.is_published,
      })
      .select()
      .single();

    if (insErr || !created) {
      throw new Error(insErr?.message || "Failed creating event");
    }

    if (payload.participant_ids.length > 0) {
      await backend.from("event_participants").insert(
        payload.participant_ids.map((characterId) => ({
          world_id: bundle.world.id,
          event_id: created.id,
          character_id: characterId,
          role: "Participant",
        }))
      );
    }

    const refreshed = await fetchWorldBundleById(backend, bundle.world.id);
    if (refreshed) setBundle(refreshed);
    return refreshed;
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl items-center justify-center py-24 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading world...
      </div>
    );
  }

  if (error && !bundle) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
          {error || "World not found."}
          <div className="mt-4">
            <Link href="/dashboard" className="text-amber-300 underline">
              Back to Creator Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!bundle) return null;

  return (
    <div>
      {/* Creator Controls Strip */}
      <div className="border-b border-zinc-800 bg-zinc-950/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 text-xs">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Worlds
          </Link>

          <button
            type="button"
            onClick={handleToggleWorldPublish}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-200 hover:border-amber-500/40 cursor-pointer"
          >
            {bundle.world.is_published ? (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                Public Wiki Live (Click to Make Private)
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5 text-purple-400" />
                Private Draft World (Click to Publish Wiki)
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4-Tab Quick-Add Relational Entity Studio */}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "character", label: "Add Character", icon: Users },
                  { id: "location", label: "Add Location", icon: MapPin },
                  { id: "faction", label: "Add Faction", icon: GitBranch },
                  { id: "relationship", label: "Add Relationship", icon: Link2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setQuickTab(id);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    quickTab === id
                      ? "bg-amber-500/20 text-amber-200 border border-amber-500/40"
                      : "bg-zinc-950/60 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              Writes directly to PostgreSQL 17 under your RLS session
            </span>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {quickTab === "character" && (
            <form
              onSubmit={handleAddCharacter}
              className="grid gap-3 md:grid-cols-[1fr_1fr_140px_80px_80px_1fr_auto] md:items-end"
            >
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Character Name
                </label>
                <input
                  type="text"
                  required
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  placeholder="Captain Rowan"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Title</label>
                <input
                  type="text"
                  value={charTitle}
                  onChange={(e) => setCharTitle(e.target.value)}
                  placeholder="Skyship Navigator"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Faction</label>
                <select
                  value={charFactionId}
                  onChange={(e) => setCharFactionId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Independent</option>
                  {bundle.factions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Birth Yr</label>
                <input
                  type="number"
                  value={charBirth}
                  onChange={(e) => setCharBirth(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Death Yr</label>
                <input
                  type="number"
                  value={charDeath}
                  onChange={(e) => setCharDeath(e.target.value)}
                  placeholder="Alive"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Traits / Oaths
                </label>
                <input
                  type="text"
                  value={charTraits}
                  onChange={(e) => setCharTraits(e.target.value)}
                  placeholder="Sworn pacifist, loyal to..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingEntity}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition cursor-pointer"
              >
                {savingEntity ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add
              </button>
            </form>
          )}

          {quickTab === "location" && (
            <form
              onSubmit={handleAddLocation}
              className="grid gap-3 md:grid-cols-[1fr_140px_140px_95px_1fr_auto] md:items-end"
            >
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Location Name
                </label>
                <input
                  type="text"
                  required
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="e.g., Obsidian Spire"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Region</label>
                <input
                  type="text"
                  value={locRegion}
                  onChange={(e) => setLocRegion(e.target.value)}
                  placeholder="Northern Reach"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Held By Faction
                </label>
                <select
                  value={locFactionId}
                  onChange={(e) => setLocFactionId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Unclaimed</option>
                  {bundle.factions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Destroyed Yr
                </label>
                <input
                  type="number"
                  value={locDestroyed}
                  onChange={(e) => setLocDestroyed(e.target.value)}
                  placeholder="Intact"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={locDesc}
                  onChange={(e) => setLocDesc(e.target.value)}
                  placeholder="Fortress carved from volcanic glass..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingEntity}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition cursor-pointer"
              >
                {savingEntity ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add
              </button>
            </form>
          )}

          {quickTab === "faction" && (
            <form
              onSubmit={handleAddFaction}
              className="grid gap-3 md:grid-cols-[1fr_1fr_90px_70px_1fr_auto] md:items-end"
            >
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Faction Name
                </label>
                <input
                  type="text"
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="e.g., Silver Order"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Motto</label>
                <input
                  type="text"
                  value={facMotto}
                  onChange={(e) => setFacMotto(e.target.value)}
                  placeholder="Through ash, endurance."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Founded Yr
                </label>
                <input
                  type="number"
                  value={facFounded}
                  onChange={(e) => setFacFounded(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Color</label>
                <input
                  type="color"
                  value={facColor}
                  onChange={(e) => setFacColor(e.target.value)}
                  className="h-[30px] w-full rounded-lg border border-zinc-700 bg-zinc-950 p-0.5 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={facDesc}
                  onChange={(e) => setFacDesc(e.target.value)}
                  placeholder="Ideology, vows, or territory..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingEntity}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition cursor-pointer"
              >
                {savingEntity ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add
              </button>
            </form>
          )}

          {quickTab === "relationship" && (
            <form
              onSubmit={handleAddRelationship}
              className="grid gap-3 md:grid-cols-[1fr_1fr_140px_1fr_auto] md:items-end"
            >
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Source Character
                </label>
                <select
                  required
                  value={relSourceId}
                  onChange={(e) => setRelSourceId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Select character...</option>
                  {bundle.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Target Character
                </label>
                <select
                  required
                  value={relTargetId}
                  onChange={(e) => setRelTargetId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Select character...</option>
                  {bundle.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Relation Type
                </label>
                <input
                  type="text"
                  required
                  value={relType}
                  onChange={(e) => setRelType(e.target.value)}
                  placeholder="Bitter Rival / Sworn Ally"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Canon Notes
                </label>
                <input
                  type="text"
                  value={relNotes}
                  onChange={(e) => setRelNotes(e.target.value)}
                  placeholder="Swore vengeance after the siege..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={savingEntity || bundle.characters.length < 2}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition cursor-pointer"
              >
                {savingEntity ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Link
              </button>
            </form>
          )}
        </div>
      </div>

      <WorldWorkspace
        key={
          bundle.world.id +
          bundle.events.length +
          bundle.characters.length +
          bundle.locations.length +
          bundle.factions.length +
          bundle.relationships.length
        }
        initialBundle={bundle}
        mode="creator"
        onTogglePublishEvent={handleTogglePublishEvent}
        onCreateCreatorEvent={handleCreateCreatorEvent}
      />
    </div>
  );
}
