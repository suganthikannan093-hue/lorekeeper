"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import type {
  CanonCheck,
  Character,
  CharacterRelationship,
  EventParticipant,
  Faction,
} from "@/lib/types";

interface WorldGraphProps {
  characters: Character[];
  factions: Faction[];
  relationships: CharacterRelationship[];
  eraLabel: string;
  openChecks?: CanonCheck[];
  participants?: EventParticipant[];
  onInspectConflicts?: () => void;
}

export function WorldGraph({
  characters,
  factions,
  relationships,
  eraLabel,
  openChecks = [],
  participants = [],
  onInspectConflicts,
}: WorldGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    characters[0]?.id ?? null
  );

  const factionMap = useMemo(
    () => new Map(factions.map((f) => [f.id, f])),
    [factions]
  );

  // Map every character involved in any open contradiction (directly or via event participation)
  const { conflictsByCharId, conflictEdgeIds } = useMemo(() => {
    const byChar = new Map<string, CanonCheck[]>();
    const pushConflict = (charId: string, check: CanonCheck) => {
      const existing = byChar.get(charId) ?? [];
      if (!existing.some((item) => item.id === check.id)) {
        byChar.set(charId, [...existing, check]);
      }
    };

    const eventCharIds = new Map<string, Set<string>>();
    for (const p of participants) {
      const set = eventCharIds.get(p.event_id) ?? new Set<string>();
      set.add(p.character_id);
      eventCharIds.set(p.event_id, set);
    }

    const activeConflictEvents = new Set<string>();
    for (const check of openChecks) {
      if (check.character_id) {
        pushConflict(check.character_id, check);
      }
      if (check.event_id) {
        activeConflictEvents.add(check.event_id);
        const charsInEvent = eventCharIds.get(check.event_id);
        if (charsInEvent) {
          for (const cid of charsInEvent) {
            pushConflict(cid, check);
          }
        }
      }
    }

    const edgeSet = new Set<string>();
    for (const rel of relationships) {
      const srcConflicts = byChar.get(rel.source_character_id) ?? [];
      const dstConflicts = byChar.get(rel.target_character_id) ?? [];
      const sharedConflict = srcConflicts.some((sc) =>
        dstConflicts.some((dc) => dc.id === sc.id)
      );
      const isRelConflict =
        srcConflicts.some((c) => c.contradiction_type === "relationship_conflict") ||
        dstConflicts.some((c) => c.contradiction_type === "relationship_conflict");

      if (sharedConflict || (isRelConflict && srcConflicts.length > 0 && dstConflicts.length > 0)) {
        edgeSet.add(rel.id);
      } else {
        // Also flag edge if both characters co-appear in an event that has open conflicts
        for (const evId of activeConflictEvents) {
          const charsInEvent = eventCharIds.get(evId);
          if (
            charsInEvent?.has(rel.source_character_id) &&
            charsInEvent?.has(rel.target_character_id)
          ) {
            edgeSet.add(rel.id);
            break;
          }
        }
      }
    }

    return { conflictsByCharId: byChar, conflictEdgeIds: edgeSet };
  }, [openChecks, participants, relationships]);

  const nodes = useMemo(() => {
    // Layout lives in a 960×470 viewBox with generous side margins so the longest
    // character labels on the left/right nodes stay inside the panel at any width.
    const cx = 480;
    const cy = 225;
    const rx = 290;
    const ry = 155;
    const count = Math.max(characters.length, 1);
    return characters.map((c, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const faction = c.faction_id ? factionMap.get(c.faction_id) : undefined;
      return {
        character: c,
        faction,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        color: faction?.color ?? "#a1a1aa",
        conflicts: conflictsByCharId.get(c.id) ?? [],
      };
    });
  }, [characters, factionMap, conflictsByCharId]);

  const nodeById = useMemo(
    () => new Map(nodes.map((n) => [n.character.id, n])),
    [nodes]
  );

  const selectedNode = selectedId ? nodeById.get(selectedId) : null;
  const selectedEdges = useMemo(() => {
    if (!selectedId) return [];
    return relationships.filter(
      (r) =>
        r.source_character_id === selectedId ||
        r.target_character_id === selectedId
    );
  }, [relationships, selectedId]);

  if (characters.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
        Add characters and relationships to visualize your world&apos;s relational graph.
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 rounded-xl border border-zinc-800 bg-[#0d1017] p-4 overflow-hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              PostgreSQL Relational Entity Graph ({characters.length} characters ·{" "}
              {relationships.length} edges)
            </span>
            {openChecks.length > 0 && (
              <button
                type="button"
                onClick={onInspectConflicts}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-mono text-red-300 hover:bg-red-500/25 transition cursor-pointer"
              >
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                {openChecks.length} Active Canon Conflict
                {openChecks.length === 1 ? "" : "s"}
                {onInspectConflicts && <ArrowRight className="h-3 w-3" />}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {factions.map((f) => (
              <div key={f.id} className="flex items-center gap-1.5 text-xs text-zinc-300">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: f.color }}
                />
                {f.name}
              </div>
            ))}
          </div>
        </div>

        <svg
          viewBox="0 0 960 470"
          className="mx-auto block h-auto w-full max-w-[960px] select-none"
          role="img"
          aria-label="Character relationship graph"
        >
          {/* Edges */}
          {relationships.map((rel) => {
            const src = nodeById.get(rel.source_character_id);
            const dst = nodeById.get(rel.target_character_id);
            if (!src || !dst) return null;
            const isConflictEdge = conflictEdgeIds.has(rel.id);
            const highlighted =
              selectedId === rel.source_character_id ||
              selectedId === rel.target_character_id;
            const mx = (src.x + dst.x) / 2;
            const my = (src.y + dst.y) / 2;
            const strokeColor = isConflictEdge
              ? "#ef4444"
              : highlighted
                ? "#f59e0b"
                : "#3f3f46";

            return (
              <g key={rel.id}>
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={dst.x}
                  y2={dst.y}
                  stroke={strokeColor}
                  strokeWidth={isConflictEdge ? 2.8 : highlighted ? 2.2 : 1.2}
                  strokeDasharray={
                    isConflictEdge
                      ? "6 4"
                      : rel.relation_type.toLowerCase().includes("secret") ||
                          rel.relation_type.toLowerCase().includes("informant")
                        ? "5 4"
                        : undefined
                  }
                  opacity={
                    isConflictEdge
                      ? 0.95
                      : selectedId
                        ? highlighted
                          ? 0.95
                          : 0.28
                        : 0.7
                  }
                />
                <rect
                  x={mx - 40}
                  y={my - 9}
                  width={80}
                  height={18}
                  rx={4}
                  fill={isConflictEdge ? "#2a0a0d" : "#0a0c10"}
                  stroke={strokeColor}
                  strokeWidth={1}
                  opacity={isConflictEdge ? 1 : selectedId ? (highlighted ? 1 : 0.35) : 0.85}
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  className={
                    isConflictEdge
                      ? "fill-red-200 text-[9px] font-mono font-semibold"
                      : "fill-zinc-300 text-[9px] font-mono"
                  }
                  opacity={isConflictEdge ? 1 : selectedId ? (highlighted ? 1 : 0.35) : 0.9}
                >
                  {isConflictEdge ? `⚠ ${rel.relation_type}` : rel.relation_type}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedId === node.character.id;
            const isDeceased = node.character.death_year !== null;
            const hasConflict = node.conflicts.length > 0;
            return (
              <g
                key={node.character.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setSelectedId(node.character.id)}
                className="cursor-pointer"
              >
                {hasConflict && (
                  <circle
                    r={isSelected ? 34 : 30}
                    fill="rgba(239, 68, 68, 0.14)"
                    stroke="#ef4444"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                  >
                    <animate
                      attributeName="r"
                      values={isSelected ? "30;37;30" : "25;32;25"}
                      dur="2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.9;0.25;0.9"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                <circle
                  r={isSelected ? 26 : 21}
                  fill={hasConflict ? "#220a0d" : "#111520"}
                  stroke={hasConflict ? "#ef4444" : node.color}
                  strokeWidth={isSelected ? 3.5 : hasConflict ? 2.6 : 2}
                />
                {isDeceased && (
                  <circle
                    r={6}
                    cx={16}
                    cy={-16}
                    fill="#ef4444"
                    stroke="#0a0c10"
                    strokeWidth={2}
                  />
                )}
                {hasConflict && (
                  <g transform="translate(-16, -16)">
                    <circle r={7.5} fill="#dc2626" stroke="#0a0c10" strokeWidth={2} />
                    <text
                      y={3}
                      textAnchor="middle"
                      className="fill-white text-[9px] font-bold"
                    >
                      !
                    </text>
                  </g>
                )}
                <text
                  y={4}
                  textAnchor="middle"
                  className="fill-zinc-100 text-[10px] font-semibold"
                >
                  {node.character.name
                    .split(" ")
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")}
                </text>
                <text
                  y={38}
                  textAnchor="middle"
                  className={
                    hasConflict
                      ? "fill-red-200 text-[11px] font-semibold"
                      : "fill-zinc-200 text-[11px] font-medium"
                  }
                >
                  {node.character.name}
                </text>
                <text
                  y={50}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[9px] font-mono"
                >
                  {node.character.birth_year ?? "?"}–
                  {node.character.death_year
                    ? `${node.character.death_year} ${eraLabel} ✝`
                    : "Alive"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inspector Panel */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 flex flex-col gap-4">
        {selectedNode ? (
          <>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: `${selectedNode.color}20`,
                    color: selectedNode.color,
                    border: `1px solid ${selectedNode.color}55`,
                  }}
                >
                  {selectedNode.faction?.name ?? "Unaffiliated"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-mono ${
                    selectedNode.character.death_year
                      ? "bg-red-500/15 text-red-300 border border-red-500/30"
                      : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  }`}
                >
                  {selectedNode.character.death_year
                    ? `Died ${eraLabel} ${selectedNode.character.death_year}`
                    : "Alive"}
                </span>
              </div>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-zinc-100">
                {selectedNode.character.name}
              </h3>
              <p className="text-xs text-amber-300/90">
                {selectedNode.character.title}
              </p>
            </div>

            {selectedNode.conflicts.length > 0 && (
              <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-red-300">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                    {selectedNode.conflicts.length} Active Conflict
                    {selectedNode.conflicts.length === 1 ? "" : "s"}
                  </span>
                  {onInspectConflicts && (
                    <button
                      type="button"
                      onClick={onInspectConflicts}
                      className="text-[11px] font-medium text-amber-300 hover:underline cursor-pointer"
                    >
                      Fix in Linter →
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {selectedNode.conflicts.map((conflict) => (
                    <div
                      key={conflict.id}
                      className="rounded-lg bg-zinc-950/70 px-2.5 py-2 border border-red-500/20"
                    >
                      <div className="text-xs font-medium text-red-200">
                        {conflict.title}
                      </div>
                      {conflict.evidence && (
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                          {conflict.evidence}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs text-zinc-300 leading-relaxed">
              {selectedNode.character.bio}
            </div>

            {selectedNode.character.traits && (
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  Traits &amp; Oaths
                </div>
                <p className="mt-1 text-xs text-zinc-300">
                  {selectedNode.character.traits}
                </p>
              </div>
            )}

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
                Connected Relationships ({selectedEdges.length})
              </div>
              <div className="space-y-2">
                {selectedEdges.map((edge) => {
                  const otherId =
                    edge.source_character_id === selectedNode.character.id
                      ? edge.target_character_id
                      : edge.source_character_id;
                  const other = nodeById.get(otherId)?.character;
                  const isEdgeConflict = conflictEdgeIds.has(edge.id);
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setSelectedId(otherId)}
                      className={`w-full rounded-lg border p-2.5 text-left transition cursor-pointer ${
                        isEdgeConflict
                          ? "border-red-500/40 bg-red-950/20 hover:border-red-400"
                          : "border-zinc-800 bg-zinc-950/50 hover:border-amber-500/40"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">
                          {other?.name ?? "Unknown"}
                        </span>
                        <span
                          className={`font-mono text-[10px] ${
                            isEdgeConflict ? "text-red-300" : "text-amber-400"
                          }`}
                        >
                          {isEdgeConflict ? `⚠ ${edge.relation_type}` : edge.relation_type}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {edge.notes}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-zinc-400">Click any node to inspect.</p>
        )}
      </div>
    </div>
  );
}
