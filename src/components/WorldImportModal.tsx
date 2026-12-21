"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { getBrowserBackend } from "@/lib/amplify";
import { parseWorldImport, type ImportKind } from "@/lib/world-import-parser";

interface WorldImportModalProps {
  worldId: string;
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const SAMPLE_BY_KIND: Record<ImportKind, string> = {
  characters: `name,title,birth_year,death_year,vow_forbids
Captain Elara Vance,"Vanguard Commander, 1st Watch",370,402,
Brother Sorin,Archivist,365,,combat`,
  locations: `name,region,status,founded_year,destroyed_year
Redwatch Keep,Northern Ridge,Ruined,240,402
Glasshaven Port,West Coast,Active,310,`,
  events: `title,year,category,summary
Treaty of Glasshaven,395,Diplomatic,"Northern lords ratify the coastal trade accord, ending the salt blockade."
Fall of Redwatch Keep,402,Battle,Siege engines breach the outer wall at dusk.`,
};

export function WorldImportModal({
  worldId,
  open,
  onClose,
  onImported,
}: WorldImportModalProps) {
  const [kind, setKind] = useState<ImportKind>("characters");
  const [rawText, setRawText] = useState(SAMPLE_BY_KIND.characters);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const parsedRows = parseWorldImport(kind, rawText);

  async function handleImport() {
    if (parsedRows.length === 0) {
      setError("No valid rows detected. Check your CSV header or Markdown bullets.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const backend = getBrowserBackend();
      const payload = parsedRows.map((row) => ({
        ...row,
        world_id: worldId,
      }));
      const { error: insertErr } = await backend.from(kind).insert(payload);
      if (insertErr) {
        throw new Error(insertErr.message);
      }
      await onImported();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Import failed: ${err.message}`
          : "Import failed. Please check your columns and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#0d1016] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-amber-400" />
            <h2 className="font-serif text-xl font-semibold text-zinc-100">
              Import World Bible (CSV or Markdown)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Bring existing notes from spreadsheets, Obsidian, or Campfire without
          re-typing forms. Paste CSV (with quoted fields supported) or Markdown bullets (e.g.{" "}
          <code className="text-amber-300">
            - Captain Elara (Born 370, Died 402) — Vanguard Commander
          </code>
          ).
        </p>

        <div className="flex gap-2">
          {(["characters", "locations", "events"] as ImportKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setRawText(SAMPLE_BY_KIND[k]);
                setError(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                kind === k
                  ? "bg-amber-500 text-zinc-950"
                  : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <textarea
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
        />

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Ready to import{" "}
            <strong className="text-amber-300">{parsedRows.length}</strong>{" "}
            {kind} row{parsedRows.length === 1 ? "" : "s"} as private drafts.
          </span>
          {error && <span className="text-red-400">{error}</span>}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={saving || parsedRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Import {parsedRows.length} Row{parsedRows.length === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}
