"use client";

import { useMemo, useState } from "react";
import type { Character, CharacterRelationship, Faction } from "@/lib/types";

interface WorldGraphProps {
  characters: Character[];
  factions: Faction[];
  relationships: CharacterRelationship[];
  eraLabel: string;
}

export function WorldGraph({
  characters,
  factions,
  relationships,
  eraLabel,
}: WorldGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    characters[0]?.id ?? null
  );

  const factionMap = useMemo(
    () => new Map(factions.map((f) => [f.id, f])),
    [factions]
  );

  const nodes = useMemo(() => {
    const cx = 360;
    const cy = 220;
    const rx = 255;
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
      };
    });
  }, [characters, factionMap]);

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
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="rounded-xl border border-zinc-800 bg-[#0d1017] p-4 overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            PostgreSQL Relational Entity Graph ({characters.length} characters ·{" "}
            {relationships.length} edges)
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
          viewBox="0 0 720 440"
          className="h-[400px] w-full min-w-[540px] select-none"
          role="img"
          aria-label="Character relationship graph"
        >
          {/* Edges */}
          {relationships.map((rel) => {
            const src = nodeById.get(rel.source_character_id);
            const dst = nodeById.get(rel.target_character_id);
            if (!src || !dst) return null;
            const highlighted =
              selectedId === rel.source_character_id ||
              selectedId === rel.target_character_id;
            const mx = (src.x + dst.x) / 2;
            const my = (src.y + dst.y) / 2;
            return (
              <g key={rel.id}>
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={dst.x}
                  y2={dst.y}
                  stroke={highlighted ? "#f59e0b" : "#3f3f46"}
                  strokeWidth={highlighted ? 2.2 : 1.2}
                  strokeDasharray={
                    rel.relation_type.toLowerCase().includes("secret") ||
                    rel.relation_type.toLowerCase().includes("informant")
                      ? "5 4"
                      : undefined
                  }
                  opacity={selectedId ? (highlighted ? 0.95 : 0.28) : 0.7}
                />
                <rect
                  x={mx - 38}
                  y={my - 9}
                  width={76}
                  height={18}
                  rx={4}
                  fill="#0a0c10"
                  stroke={highlighted ? "#f59e0b" : "#27272a"}
                  strokeWidth={1}
                  opacity={selectedId ? (highlighted ? 1 : 0.35) : 0.85}
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  className="fill-zinc-300 text-[9px] font-mono"
                  opacity={selectedId ? (highlighted ? 1 : 0.35) : 0.9}
                >
                  {rel.relation_type}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedId === node.character.id;
            const isDeceased = node.character.death_year !== null;
            return (
              <g
                key={node.character.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setSelectedId(node.character.id)}
                className="cursor-pointer"
              >
                <circle
                  r={isSelected ? 26 : 21}
                  fill="#111520"
                  stroke={node.color}
                  strokeWidth={isSelected ? 3.5 : 2}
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
                  className="fill-zinc-200 text-[11px] font-medium"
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
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setSelectedId(otherId)}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950/50 p-2.5 text-left hover:border-amber-500/40 transition"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">
                          {other?.name ?? "Unknown"}
                        </span>
                        <span className="font-mono text-[10px] text-amber-400">
                          {edge.relation_type}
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
