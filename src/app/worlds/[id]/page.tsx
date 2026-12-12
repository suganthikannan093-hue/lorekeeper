"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Loader2, Plus } from "lucide-react";
import { getBrowserBackend } from "@/lib/amplify";
import { fetchWorldBundleById } from "@/lib/world-data";
import type { WorldBundle } from "@/lib/types";
import { WorldWorkspace } from "@/components/WorldWorkspace";

export default function CreatorWorldPage() {
  const params = useParams<{ id: string }>();
  const worldId = params?.id;

  const [bundle, setBundle] = useState<WorldBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick-add character state
  const [charName, setCharName] = useState("");
  const [charTitle, setCharTitle] = useState("");
  const [charBirth, setCharBirth] = useState("350");
  const [charDeath, setCharDeath] = useState("");
  const [charTraits, setCharTraits] = useState("");
  const [addingChar, setAddingChar] = useState(false);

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
    setAddingChar(true);
    try {
      const backend = getBrowserBackend();
      const { error: insErr } = await backend.from("characters").insert({
        world_id: bundle.world.id,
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
      setAddingChar(false);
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

  if (error || !bundle) {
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

      {/* Quick Add Character Bar */}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <form
          onSubmit={handleAddCharacter}
          className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 grid gap-3 md:grid-cols-[1fr_1fr_90px_90px_1fr_auto] md:items-end"
        >
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Add Character Name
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
            <label className="block text-[11px] text-zinc-400 mb-1">Birth Yr</label>
            <input
              type="number"
              value={charBirth}
              onChange={(e) => setCharBirth(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Death Yr</label>
            <input
              type="number"
              value={charDeath}
              onChange={(e) => setCharDeath(e.target.value)}
              placeholder="Alive"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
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
            disabled={addingChar}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition cursor-pointer"
          >
            {addingChar ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Add Character
          </button>
        </form>
      </div>

      <WorldWorkspace
        key={bundle.world.id + bundle.events.length + bundle.characters.length}
        initialBundle={bundle}
        mode="creator"
        onTogglePublishEvent={handleTogglePublishEvent}
        onCreateCreatorEvent={handleCreateCreatorEvent}
      />
    </div>
  );
}
