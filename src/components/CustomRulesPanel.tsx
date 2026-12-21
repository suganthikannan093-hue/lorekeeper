"use client";

import { useState } from "react";
import { Loader2, Plus, Scale, Trash2, Zap } from "lucide-react";
import { COMMON_EVENT_TAGS } from "@/lib/demo-scenarios";
import type { CanonRule, CanonRuleType, WorldBundle } from "@/lib/types";

interface CustomRulesPanelProps {
  bundle: WorldBundle;
  busyAction: string | null;
  onCreateRule: (input: {
    name: string;
    rule_type: CanonRuleType;
    subject_character_id?: string | null;
    target_location_id?: string | null;
    forbidden_tag?: string | null;
  }) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
}

const RULE_TYPE_LABELS: Record<CanonRuleType, string> = {
  character_forbids_location: "Character cannot enter Location",
  character_forbids_tag: "Character cannot use Action Tag",
  location_forbids_tag: "Location cannot host Action Tag",
};

export function CustomRulesPanel({
  bundle,
  busyAction,
  onCreateRule,
  onDeleteRule,
}: CustomRulesPanelProps) {
  const [ruleType, setRuleType] = useState<CanonRuleType>(
    "character_forbids_location"
  );
  const [charId, setCharId] = useState(
    bundle.characters.find((c) => c.name.includes("Mira"))?.id ??
      bundle.characters[0]?.id ??
      ""
  );
  const [locId, setLocId] = useState(
    bundle.locations.find((l) => l.name.includes("Ashfield"))?.id ??
      bundle.locations[0]?.id ??
      ""
  );
  const [tag, setTag] = useState("artillery");
  const [customName, setCustomName] = useState("");

  const rules: CanonRule[] = bundle.canonRules ?? [];

  const mira = bundle.characters.find((c) => c.name.includes("Mira"));
  const ashfield = bundle.locations.find((l) => l.name.includes("Ashfield"));

  async function handlePresetMiraAshfield() {
    if (!mira || !ashfield) return;
    await onCreateRule({
      name: `${mira.name} cannot enter ${ashfield.name}`,
      rule_type: "character_forbids_location",
      subject_character_id: mira.id,
      target_location_id: ashfield.id,
      forbidden_tag: null,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const charName =
      bundle.characters.find((c) => c.id === charId)?.name ?? "Character";
    const locName =
      bundle.locations.find((l) => l.id === locId)?.name ?? "Location";
    const cleanTag = tag.trim().toLowerCase();

    let generatedName = customName.trim();
    if (!generatedName) {
      if (ruleType === "character_forbids_location") {
        generatedName = `${charName} cannot enter ${locName}`;
      } else if (ruleType === "character_forbids_tag") {
        generatedName = `${charName} cannot use #${cleanTag}`;
      } else {
        generatedName = `${locName} forbids #${cleanTag}`;
      }
    }

    await onCreateRule({
      name: generatedName,
      rule_type: ruleType,
      subject_character_id:
        ruleType === "location_forbids_tag" ? null : charId || null,
      target_location_id:
        ruleType === "character_forbids_tag" ? null : locId || null,
      forbidden_tag:
        ruleType === "character_forbids_location" ? null : cleanTag || null,
    });
    setCustomName("");
  }

  const isCreating = busyAction === "create-rule";

  return (
    <div className="rounded-lg border border-white/[0.08] bg-[#0c0f14] p-4 space-y-3.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-300/90">
            <Scale className="h-3.5 w-3.5" />
            Author-Defined Rules · CANON-CUSTOM
          </div>
          <p className="text-xs text-stone-400">
            Define custom world constraints in{" "}
            <code className="font-mono text-stone-300">public.canon_rules</code> —
            compiled inside PostgreSQL 17 alongside the 5 built-in rules.
          </p>
        </div>

        {mira && ashfield && (
          <button
            type="button"
            onClick={handlePresetMiraAshfield}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition cursor-pointer"
          >
            {isCreating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-amber-400" />
            )}
            1-Click Rule: Elder Mira cannot enter Ashfield
          </button>
        )}
      </div>

      {/* Create Custom Rule Form */}
      <form
        onSubmit={handleSubmit}
        className="grid gap-2.5 sm:grid-cols-12 items-end"
      >
        <div className="sm:col-span-3">
          <label
            htmlFor="custom-rule-template"
            className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-400"
          >
            Rule Template
          </label>
          <select
            id="custom-rule-template"
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value as CanonRuleType)}
            className="w-full rounded-lg border border-white/[0.1] bg-[#080a0e] px-2.5 py-1.5 text-xs text-stone-100 focus:border-amber-500/60 focus:outline-none"
          >
            {Object.entries(RULE_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {ruleType !== "location_forbids_tag" && (
          <div className="sm:col-span-3">
            <label
              htmlFor="custom-rule-character"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-400"
            >
              Character
            </label>
            <select
              id="custom-rule-character"
              value={charId}
              onChange={(e) => setCharId(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#080a0e] px-2.5 py-1.5 text-xs text-stone-100 focus:border-amber-500/60 focus:outline-none"
            >
              {bundle.characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {ruleType !== "character_forbids_tag" && (
          <div className="sm:col-span-3">
            <label
              htmlFor="custom-rule-location"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-400"
            >
              Location
            </label>
            <select
              id="custom-rule-location"
              value={locId}
              onChange={(e) => setLocId(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#080a0e] px-2.5 py-1.5 text-xs text-stone-100 focus:border-amber-500/60 focus:outline-none"
            >
              {bundle.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {ruleType !== "character_forbids_location" && (
          <div className="sm:col-span-3">
            <label
              htmlFor="custom-rule-tag"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-400"
            >
              Forbidden Action Tag
            </label>
            <select
              id="custom-rule-tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#080a0e] px-2.5 py-1.5 text-xs text-stone-100 focus:border-amber-500/60 focus:outline-none"
            >
              {COMMON_EVENT_TAGS.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="sm:col-span-2">
          <label
            htmlFor="custom-rule-name"
            className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-stone-400"
          >
            Rule Name (optional)
          </label>
          <input
            id="custom-rule-name"
            type="text"
            maxLength={120}
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Auto-named if blank"
            className="w-full rounded-lg border border-white/[0.1] bg-[#080a0e] px-2.5 py-1.5 text-xs text-stone-100 placeholder:text-stone-600 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-1 flex justify-end">
          <button
            type="submit"
            disabled={busyAction !== null}
            className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-300 disabled:opacity-50 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </form>

      {/* Active Custom Rules */}
      {rules.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
          <div className="font-mono text-[10px] uppercase tracking-wider text-stone-500 tabular-nums">
            Active Custom Rules ({rules.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {rules.map((r) => (
              <div
                key={r.id}
                className="inline-flex items-center gap-2 rounded-md border border-amber-500/25 bg-amber-500/[0.06] px-2.5 py-1 text-xs text-stone-200"
              >
                <span className="font-mono text-[10px] font-semibold text-amber-300">
                  CANON-CUSTOM
                </span>
                <span>{r.name}</span>
                <button
                  type="button"
                  onClick={() => onDeleteRule(r.id)}
                  disabled={busyAction !== null}
                  title="Remove custom rule"
                  className="text-stone-500 hover:text-red-300 transition cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
