"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";

type BriefResponse = {
  summary?: string;
  source?: "ai" | "heuristic";
};

/**
 * Shows the deterministic anomaly summary and offers an AI-written brief on
 * demand, so the insights page itself never waits on an AI request.
 */
export function AiInsightBrief({ summary }: { summary: string }) {
  const [text, setText] = useState(summary);
  const [source, setSource] = useState<"ai" | "heuristic">("heuristic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai/insights/brief", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as BriefResponse;
      if (!response.ok || !payload.summary) {
        setError("Could not generate a brief.");
        return;
      }
      setText(payload.summary);
      setSource(payload.source ?? "heuristic");
    } catch {
      setError("The brief could not be generated. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/10 to-transparent p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <Sparkles className="text-blue-300" size={18} />
            Analyst brief
            <span className="rounded-md bg-white/[.06] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
              {source === "ai" ? "AI" : "Rules"}
            </span>
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-xs text-red-300"
            >
              {error}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void generate()}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300 hover:bg-white/[.06] disabled:opacity-60"
        >
          {busy ? <Loader2 className="animate-spin" size={14} /> : <RefreshCw size={14} />}
          {busy ? "Writing…" : "AI brief"}
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-5 text-slate-500">
        Detection runs on your own inventory data with deterministic rules. The optional
        brief only summarizes those findings and never invents assets.
      </p>
    </section>
  );
}
