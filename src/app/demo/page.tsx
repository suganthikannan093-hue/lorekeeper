import { AlertTriangle, Terminal } from "lucide-react";
import { createAnonServerClient } from "@/lib/amplify-server";
import { DEMO_WORLD_ID } from "@/lib/demo-scenarios";
import { fetchWorldBundleById } from "@/lib/world-data";
import type { WorldBundle } from "@/lib/types";
import { WorldWorkspace } from "@/components/WorldWorkspace";

export const dynamic = "force-dynamic";

export default async function DemoPage() {
  let bundle: WorldBundle | null = null;
  let loadError: string | null = null;

  try {
    const client = createAnonServerClient();
    bundle = await fetchWorldBundleById(client, DEMO_WORLD_ID);
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <div className="flex items-center gap-2 text-amber-300 font-semibold">
            <Terminal className="h-5 w-5" />
            Amplify Gen 3 Backend Not Connected Yet
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            Start the local PostgreSQL 17 backend with{" "}
            <code className="text-zinc-200">aws amplifygen3 local run</code> or deploy to
            Amplify with <code className="text-zinc-200">aws amplifygen3 deploy</code>.
          </p>
          <pre className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-red-300 overflow-x-auto">
            {loadError}
          </pre>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 text-amber-100">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            Demo World Not Seeded Yet
          </div>
          <p className="mt-2 text-sm text-amber-200/80">
            The PostgreSQL backend is reachable, but the demo seed migration has not
            been applied yet. Run:
          </p>
          <pre className="mt-3 rounded-lg bg-zinc-950 p-3 font-mono text-xs text-zinc-200 overflow-x-auto">
            aws amplifygen3 local migration apply
          </pre>
        </div>
      </div>
    );
  }

  return <WorldWorkspace initialBundle={bundle} mode="demo" />;
}
