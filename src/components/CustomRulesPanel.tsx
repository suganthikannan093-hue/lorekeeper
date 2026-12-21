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
    <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/15 p-4 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-indigo-300">
            <Scale className="h-3.5 w-3.5" />
            Author-Defined Canon Rules (CANON-CUSTOM · Compiled in PostgreSQL 17)
          </div>
          <p className="text-xs text-zinc-400">
            Add your own world-specific constraints—stored relationally in{" "}
            <code className="text-indigo-200">public.canon_rules</code> and checked
            alongside the 5 built-in SQL rules.
          </p>
        </div>

        {mira && ashfield && (
          <button
            type="button"
            onClick={handlePresetMiraAshfield}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-indigo-100 hover:bg-indigo-500/30 disabled:opacity-50 transition cursor-pointer"
          >
            {isCreating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-indigo-300" />
            )}
            1-Click Rule: &ldquo;Elder Mira cannot enter Ashfield&rdquo;
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid gap-2.5 sm:grid-cols-12 items-end">
        <div className="sm:col-span-3 space-y-1">
          <label
            htmlFor="custom-rule-template"
            className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400"
          >
            Rule Template
          </label>
          <select
            id="custom-rule-template"
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value as CanonRuleType)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
          >
            {(Object.keys(RULE_TYPE_LABELS) as CanonRuleType[]).map((k) => (
              <option key={k} value={k}>
                {RULE_TYPE_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {ruleType !== "location_forbids_tag" && (
          <div className="sm:col-span-2 space-y-1">
            <label
              htmlFor="custom-rule-character"
              className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400"
            >
              Character
            </label>
            <select
              id="custom-rule-character"
              value={charId}
              onChange={(e) => setCharId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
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
          <div className="sm:col-span-2 space-y-1">
            <label
              htmlFor="custom-rule-location"
              className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400"
            >
              Target Location
            </label>
            <select
              id="custom-rule-location"
              value={locId}
              onChange={(e) => setLocId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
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
          <div className="sm:col-span-2 space-y-1">
            <label
              htmlFor="custom-rule-tag"
              className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400"
            >
              Forbidden Action Tag
            </label>
            <input
              id="custom-rule-tag"
              type="text"
              list="canon-rule-tags"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="e.g. artillery"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        )}
        <datalist id="canon-rule-tags">
          {COMMON_EVENT_TAGS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>

        <div className="sm:col-span-3 space-y-1">
          <label
            htmlFor="custom-rule-name"
            className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400"
          >
            Rule Name
          </label>
          <input
            id="custom-rule-name"
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Optional label (auto-named if blank)"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={busyAction !== null}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50 transition cursor-pointer"
        >
          {isCreating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          Add Rule
        </button>
      </form>

      {rules.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {rules.map((r) => (
            <span
              key={r.id}
              className="inline-flex items-center gap-2 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-xs text-indigo-100"
            >
              <span className="font-mono text-[10px] text-indigo-300">
                CANON-CUSTOM
              </span>
              <span>{r.name}</span>
              <button
                type="button"
                onClick={() => onDeleteRule(r.id)}
                disabled={busyAction !== null}
                title="Remove rule"
                className="text-indigo-300 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
