"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileUp, Loader2 } from "lucide-react";

type ImportResult = {
  created?: number;
  failed?: number;
  errors?: { line: number; message: string }[];
  createdCategories?: string[];
  createdLocations?: string[];
  error?: string;
};

export function AssetImportExport({ onImported }: { onImported?: () => void }) {
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      const text = await file.text();
      setCsv(text);
      setResult(null);
    } catch {
      setResult({ error: "That file could not be read. Try choosing it again." });
    }
  }

  async function runImport() {
    if (!csv.trim()) {
      setResult({ error: "Paste or choose a CSV first." });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/assets/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = (await response.json().catch(() => ({}))) as ImportResult;
      if (!response.ok) {
        setResult({ ...data, error: data.error ?? "Import failed." });
        return;
      }
      setResult(data);
      if ((data.created ?? 0) > 0) {
        onImported?.();
        router.refresh();
      }
    } catch {
      setResult({ error: "The import request failed. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/[.08] bg-[#0d121d]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 font-medium">
          <FileUp size={15} className="text-blue-300" />
          Import / export CSV
        </span>
        <span className="text-xs text-slate-500">{open ? "Hide" : "Show"}</span>
      </button>

      {open && (
        <div className="border-t border-white/[.07] p-4">
          <div className="flex flex-wrap gap-2">
            {/* API route serving a CSV file download, not a page navigation. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/assets/import"
              download
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/[.04]"
            >
              <Download size={13} />
              Download template
            </a>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/[.04]"
            >
              <FileUp size={13} />
              Choose CSV file
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>

          <textarea
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            rows={5}
            spellCheck={false}
            placeholder="Asset rows appear here after you choose a file, or paste CSV directly. assetTag and name columns are required."
            className="mt-3 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 font-mono text-xs outline-none focus:border-blue-400"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              Unknown categories and locations are created automatically. Rows are
              validated before anything is saved.
            </p>
            <button
              type="button"
              onClick={runImport}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {busy ? <Loader2 className="animate-spin" size={13} /> : <FileUp size={13} />}
              {busy ? "Importing…" : "Import assets"}
            </button>
          </div>

          {result && (
            <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3 text-xs">
              {result.error && <p className="text-red-300">{result.error}</p>}
              {result.created !== undefined && (
                <p className="text-emerald-300">
                  Imported {result.created} asset{result.created === 1 ? "" : "s"}
                  {result.failed ? ` · ${result.failed} row(s) skipped` : ""}.
                </p>
              )}
              {!!result.createdCategories?.length && (
                <p className="mt-1 text-slate-400">
                  New categories: {result.createdCategories.join(", ")}
                </p>
              )}
              {!!result.createdLocations?.length && (
                <p className="mt-1 text-slate-400">
                  New locations: {result.createdLocations.join(", ")}
                </p>
              )}
              {!!result.errors?.length && (
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-amber-200/90">
                  {result.errors.map((error) => (
                    <li key={`${error.line}-${error.message}`}>
                      Line {error.line}: {error.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
