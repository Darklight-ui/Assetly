"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Download,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { AiSearchFilter, AiSource } from "@/lib/ai/types";
import { AssetImportExport } from "@/components/asset-import-export";
import { BulkActionsBar, type BulkOption } from "@/components/bulk-actions-bar";
import { formatMoney } from "@/lib/format";

type Asset = {
  id: string;
  name: string;
  assetTag: string;
  condition: string;
  quantity: number;
  quantityGood: number;
  quantityDamaged: number;
  quantityUnaccounted: number;
  custodianName: string | null;
  category?: { name: string } | null;
  location?: { name: string } | null;
};

type BasicResult = {
  assets: Asset[];
  pagination: { page: number; pages: number; total: number };
};

type AiResult = {
  filter: AiSearchFilter;
  source: AiSource;
  assets: Asset[];
  pagination: { page: number; pages: number; total: number };
};

const conditions = ["GOOD", "DAMAGED", "UNDER_REPAIR", "MISSING", "DISPOSED"];

const exampleQueries = [
  "Damaged laptops in the Lagos office",
  "Assets with no custodian",
  "Printers that cost over 150000",
  "Anything under repair",
];

export default function AssetsPage() {
  const [mode, setMode] = useState<"basic" | "ai">("basic");

  const [q, setQ] = useState("");
  const [condition, setCondition] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BasicResult | null>(null);
  const [error, setError] = useState("");

  const [aiQuery, setAiQuery] = useState("");
  // The query whose results are on screen, kept separate from the input so
  // paging never silently switches to text the user has typed but not sent.
  const [appliedQuery, setAppliedQuery] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [aiError, setAiError] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currency, setCurrency] = useState("NGN");
  const [categories, setCategories] = useState<BulkOption[]>([]);
  const [locations, setLocations] = useState<BulkOption[]>([]);
  // Bumped after a bulk action or import so the client-fetched list refetches.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (mode !== "basic") return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/assets?q=${encodeURIComponent(q)}&condition=${condition}&page=${page}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(payload.error ?? "Could not load assets.");
          }
          setData(payload as BasicResult);
          setError("");
        })
        .catch((fetchError: unknown) => {
          if ((fetchError as { name?: string })?.name === "AbortError") return;
          setError(
            fetchError instanceof Error && fetchError.message
              ? fetchError.message
              : "Could not load assets. Check your connection and try again.",
          );
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, condition, page, mode, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/categories").then((response) => (response.ok ? response.json() : null)),
      fetch("/api/locations").then((response) => (response.ok ? response.json() : null)),
      fetch("/api/organization/active").then((response) => (response.ok ? response.json() : null)),
    ])
      .then(([categoryPayload, locationPayload, contextPayload]) => {
        if (cancelled) return;
        setCategories(
          (categoryPayload?.categories ?? []).map((category: BulkOption) => ({
            id: category.id,
            name: category.name,
          })),
        );
        setLocations(
          (locationPayload?.locations ?? []).map((location: BulkOption) => ({
            id: location.id,
            name: location.name,
          })),
        );
        setIsAdmin(Boolean(contextPayload?.canAdminister));
        if (typeof contextPayload?.currency === "string") {
          setCurrency(contextPayload.currency);
        }
      })
      .catch(() => {
        /* The bulk toolbar simply stays disabled without the option lists. */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function searchWithAi(query: string, nextPage = 1) {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setAiBusy(true);
    setAiError("");
    try {
      const response = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, page: nextPage }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAiError(payload.error ?? "Could not run that search.");
        setAiResult(null);
        return;
      }
      setAiResult(payload as AiResult);
      setAiQuery(trimmed);
      setAppliedQuery(trimmed);
    } catch {
      setAiError("The search failed. Check your connection and try again.");
      setAiResult(null);
    } finally {
      setAiBusy(false);
    }
  }

  const rows = mode === "ai" ? (aiResult?.assets ?? null) : (data?.assets ?? null);
  const pagination =
    mode === "ai"
      ? (aiResult?.pagination ?? { page: 1, pages: 1, total: 0 })
      : (data?.pagination ?? { page: 1, pages: 1, total: 0 });
  const activeError = mode === "ai" ? aiError : error;
  const loading = mode === "ai" ? aiBusy : !data;

  const visibleIds = useMemo(() => (rows ?? []).map((asset) => asset.id), [rows]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  // After a bulk action or an import, refresh whichever list is on screen. The
  // basic list refetches on `reloadKey`; AI results live in their own state, so
  // they have to be re-requested with the query that produced them.
  function refreshResults() {
    if (mode === "ai" && appliedQuery) {
      void searchWithAi(appliedQuery, aiResult?.pagination.page ?? 1);
      return;
    }
    setReloadKey((key) => key + 1);
  }

  function toggleAll() {
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    );
  }

  function toggleOne(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  return (
    <>
      <Link href="/dashboard" className="text-sm text-slate-400 hover:text-white">
        ← Dashboard
      </Link>

      <header className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[.18em] text-blue-300">Inventory</p>
          <h1 className="mt-2 text-3xl font-semibold">Assets</h1>
          <p className="mt-2 text-sm text-slate-400">
            Search, review and manage your organization&apos;s physical assets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/reports/export"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0d121d] px-4 py-3 text-sm text-slate-300 hover:bg-white/[.04]"
          >
            <Download size={15} />
            Export CSV
          </a>
          <Link
            href="/dashboard/assets/new"
            className="rounded-xl bg-blue-500 px-4 py-3 text-center text-sm font-semibold"
          >
            <Plus className="mr-2 inline" size={16} />
            Add asset
          </Link>
        </div>
      </header>

      <div className="mt-5">
        <AssetImportExport onImported={refreshResults} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {mode === "basic" ? (
          <>
            <label className="flex flex-1 items-center gap-3 rounded-xl border border-white/10 bg-[#0d121d] px-4">
              <Search size={17} className="text-slate-500" />
              <input
                value={q}
                onChange={(event) => {
                  setQ(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, asset tag or serial number"
                className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-slate-600"
              />
            </label>
            <select
              value={condition}
              onChange={(event) => {
                setCondition(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-white/10 bg-[#0d121d] px-4 py-3 text-sm text-slate-300"
            >
              <option value="">All conditions</option>
              {conditions.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </>
        ) : (
          <form
            className="flex flex-1 flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void searchWithAi(aiQuery);
            }}
          >
            <label className="flex flex-1 items-center gap-3 rounded-xl border border-blue-400/30 bg-[#0d121d] px-4">
              <Sparkles size={17} className="text-blue-300" />
              <input
                value={aiQuery}
                onChange={(event) => setAiQuery(event.target.value)}
                placeholder="Ask anything, e.g. damaged laptops in the Lagos office"
                className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-slate-600"
              />
            </label>
            <button
              type="submit"
              disabled={aiBusy || aiQuery.trim().length < 2}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              {aiBusy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
              {aiBusy ? "Searching…" : "Search"}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => {
            const next = mode === "basic" ? "ai" : "basic";
            setMode(next);
            setAiError("");
            setError("");
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0d121d] px-4 py-3 text-sm text-slate-300 hover:bg-white/[.04]"
        >
          {mode === "basic" ? (
            <>
              <Sparkles size={15} className="text-blue-300" />
              Ask AI
            </>
          ) : (
            <>
              <Search size={15} />
              Basic search
            </>
          )}
        </button>
      </div>

      {mode === "ai" && !aiResult && !aiBusy && !aiError && (
        <div className="mt-5 rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
          <p className="text-sm font-medium">Ask your inventory a question</p>
          <p className="mt-1.5 text-sm leading-6 text-slate-400">
            Describe what you want in plain language. Conditions, categories, locations,
            custodians and price ranges are picked up automatically. Without an AI
            provider configured, a keyword interpreter handles the same questions.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {exampleQueries.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => void searchWithAi(example)}
                className="rounded-full border border-white/10 bg-white/[.03] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[.06]"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === "ai" && aiResult && (
        <div className="mt-5 rounded-2xl border border-blue-400/20 bg-blue-500/[.06] p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-blue-200">
                <Sparkles size={15} />
                {aiResult.filter.explanation || "Search results"}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">
                {aiResult.source === "ai"
                  ? "Interpreted by AI. Nothing was written to your inventory."
                  : "Interpreted with the built-in keyword parser (no AI provider configured)."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAiResult(null);
                setAiQuery("");
                setAppliedQuery("");
              }}
              className="shrink-0 text-slate-500 hover:text-white"
              aria-label="Clear AI search"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {aiResult.filter.condition && (
              <FilterChip label={`Condition: ${aiResult.filter.condition.replaceAll("_", " ")}`} />
            )}
            {aiResult.filter.categoryIds.length > 0 && (
              <FilterChip label={`${aiResult.filter.categoryIds.length} categor${aiResult.filter.categoryIds.length === 1 ? "y" : "ies"}`} />
            )}
            {aiResult.filter.locationIds.length > 0 && (
              <FilterChip label={`${aiResult.filter.locationIds.length} location${aiResult.filter.locationIds.length === 1 ? "" : "s"}`} />
            )}
            {aiResult.filter.unassignedCustodian && <FilterChip label="No custodian" />}
            {aiResult.filter.minCost != null && (
              <FilterChip label={`From ${formatMoney(currency, aiResult.filter.minCost)}`} />
            )}
            {aiResult.filter.maxCost != null && (
              <FilterChip label={`Up to ${formatMoney(currency, aiResult.filter.maxCost)}`} />
            )}
          </div>
        </div>
      )}

      {activeError && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-red-400/10 p-4 text-sm text-red-300"
        >
          {activeError}
        </p>
      )}

      <BulkActionsBar
        selectedIds={selectedIds}
        onClear={() => setSelectedIds([])}
        onApplied={refreshResults}
        categories={categories}
        locations={locations}
        canDelete={isAdmin}
      />

      <section className="mt-5 overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d121d]">
        <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
          <p className="text-sm font-medium">
            {mode === "ai" ? "AI search results" : "All assets"}
          </p>
          <p className="text-xs text-slate-500">
            {loading ? "…" : `${pagination.total} records`}
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {mode === "ai" ? "Reading your inventory…" : "Loading inventory…"}
          </div>
        ) : !rows || rows.length === 0 ? (
          <div className="p-12 text-center">
            <Boxes className="mx-auto text-slate-500" size={28} />
            <p className="mt-3 font-medium">No assets found</p>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "ai"
                ? "Try rephrasing your question or add your first asset."
                : "Try another search or add your first asset."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-white/[.02] text-xs text-slate-500">
                <tr>
                  <th className="w-10 px-5 py-4">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAll}
                      aria-label="Select all assets on this page"
                      className="size-4 accent-blue-500"
                    />
                  </th>
                  {[
                    "Asset",
                    "Category",
                    "Location",
                    "Custodian",
                    "Condition",
                    "Quantity",
                    "Good / damaged / missing",
                    "",
                  ].map((header) => (
                    <th key={header} className="px-5 py-4 font-medium">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((asset) => (
                  <tr
                    key={asset.id}
                    className={`border-t border-white/[.05] hover:bg-white/[.025] ${
                      selectedIds.includes(asset.id) ? "bg-blue-500/[.06]" : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(asset.id)}
                        onChange={() => toggleOne(asset.id)}
                        aria-label={`Select ${asset.name}`}
                        className="size-4 accent-blue-500"
                      />
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{asset.name}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-500">
                        {asset.assetTag}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {asset.category?.name ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {asset.location?.name ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {asset.custodianName ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-white/[.06] px-2 py-1 text-xs">
                        {asset.condition.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-4">{asset.quantity}</td>
                    <td className="px-5 py-4 text-xs text-slate-400">
                      {asset.quantityGood} / {asset.quantityDamaged} /{" "}
                      {asset.quantityUnaccounted}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/assets/${asset.id}`}
                        className="text-blue-300 hover:text-blue-200"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-white/[.07] px-5 py-4">
          <p className="text-xs text-slate-500">
            Page {pagination.page} of {Math.max(1, pagination.pages)}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || aiBusy}
              onClick={() => {
                if (mode === "ai") void searchWithAi(appliedQuery, pagination.page - 1);
                else setPage((current) => Math.max(1, current - 1));
              }}
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
              aria-label="Previous page"
            >
              <ArrowLeft size={15} />
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages || aiBusy}
              onClick={() => {
                if (mode === "ai") void searchWithAi(appliedQuery, pagination.page + 1);
                else setPage((current) => current + 1);
              }}
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
              aria-label="Next page"
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

function FilterChip({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-blue-400/25 bg-blue-400/10 px-2.5 py-1 text-[11px] text-blue-200">
      {label}
    </span>
  );
}
